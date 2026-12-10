import type { ClientMessage, ServerMessage } from '../net/protocol';

/** Close codes the server uses (see worker/room-do.ts). */
const CLOSE_REPLACED = 4000;
const CLOSE_UNAUTHORIZED = 4001;
const CLOSE_RATE_LIMITED = 4002;
const CLOSE_REJECTED = 4003;
const RETRY_DELAYS_MS = [500, 1000, 2000, 3000];
/** Reconnect attempts stop after this long; the server gives the seat to the AI at 15 s. */
const GIVE_UP_MS = 14_000;
const PING_EVERY_MS = 2000;

export type NetStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface NetHandlers {
  readonly onMessage: (msg: ServerMessage) => void;
  readonly onStatus: (status: NetStatus, reason?: string) => void;
}

const isServerMessage = (x: unknown): x is ServerMessage =>
  typeof x === 'object' && x !== null && typeof (x as { t?: unknown }).t === 'string';

/** One room connection. Reconnects automatically with a fresh ticket after an unexpected drop. */
export class NetClient {
  private ws: WebSocket | null = null;
  private stopped = false;
  private droppedAt: number | null = null;
  private attempt = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private rttMs = 0;
  private everOpened = false;

  constructor(
    private readonly code: string,
    private readonly ticket: () => Promise<string>,
    private readonly handlers: NetHandlers,
  ) {}

  get rtt(): number {
    return this.rttMs;
  }

  connect(): void {
    this.stopped = false;
    void this.open();
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  /** Test hook: drops the socket as if the network failed. */
  dropForTest(): void {
    this.ws?.close();
  }

  close(): void {
    this.stopped = true;
    this.clearTimers();
    this.ws?.close(1000, 'bye');
    this.ws = null;
  }

  private clearTimers(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.pingTimer = null;
    this.retryTimer = null;
  }

  private async open(): Promise<void> {
    this.handlers.onStatus(this.droppedAt === null ? 'connecting' : 'reconnecting');
    let ticket: string;
    try {
      ticket = await this.ticket();
    } catch (error) {
      this.retryOrGiveUp(error instanceof Error ? error.message : '取不到登入票證');
      return;
    }
    if (this.stopped) return;
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${scheme}://${location.host}/api/rooms/${this.code}/ws`);
    this.ws = ws;
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ t: 'hello', ticket } satisfies ClientMessage));
      this.everOpened = true;
      this.attempt = 0;
      this.droppedAt = null;
      this.handlers.onStatus('open');
      this.pingTimer = setInterval(() => this.send({ t: 'ping', c: performance.now() }), PING_EVERY_MS);
    });
    ws.addEventListener('message', (e) => this.onMessage(e.data));
    ws.addEventListener('close', (e) => this.onClose(ws, e.code, e.reason));
  }

  private onMessage(data: unknown): void {
    if (typeof data !== 'string') return;
    let msg: unknown;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (!isServerMessage(msg)) return;
    if (msg.t === 'pong') {
      this.rttMs = performance.now() - msg.c;
      return;
    }
    this.handlers.onMessage(msg);
  }

  private onClose(ws: WebSocket, code: number, reason: string): void {
    if (ws !== this.ws) return;
    this.clearTimers();
    this.ws = null;
    if (this.stopped) return;
    const fatal = [CLOSE_REPLACED, CLOSE_UNAUTHORIZED, CLOSE_RATE_LIMITED, CLOSE_REJECTED].includes(code) || code === 1001;
    if (fatal || !this.everOpened) {
      this.stopped = true;
      this.handlers.onStatus('closed', reason || (this.everOpened ? '連線已關閉' : '找不到這個房間，或伺服器連不上'));
      return;
    }
    this.droppedAt ??= Date.now();
    this.retryOrGiveUp('連線中斷');
  }

  private retryOrGiveUp(reason: string): void {
    this.droppedAt ??= Date.now();
    if (this.stopped) return;
    if (Date.now() - this.droppedAt > GIVE_UP_MS) {
      this.stopped = true;
      this.handlers.onStatus('closed', reason);
      return;
    }
    this.handlers.onStatus('reconnecting', reason);
    const delay = RETRY_DELAYS_MS[Math.min(this.attempt, RETRY_DELAYS_MS.length - 1)] ?? 1000;
    this.attempt += 1;
    this.retryTimer = setTimeout(() => void this.open(), delay);
  }
}
