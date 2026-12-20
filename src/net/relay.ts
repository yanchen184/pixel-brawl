/**
 * Relay rooms for the Unity build (brawl-unity.yanchen.app). The server does not simulate: each tick it
 * takes one queued input byte per seat and broadcasts both, and both Unity clients run the same C# sim on
 * that stream (lockstep). The full stream is kept so a reconnecting client can replay the match.
 */
import { MAX_INPUTS_PER_MESSAGE, MAX_MESSAGE_BYTES, RECONNECT_GRACE_MS } from './protocol';

export const RELAY_GAME_ID = 'pixel-brawl-unity';
export const RELAY_CHARS = ['bram', 'suzu'] as const;
export type RelayChar = (typeof RELAY_CHARS)[number];
export type RelayPhase = 'lobby' | 'playing' | 'result';

/** Bits of the packed FighterInput byte (Unity Sim/FighterInput.cs). */
export const INPUT_MASK = 63;
export const PRESS_BITS = 8 | 32;
/** Queued inputs per seat; on overflow the oldest is dropped and its press bits move to the next one. */
export const MAX_QUEUE = 8;
/** Clients send a state hash every this many ticks. */
export const HASH_EVERY = 60;
/** A match that has not ended after this many ticks ends with no winner. */
export const MAX_MATCH_TICKS = 60 * 60 * 10;
const HASH_WINDOW = HASH_EVERY * 10;

export interface RelaySeatView {
  readonly name: string;
  readonly charId: RelayChar;
  readonly connected: boolean;
  readonly ai: boolean;
}

export interface RelayRoomView {
  readonly code: string;
  readonly phase: RelayPhase;
  readonly seats: readonly (RelaySeatView | null)[];
  readonly match: number;
  readonly tick: number;
  readonly winner: number;
  readonly desyncs: number;
}

export type RelayClientMessage =
  | { readonly t: 'hello'; readonly ticket: string }
  | { readonly t: 'pick'; readonly charId: RelayChar }
  | { readonly t: 'start' }
  | { readonly t: 'rematch' }
  | { readonly t: 'in'; readonly s: number; readonly k: readonly number[] }
  | { readonly t: 'hash'; readonly n: number; readonly h: number }
  | { readonly t: 'over'; readonly n: number; readonly w: number }
  | { readonly t: 'ping'; readonly c: number };

/** `k` holds [seat0, seat1] input bytes for tick `n`; bit i of `ai` means the computer plays seat i. */
export interface RelayFrame {
  readonly t: 'f';
  readonly n: number;
  readonly k: readonly [number, number];
  readonly ai: number;
}

export type RelayServerMessage =
  | { readonly t: 'welcome'; readonly seat: number; readonly room: RelayRoomView }
  | { readonly t: 'room'; readonly room: RelayRoomView }
  | { readonly t: 'go'; readonly match: number; readonly seed: number; readonly chars: readonly RelayChar[] }
  | RelayFrame
  | { readonly t: 'sync'; readonly match: number; readonly seed: number; readonly chars: readonly RelayChar[]; readonly log: string }
  | { readonly t: 'desync'; readonly n: number; readonly count: number }
  | { readonly t: 'error'; readonly code: string; readonly message: string }
  | { readonly t: 'pong'; readonly c: number };

const isInt = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const hasOnly = (o: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(o).every((k) => keys.includes(k));
const isChar = (x: unknown): x is RelayChar => typeof x === 'string' && (RELAY_CHARS as readonly string[]).includes(x);

/** Parses and validates one raw WebSocket message. Returns null for anything malformed. */
export function parseRelayMessage(raw: unknown): RelayClientMessage | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_BYTES) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(m)) return null;
  switch (m.t) {
    case 'hello':
      return hasOnly(m, ['t', 'ticket']) && typeof m.ticket === 'string' && m.ticket.length <= 4096 ? { t: 'hello', ticket: m.ticket } : null;
    case 'pick':
      return hasOnly(m, ['t', 'charId']) && isChar(m.charId) ? { t: 'pick', charId: m.charId } : null;
    case 'start':
    case 'rematch':
      return hasOnly(m, ['t']) ? { t: m.t } : null;
    case 'in': {
      if (!hasOnly(m, ['t', 's', 'k']) || !isInt(m.s, 1, Number.MAX_SAFE_INTEGER) || !Array.isArray(m.k)) return null;
      if (m.k.length < 1 || m.k.length > MAX_INPUTS_PER_MESSAGE || !m.k.every((k) => isInt(k, 0, INPUT_MASK))) return null;
      return { t: 'in', s: m.s, k: m.k as number[] };
    }
    case 'hash':
      return hasOnly(m, ['t', 'n', 'h']) && isInt(m.n, HASH_EVERY, MAX_MATCH_TICKS) && m.n % HASH_EVERY === 0 && isInt(m.h, 0, 0xffffffff)
        ? { t: 'hash', n: m.n, h: m.h }
        : null;
    case 'over':
      return hasOnly(m, ['t', 'n', 'w']) && isInt(m.n, 1, MAX_MATCH_TICKS) && isInt(m.w, 0, 1) ? { t: 'over', n: m.n, w: m.w } : null;
    case 'ping':
      return hasOnly(m, ['t', 'c']) && typeof m.c === 'number' && Number.isFinite(m.c) ? { t: 'ping', c: m.c } : null;
    default:
      return null;
  }
}

