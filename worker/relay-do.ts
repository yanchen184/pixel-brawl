import { DurableObject } from 'cloudflare:workers';
import { HELLO_TIMEOUT_MS, MAX_STRIKES, MESSAGE_BURST, MESSAGES_PER_SECOND, RateLimiter } from '../src/net/protocol';
import { parseRelayMessage, RELAY_ERRORS, RELAY_GAME_ID, RelayRoom, type RelayClientMessage, type RelayServerMessage } from '../src/net/relay';
import { redeemTicket } from './auth';
import type { Env } from './env';
import { CLOSE } from './room-do';
import { displayName, TicketError } from './ticket';

const META_KEY = 'meta';
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const FRAME_MS = 1000 / 60;
/** Ticks the loop may run in one timer callback after a stall. */
const MAX_CATCHUP_TICKS = 8;
/** Clients ping every 2 s; a socket silent for this long is closed and its seat counts as disconnected. */
const SILENT_CLOSE_MS = 6000;

interface Meta {
  readonly code: string;
  readonly expiresAt: number;
}

interface Conn {
  playerId: string | null;
  readonly limiter: RateLimiter;
  strikes: number;
  helloTimer: ReturnType<typeof setTimeout> | null;
  lastSeen: number;
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;

/** One relay room for the Unity build: forwards both players' inputs once per tick, simulates nothing. */
export class RelayDO extends DurableObject<Env> {
  private room: RelayRoom | null = null;
  private readonly conns = new Map<WebSocket, Conn>();
  private loop: ReturnType<typeof setInterval> | null = null;
  private lastFrame = 0;
  private budget = 0;
  private sentVersion = -1;

  /** Called once by the Worker when the room is created. */
  async init(code: string): Promise<void> {
    const meta: Meta = { code, expiresAt: Date.now() + ROOM_TTL_MS };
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
    this.room ??= new RelayRoom(meta.code);
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    this.attach(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  private attach(ws: WebSocket): void {
    const conn: Conn = { playerId: null, limiter: new RateLimiter(MESSAGE_BURST, MESSAGES_PER_SECOND, Date.now()), strikes: 0, helloTimer: null, lastSeen: Date.now() };
    conn.helloTimer = setTimeout(() => {
      if (!conn.playerId) ws.close(CLOSE.unauthorized, '沒有收到登入票證');
    }, HELLO_TIMEOUT_MS);
    this.conns.set(ws, conn);
    ws.addEventListener('message', (e) => void this.onMessage(ws, conn, e.data));
    ws.addEventListener('close', () => this.onClose(ws, conn));
    ws.addEventListener('error', () => this.onClose(ws, conn));
  }

  private send(ws: WebSocket, msg: RelayServerMessage | string): void {
    try {
      ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } catch {
      this.onClose(ws, this.conns.get(ws));
    }
  }

  private broadcast(msg: RelayServerMessage): void {
    const text = JSON.stringify(msg);
    for (const [ws, c] of this.conns) if (c.playerId) this.send(ws, text);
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
    conn.lastSeen = Date.now();
    if (!conn.limiter.take(Date.now())) {
      this.reject(ws, conn, 'rate-limited', '傳送太頻繁');
      return;
    }
    const msg = parseRelayMessage(data);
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
      account = await redeemTicket(this.env, ticket, RELAY_GAME_ID);
    } catch (error) {
      if (!(error instanceof TicketError)) throw error;
      ws.close(CLOSE.unauthorized, error.message.slice(0, 100));
      return;
    }
    const room = this.room;
    if (!room || !this.conns.has(ws)) return;
    const joined = room.join(account.id, displayName(account.name));
    if (!joined.ok) {
      this.send(ws, { t: 'error', code: joined.error, message: RELAY_ERRORS[joined.error] });
      ws.close(CLOSE.rejected, joined.error);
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
    this.send(ws, { t: 'welcome', seat: joined.seat, room: room.view() });
    const sync = room.syncMessage();
    if (sync) this.send(ws, sync);
    this.publishRoom();
    this.ensureLoop();
  }

  private command(ws: WebSocket, conn: Conn, id: string, msg: Exclude<RelayClientMessage, { t: 'hello' | 'ping' }>): void {
    const room = this.room;
    if (!room) return;
    switch (msg.t) {
      case 'hash':
        if (room.reportHash(id, msg.n, msg.h)) this.broadcast({ t: 'desync', n: msg.n, count: room.desyncs });
        this.publishRoom();
        return;
      case 'in': {
        const r = room.queueInputs(id, msg.s, msg.k);
        if (!r.ok && r.error !== 'bad-phase') this.reject(ws, conn, r.error, RELAY_ERRORS[r.error]);
        return;
      }
      default:
        break;
    }
    const result =
      msg.t === 'pick' ? room.pick(id, msg.charId)
      : msg.t === 'over' ? room.reportOver(id, msg.n, msg.w)
      : room.start(id, randomSeed(), msg.t === 'rematch');
    if (!result.ok) {
      if (msg.t !== 'over') this.reject(ws, conn, result.error, RELAY_ERRORS[result.error]);
      return;
    }
    if (msg.t === 'start' || msg.t === 'rematch') {
      const go = room.goMessage();
      if (go) this.broadcast(go);
      this.lastFrame = Date.now();
      this.budget = 0;
    }
    this.publishRoom();
  }

  private onClose(ws: WebSocket, conn: Conn | undefined): void {
    if (!conn || !this.conns.delete(ws)) return;
    if (conn.helloTimer) clearTimeout(conn.helloTimer);
    if (conn.playerId && this.room) {
      this.room.disconnect(conn.playerId, Date.now());
      this.publishRoom();
    }
    if (this.conns.size === 0) this.stopLoop();
  }

  private publishRoom(): void {
    const room = this.room;
    if (!room || room.version === this.sentVersion) return;
    this.sentVersion = room.version;
    this.broadcast({ t: 'room', room: room.view() });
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

  private closeSilent(now: number): void {
    for (const [ws, conn] of [...this.conns]) {
      if (now - conn.lastSeen < SILENT_CLOSE_MS) continue;
      try {
        ws.close(CLOSE.silent, '連線逾時');
      } catch {
        // The socket is already closed; onClose below still releases the seat.
      }
      this.onClose(ws, conn);
    }
  }

  private frame(): void {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    this.closeSilent(now);
    this.budget = Math.min(this.budget + (now - this.lastFrame) / FRAME_MS, MAX_CATCHUP_TICKS);
    this.lastFrame = now;
    while (this.budget >= 1 && room.phase === 'playing') {
      this.budget -= 1;
      const out = room.tick(now);
      if (out.frame) this.broadcast(out.frame);
      this.publishRoom();
    }
    if (room.phase !== 'playing') this.budget = 0;
  }
}
