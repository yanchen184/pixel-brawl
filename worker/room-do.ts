import { DurableObject } from 'cloudflare:workers';
import {
  BROADCAST_EVERY,
  HELLO_TIMEOUT_MS,
  MAX_STRIKES,
  MESSAGE_BURST,
  MESSAGES_PER_SECOND,
  parseClientMessage,
  RateLimiter,
  type ClientMessage,
  type ServerMessage,
} from '../src/net/protocol';
import { createRoom, disconnect, heldInputs, join, pick, queueInputs, rematch, ROOM_ERRORS, setMode, setRules, start, tick, viewOf, type Outcome, type Room } from '../src/net/room';
import { SyncEncoder } from '../src/net/sync';
import { redeemTicket } from './auth';
import { speedOf, type Env } from './env';
import { displayName, TicketError } from './ticket';

const META_KEY = 'meta';
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const FRAME_MS = 1000 / 60;
/** Ticks the loop may run in one timer callback after a stall, per unit of speed. */
const MAX_CATCHUP_TICKS = 8;

/** WebSocket close codes sent to clients. */
export const CLOSE = { replaced: 4000, unauthorized: 4001, rateLimited: 4002, rejected: 4003, silent: 4004 } as const;

interface Meta {
  readonly code: string;
  readonly created: number;
  readonly expiresAt: number;
  readonly creatorId: string;
}

interface Conn {
  playerId: string | null;
  readonly limiter: RateLimiter;
  strikes: number;
  needSnap: boolean;
  helloTimer: ReturnType<typeof setTimeout> | null;
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

/** One room: the authoritative server. Holds the match in memory and runs it at 60 ticks per second. */
export class RoomDO extends DurableObject<Env> {
  private room: Room | null = null;
  private readonly conns = new Map<WebSocket, Conn>();
  private readonly encoder = new SyncEncoder();
  private loop: ReturnType<typeof setInterval> | null = null;
  private lastFrame = 0;
  private budget = 0;
  private sentVersion = -1;

  /** Called once by the Worker when the room is created. */
  async init(code: string, creatorId: string): Promise<void> {
    const now = Date.now();
    const meta: Meta = { code, created: now, expiresAt: now + ROOM_TTL_MS, creatorId };
    await this.ctx.storage.put(META_KEY, meta);
    await this.ctx.storage.setAlarm(meta.expiresAt);
  }

  async alarm(): Promise<void> {
    for (const ws of this.conns.keys()) ws.close(1001, '房間已過期');
    this.conns.clear();
    this.stopLoop();
    this.room = null;
    await this.ctx.storage.deleteAll();
  }

