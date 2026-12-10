import { CHAR_IDS, STAGE_IDS, type CharId, type GameEvent, type GameState, type StageId, type Team } from '../logic';
import { MAX_INPUT_MASK, type Patch } from './codec';

/** `survival`: four fighters, each on its own team, last one standing wins. */
export type Mode = '1v1' | '2v2' | 'survival';
export const MODES: readonly Mode[] = ['1v1', '2v2', 'survival'];
/** `random` is resolved from the match seed when the host starts. */
export type StageChoice = StageId | 'random';
export const STAGE_CHOICES: readonly StageChoice[] = [...STAGE_IDS, 'random'];
export type RoomPhase = 'lobby' | 'playing' | 'result';

export const MAX_PLAYERS = 4;
/** A disconnected player keeps their seat this long before AI takes over (or, outside a match, they leave). */
export const RECONNECT_GRACE_MS = 15_000;
/** Authoritative state is broadcast every this many ticks; a full snapshot every SNAPSHOT_EVERY ticks. */
export const BROADCAST_EVERY = 3;
export const SNAPSHOT_EVERY = 60;
/** Most inputs one message may carry. */
export const MAX_INPUTS_PER_MESSAGE = 16;
export const MAX_MESSAGE_BYTES = 1024;
export const HELLO_TIMEOUT_MS = 5_000;
export const ROOM_CODE_LENGTH = 10;
/** Crockford base32 without I, L, O, U. */
export const ROOM_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ROOM_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{10}$/;
export const NAME_MAX_LENGTH = 20;
export const CHAR_CHOICES: readonly CharId[] = CHAR_IDS;

export interface SeatView {
  readonly playerId: string | null;
  readonly name: string;
  readonly charId: CharId;
  readonly team: Team;
  /** True when the fighter is driven by the server AI (empty seat or taken over). */
  readonly ai: boolean;
}

export interface PlayerView {
  readonly id: string;
  readonly name: string;
  readonly charId: CharId;
  readonly team: Team;
  readonly connected: boolean;
}

export interface RoomView {
  readonly code: string;
  readonly phase: RoomPhase;
  readonly mode: Mode;
  readonly stage: StageChoice;
  /** Teammates can hit each other; only applies to 2v2. */
  readonly friendlyFire: boolean;
  readonly hostId: string | null;
  readonly players: readonly PlayerView[];
  /** Fighter list of the current or last match (index = fighter id); empty before the first start. */
  readonly seats: readonly SeatView[];
  readonly winner: Team | -1 | null;
  /** Simulation ticks per 1/60 s; 1 in production. */
  readonly speed: number;
}

export type ClientMessage =
  | { readonly t: 'hello'; readonly ticket: string }
  | { readonly t: 'pick'; readonly charId?: CharId; readonly team?: Team }
  | { readonly t: 'mode'; readonly mode: Mode }
  | { readonly t: 'rules'; readonly stage?: StageChoice; readonly friendlyFire?: boolean }
  | { readonly t: 'start' }
  | { readonly t: 'rematch' }
  | { readonly t: 'in'; readonly s: number; readonly k: readonly number[] }
  | { readonly t: 'ping'; readonly c: number };

export interface SyncFields {
  /** Highest input sequence of this player the state already includes. */
  readonly ack: number;
  /** Packed input each fighter is currently holding (index = fighter id). */
  readonly held: readonly number[];
  /** Events of every tick since the previous broadcast. */
  readonly ev: readonly GameEvent[];
}

export type ServerMessage =
  | { readonly t: 'welcome'; readonly you: string; readonly room: RoomView }
  | { readonly t: 'room'; readonly room: RoomView }
  | ({ readonly t: 'snap'; readonly state: GameState } & SyncFields)
  | ({ readonly t: 'delta'; readonly base: number; readonly tick: number; readonly patch: Patch | null } & SyncFields)
  | { readonly t: 'error'; readonly code: string; readonly message: string }
  | { readonly t: 'pong'; readonly c: number };

const isInt = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const hasOnly = (o: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(o).every((k) => keys.includes(k));

const isChar = (x: unknown): x is CharId => typeof x === 'string' && (CHAR_CHOICES as readonly string[]).includes(x);
const isStage = (x: unknown): x is StageChoice => typeof x === 'string' && (STAGE_CHOICES as readonly string[]).includes(x);
const isMode = (x: unknown): x is Mode => typeof x === 'string' && (MODES as readonly string[]).includes(x);

/** Parses and validates one raw WebSocket message. Returns null for anything malformed. */
export function parseClientMessage(raw: unknown): ClientMessage | null {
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
    case 'pick': {
      if (!hasOnly(m, ['t', 'charId', 'team'])) return null;
      if (m.charId !== undefined && !isChar(m.charId)) return null;
      if (m.team !== undefined && !isInt(m.team, 0, 3)) return null;
      if (m.charId === undefined && m.team === undefined) return null;
      return { t: 'pick', charId: m.charId as CharId | undefined, team: m.team as Team | undefined };
    }
    case 'mode':
      return hasOnly(m, ['t', 'mode']) && isMode(m.mode) ? { t: 'mode', mode: m.mode } : null;
    case 'rules': {
      if (!hasOnly(m, ['t', 'stage', 'friendlyFire'])) return null;
      if (m.stage !== undefined && !isStage(m.stage)) return null;
      if (m.friendlyFire !== undefined && typeof m.friendlyFire !== 'boolean') return null;
      if (m.stage === undefined && m.friendlyFire === undefined) return null;
      return { t: 'rules', stage: m.stage as StageChoice | undefined, friendlyFire: m.friendlyFire as boolean | undefined };
    }
    case 'start':
    case 'rematch':
      return hasOnly(m, ['t']) ? { t: m.t } : null;
    case 'in': {
      if (!hasOnly(m, ['t', 's', 'k']) || !isInt(m.s, 1, Number.MAX_SAFE_INTEGER) || !Array.isArray(m.k)) return null;
      if (m.k.length < 1 || m.k.length > MAX_INPUTS_PER_MESSAGE) return null;
      if (!m.k.every((k) => isInt(k, 0, MAX_INPUT_MASK))) return null;
      return { t: 'in', s: m.s, k: m.k as number[] };
    }
    case 'ping':
      return hasOnly(m, ['t', 'c']) && typeof m.c === 'number' && Number.isFinite(m.c) ? { t: 'ping', c: m.c } : null;
    default:
      return null;
  }
}

/** Token bucket: holds up to `capacity` messages, refilled at `perSecond`. */
export class RateLimiter {
  private tokens: number;
  private last: number;

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
    now: number,
  ) {
    this.tokens = capacity;
    this.last = now;
  }

  take(now: number): boolean {
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.perSecond);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/** Per-connection limits: bursts of 60, sustained 40 messages per second (inputs go out at 30 Hz). */
export const MESSAGE_BURST = 60;
export const MESSAGES_PER_SECOND = 40;
/** Rejected messages a connection may send before it is closed. */
export const MAX_STRIKES = 40;

export function randomRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return [...bytes].map((b) => ROOM_CODE_ALPHABET[b & 31]).join('');
}