interface Seat {
  readonly id: string;
  readonly name: string;
  charId: RelayChar;
  connected: boolean;
  leftAt: number;
  ai: boolean;
  queue: number[];
  held: number;
  lastSeq: number;
  over: { n: number; w: number } | null;
}

interface Match {
  readonly no: number;
  readonly seed: number;
  readonly chars: readonly RelayChar[];
  /** Three bytes per tick: seat 0 input, seat 1 input, AI mask. */
  log: Uint8Array;
  tick: number;
  readonly hashes: Map<number, (number | null)[]>;
}

export type RelayError = 'room-full' | 'not-seated' | 'bad-phase' | 'not-host' | 'need-opponent';

export const RELAY_ERRORS: Readonly<Record<RelayError, string>> = {
  'room-full': '房間已滿',
  'not-seated': '你不在這個房間',
  'bad-phase': '現在不能這樣做',
  'not-host': '只有房主可以開始',
  'need-opponent': '還在等對手加入',
};

export type RelayResult = { readonly ok: true } | { readonly ok: false; readonly error: RelayError };
const OK: RelayResult = { ok: true };
const fail = (error: RelayError): RelayResult => ({ ok: false, error });

const holdOf = (k: number): number => k & INPUT_MASK & ~PRESS_BITS;

/** Base64 of the first `bytes` bytes. */
function toBase64(data: Uint8Array, bytes: number): string {
  let s = '';
  for (let i = 0; i < bytes; i += 0x8000) s += String.fromCharCode(...data.subarray(i, Math.min(bytes, i + 0x8000)));
  return btoa(s);
}

/** What happened in one tick, for the Durable Object to send. */
export interface TickOutput {
  readonly frame: RelayFrame | null;
  readonly roomChanged: boolean;
}

/** One relay room: two seats, the match input log and desync bookkeeping. Times are milliseconds. */
export class RelayRoom {
  readonly seats: (Seat | null)[] = [null, null];
  phase: RelayPhase = 'lobby';
  winner = -1;
  desyncs = 0;
  version = 0;
  private match: Match | null = null;
  private matchNo = 0;

  constructor(readonly code: string) {}

  seatOf(id: string): number {
    return this.seats.findIndex((s) => s?.id === id);
  }

  /** Seats a player, or reconnects them to their seat. Seat 0 is the host. */
  join(id: string, name: string): { ok: true; seat: number } | { ok: false; error: RelayError } {
    let seat = this.seatOf(id);
    if (seat < 0) {
      seat = this.seats.findIndex((s) => s === null);
      if (seat < 0 && this.phase === 'lobby') seat = this.seats.findIndex((s, i) => i > 0 && s !== null && !s.connected);
      if (seat < 0) return { ok: false, error: 'room-full' };
      this.seats[seat] = { id, name, charId: RELAY_CHARS[seat] ?? 'bram', connected: true, leftAt: 0, ai: false, queue: [], held: 0, lastSeq: 0, over: null };
    } else {
      const s = this.seats[seat]!;
      s.connected = true;
      s.ai = false;
      s.queue = [];
      s.held = 0;
      s.lastSeq = 0;
    }
    this.version++;
    return { ok: true, seat };
  }

  disconnect(id: string, now: number): void {
    const s = this.seats[this.seatOf(id)];
    if (!s) return;
    s.connected = false;
    s.leftAt = now;
    s.queue = [];
    s.held = 0;
    this.version++;
  }

  pick(id: string, charId: RelayChar): RelayResult {
    const s = this.seats[this.seatOf(id)];
    if (!s) return fail('not-seated');
    if (this.phase !== 'lobby') return fail('bad-phase');
    s.charId = charId;
    this.version++;
    return OK;
  }

  /** Host starts from the lobby; either player starts the next match from the result screen. */
  start(id: string, seed: number, rematch: boolean): RelayResult {
    const seat = this.seatOf(id);
    if (seat < 0) return fail('not-seated');
    if (rematch ? this.phase !== 'result' : this.phase !== 'lobby') return fail('bad-phase');
    if (!rematch && seat !== 0) return fail('not-host');
    if (!this.seats[0] || !this.seats[1]) return fail('need-opponent');
    if (!rematch && !this.seats[1].connected) return fail('need-opponent');
    this.matchNo++;
    this.match = { no: this.matchNo, seed: seed >>> 0, chars: this.seats.map((s) => s!.charId), log: new Uint8Array(3 * 60 * 120), tick: 0, hashes: new Map() };
    for (const s of this.seats) {
      s!.queue = [];
      s!.held = 0;
      s!.over = null;
    }
    this.phase = 'playing';
    this.winner = -1;
    this.version++;
    return OK;
  }