  async fetch(request: Request): Promise<Response> {
    const meta = await this.ctx.storage.get<Meta>(META_KEY);
    if (!meta || meta.expiresAt < Date.now()) return json(404, { error: '找不到這個房間' });
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json(426, { error: '需要 WebSocket' });
    this.room ??= createRoom(meta.code, speedOf(this.env));
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    this.attach(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  private attach(ws: WebSocket): void {
    const now = Date.now();
    const conn: Conn = { playerId: null, limiter: new RateLimiter(MESSAGE_BURST, MESSAGES_PER_SECOND, now), strikes: 0, needSnap: true, helloTimer: null };
    conn.helloTimer = setTimeout(() => {
      if (!conn.playerId) ws.close(CLOSE.unauthorized, '沒有收到登入票證');
    }, HELLO_TIMEOUT_MS);
    this.conns.set(ws, conn);
    ws.addEventListener('message', (e) => void this.onMessage(ws, conn, e.data));
    ws.addEventListener('close', () => this.onClose(ws, conn));
    ws.addEventListener('error', () => this.onClose(ws, conn));
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      this.onClose(ws, this.conns.get(ws));
    }
  }

  private reject(ws: WebSocket, conn: Conn, code: string, message: string): void {
    conn.strikes += 1;
    if (conn.strikes > MAX_STRIKES) {
      ws.close(CLOSE.rateLimited, '訊息太多或格式錯誤');
      return;
    }
    this.send(ws, { t: 'error', code, message });
  }

  private async onMessage(ws: WebSocket, conn: Conn, data: unknown): Promise<void> {
    if (!conn.limiter.take(Date.now())) {
      this.reject(ws, conn, 'rate-limited', '傳送太頻繁');
      return;
    }
    const msg = parseClientMessage(data);
    if (!msg) {
      this.reject(ws, conn, 'bad-message', '訊息格式錯誤');
      return;
    }
    if (msg.t === 'ping') {
      this.send(ws, { t: 'pong', c: msg.c });
      return;
    }
    if (msg.t === 'hello') {
      await this.hello(ws, conn, msg.ticket);
      return;
    }
    if (!conn.playerId) {
      ws.close(CLOSE.unauthorized, '請先登入');
      return;
    }
    this.command(ws, conn, conn.playerId, msg);
  }

  private async hello(ws: WebSocket, conn: Conn, ticket: string): Promise<void> {
    if (conn.playerId) {
      this.reject(ws, conn, 'bad-message', '已經登入');
      return;
    }
    let account;
    try {
      account = await redeemTicket(this.env, ticket);
    } catch (error) {
      if (!(error instanceof TicketError)) throw error;
      ws.close(CLOSE.unauthorized, error.message.slice(0, 100));
      return;
    }
    if (!this.room || !this.conns.has(ws)) return;
    const outcome = join(this.room, { id: account.id, name: displayName(account.name) });
    if (!outcome.ok) {
      this.send(ws, { t: 'error', code: outcome.error, message: ROOM_ERRORS[outcome.error] });
      ws.close(CLOSE.rejected, outcome.error);
      return;
    }
    for (const [other, c] of this.conns) {
      if (other !== ws && c.playerId === account.id) {
        c.playerId = null;
        other.close(CLOSE.replaced, '已在其他地方連線');
      }
    }
    if (conn.helloTimer) clearTimeout(conn.helloTimer);
    conn.playerId = account.id;
    conn.needSnap = true;
    this.room = outcome.room;
    this.send(ws, { t: 'welcome', you: account.id, room: viewOf(this.room) });
    this.publishRoom();
    this.ensureLoop();
  }

  private command(ws: WebSocket, conn: Conn, id: string, msg: Exclude<ClientMessage, { t: 'hello' | 'ping' }>): void {
    const room = this.room;
    if (!room) return;
    let outcome: Outcome;
    switch (msg.t) {
      case 'pick':
        outcome = pick(room, id, { charId: msg.charId, team: msg.team });
        break;
      case 'mode':
        outcome = setMode(room, id, msg.mode);
        break;
      case 'rules':
        outcome = setRules(room, id, { stage: msg.stage, friendlyFire: msg.friendlyFire });
        break;
      case 'start':
        outcome = start(room, id, crypto.getRandomValues(new Uint32Array(1))[0] ?? 1);
        if (outcome.ok) this.beginMatch();
        break;
      case 'rematch':
        outcome = rematch(room, id);
        break;
      case 'in':
        outcome = queueInputs(room, id, msg.s, msg.k);
        break;
    }
    if (!outcome.ok) {
      if (msg.t === 'in' && outcome.error === 'bad-phase') {
        this.room = outcome.room;
        return;
      }
      this.reject(ws, conn, outcome.error, ROOM_ERRORS[outcome.error]);
      return;
    }
    this.room = outcome.room;
    this.publishRoom();
  }

  private beginMatch(): void {
    this.encoder.reset();
    for (const c of this.conns.values()) c.needSnap = true;
    this.lastFrame = Date.now();
    this.budget = 0;
  }

  private onClose(ws: WebSocket, conn: Conn | undefined): void {
    if (!conn || !this.conns.delete(ws)) return;
    if (conn.helloTimer) clearTimeout(conn.helloTimer);
    if (conn.playerId && this.room) {
      this.room = disconnect(this.room, conn.playerId, Date.now());
      this.publishRoom();
    }
    if (this.conns.size === 0) this.stopLoop();
  }

  private publishRoom(): void {
    if (!this.room || this.room.version === this.sentVersion) return;
    this.sentVersion = this.room.version;
    const msg: ServerMessage = { t: 'room', room: viewOf(this.room) };
    for (const [ws, c] of this.conns) if (c.playerId) this.send(ws, msg);
  }

  private ensureLoop(): void {
    if (this.loop) return;
    this.lastFrame = Date.now();
    this.budget = 0;
    this.loop = setInterval(() => this.frame(), FRAME_MS);
  }

  private stopLoop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private frame(): void {
    if (!this.room) return;
    const now = Date.now();
    const speed = this.room.speed;
    this.budget = Math.min(this.budget + ((now - this.lastFrame) / FRAME_MS) * speed, MAX_CATCHUP_TICKS * speed);
    this.lastFrame = now;
    while (this.budget >= 1) {
      this.budget -= 1;
      const wasPlaying = this.room.phase === 'playing';
      const result = tick(this.room, now);
      this.room = result.room;
      this.encoder.collect(result.events);
      const game = this.room.game;
      if (wasPlaying && game && (game.tick % BROADCAST_EVERY === 0 || this.room.phase !== 'playing')) this.broadcastState();
      this.publishRoom();
      if (this.room.phase !== 'playing') this.budget = Math.min(this.budget, 1);
    }
  }

  private broadcastState(): void {
    const room = this.room;
    if (!room?.game) return;
    const { snap, delta } = this.encoder.encode(room.game);
    const held = heldInputs(room);
    for (const [ws, c] of this.conns) {
      if (!c.playerId) continue;
      const ack = room.queues[c.playerId]?.applied ?? 0;
      if (c.needSnap || !delta) {
        c.needSnap = false;
        this.send(ws, { t: 'snap', state: snap.state, ack, held, ev: snap.ev });
      } else {
        this.send(ws, { t: 'delta', ...delta, ack, held });
      }
    }
  }
}