  queueInputs(id: string, seq: number, keys: readonly number[]): RelayResult {
    const s = this.seats[this.seatOf(id)];
    if (!s) return fail('not-seated');
    if (this.phase !== 'playing') return fail('bad-phase');
    const fresh = keys.slice(Math.max(0, s.lastSeq - seq + 1));
    s.lastSeq = Math.max(s.lastSeq, seq + keys.length - 1);
    if (s.ai) return OK;
    for (const k of fresh) s.queue.push(k);
    while (s.queue.length > MAX_QUEUE) {
      const dropped = s.queue.shift()!;
      s.queue[0] = s.queue[0]! | (dropped & PRESS_BITS);
    }
    return OK;
  }

  /** Records a client's state hash. Returns true when it differs from the other client's hash for that tick. */
  reportHash(id: string, n: number, h: number): boolean {
    const seat = this.seatOf(id);
    const m = this.match;
    if (seat < 0 || !m || n > m.tick || n <= m.tick - HASH_WINDOW) return false;
    const pair = m.hashes.get(n) ?? [null, null];
    pair[seat] = h;
    m.hashes.set(n, pair);
    if (pair[0] === null || pair[1] === null) return false;
    m.hashes.delete(n);
    if (pair[0] === pair[1]) return false;
    this.desyncs++;
    this.version++;
    return true;
  }

  /** A client saw the match end. The room shows the result once every connected human has reported. */
  reportOver(id: string, n: number, w: number): RelayResult {
    const s = this.seats[this.seatOf(id)];
    if (!s) return fail('not-seated');
    if (this.phase !== 'playing' || !this.match || n > this.match.tick) return fail('bad-phase');
    s.over = { n, w };
    this.settle();
    return OK;
  }

  private settle(): void {
    const reports = this.seats.filter((s) => s && s.connected).map((s) => s!.over);
    if (reports.length === 0 || reports.some((r) => r === null)) return;
    const first = reports[0]!;
    if (reports.some((r) => r!.n !== first.n || r!.w !== first.w)) this.desyncs++;
    this.finish(first.w);
  }

  private finish(winner: number): void {
    this.phase = 'result';
    this.winner = winner;
    this.version++;
  }

  /** Advances one tick: AI takeover after the grace period, then one input per seat. */
  tick(now: number): TickOutput {
    const m = this.match;
    if (this.phase !== 'playing' || !m) return { frame: null, roomChanged: false };
    let roomChanged = false;
    let ai = 0;
    const keys: [number, number] = [0, 0];
    for (let i = 0; i < 2; i++) {
      const s = this.seats[i]!;
      if (!s.connected && !s.ai && now - s.leftAt >= RECONNECT_GRACE_MS) {
        s.ai = true;
        roomChanged = true;
      }
      if (s.ai) {
        ai |= 1 << i;
        continue;
      }
      const next = s.queue.shift();
      keys[i] = next ?? s.held;
      if (next !== undefined) s.held = holdOf(next);
    }
    if ((m.tick + 1) * 3 > m.log.length) {
      const grown = new Uint8Array(m.log.length * 2);
      grown.set(m.log);
      m.log = grown;
    }
    m.log.set([keys[0], keys[1], ai], m.tick * 3);
    m.tick++;
    for (const n of m.hashes.keys()) if (n <= m.tick - HASH_WINDOW) m.hashes.delete(n);
    if (m.tick >= MAX_MATCH_TICKS) this.finish(-1);
    else if (roomChanged) this.version++;
    this.settleIfAlone();
    return { frame: { t: 'f', n: m.tick - 1, k: keys, ai }, roomChanged: roomChanged || this.phase !== 'playing' };
  }

  /** When the only connected player has already reported the end, a dropped opponent does not hold the result. */
  private settleIfAlone(): void {
    if (this.phase === 'playing' && this.seats.some((s) => s && s.over)) this.settle();
  }

  /** Everything a client needs to replay the current match up to now. */
  syncMessage(): RelayServerMessage | null {
    const m = this.match;
    if (!m || this.phase === 'lobby') return null;
    return { t: 'sync', match: m.no, seed: m.seed, chars: m.chars, log: toBase64(m.log, m.tick * 3) };
  }

  goMessage(): RelayServerMessage | null {
    const m = this.match;
    return m ? { t: 'go', match: m.no, seed: m.seed, chars: m.chars } : null;
  }

  view(): RelayRoomView {
    return {
      code: this.code,
      phase: this.phase,
      seats: this.seats.map((s) => (s ? { name: s.name, charId: s.charId, connected: s.connected, ai: s.ai } : null)),
      match: this.match?.no ?? 0,
      tick: this.match?.tick ?? 0,
      winner: this.winner,
      desyncs: this.desyncs,
    };
  }
}
