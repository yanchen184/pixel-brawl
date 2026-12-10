import { CHARACTERS, STAGE_IDS, createGame, isResultReady, step, type CharId, type FighterSetup, type GameEvent, type GameState, type StageId, type Team, type TickInputs } from '../logic';
import { unpackInput } from './codec';
import { CHAR_CHOICES, RECONNECT_GRACE_MS, type Mode, type PlayerView, type RoomPhase, type RoomView, type SeatView, type StageChoice } from './protocol';

/** Queued inputs above INPUT_BACKLOG × speed are dropped (oldest first) down to INPUT_CATCHUP × speed, so a client that runs fast cannot build up lag. */
const INPUT_BACKLOG = 8;
const INPUT_CATCHUP = 4;

export interface Player extends PlayerView {
  /** When the player's connection dropped; null while connected. */
  readonly goneAt: number | null;
}

export interface InputQueue {
  /** Highest sequence received. */
  readonly received: number;
  /** Highest sequence applied to the game. */
  readonly applied: number;
  readonly pending: readonly number[];
  /** Packed input applied on the latest tick. */
  readonly held: number;
}

export interface Room {
  readonly code: string;
  readonly phase: RoomPhase;
  readonly mode: Mode;
  readonly stage: StageChoice;
  readonly friendlyFire: boolean;
  readonly hostId: string | null;
  readonly players: readonly Player[];
  readonly seats: readonly SeatView[];
  readonly game: GameState | null;
  readonly queues: Readonly<Record<string, InputQueue>>;
  readonly winner: Team | -1 | null;
  readonly speed: number;
  /** Bumped whenever the room view (not the game) changes. */
  readonly version: number;
}

export type RoomError = 'full' | 'in-progress' | 'not-host' | 'bad-phase' | 'team-full' | 'too-many-players' | 'not-seated' | 'bad-seq';

export type Outcome = { readonly ok: true; readonly room: Room } | { readonly ok: false; readonly error: RoomError; readonly room: Room };

const ok = (room: Room): Outcome => ({ ok: true, room });
const fail = (room: Room, error: RoomError): Outcome => ({ ok: false, error, room });

export const teamSize = (mode: Mode): number => (mode === '2v2' ? 2 : 1);
/** Survival gives each of the four fighters its own team. */
export const teamCount = (mode: Mode): number => (mode === 'survival' ? 4 : 2);
export const teamsOf = (mode: Mode): Team[] => Array.from({ length: teamCount(mode) }, (_, t) => t as Team);

export const ROOM_ERRORS: Readonly<Record<RoomError, string>> = {
  full: '房間已滿',
  'in-progress': '對戰進行中，請等這局結束',
  'not-host': '只有房主可以這麼做',
  'bad-phase': '現在不能這麼做',
  'team-full': '這隊已經滿了',
  'too-many-players': '人數超過這個模式的上限',
  'not-seated': '你沒有在這局裡',
  'bad-seq': '輸入順序錯誤',
};

export function createRoom(code: string, speed = 1): Room {
  return { code, phase: 'lobby', mode: '2v2', stage: 'pier', friendlyFire: false, hostId: null, players: [], seats: [], game: null, queues: {}, winner: null, speed, version: 0 };
}

const bump = (room: Room, patch: Partial<Room>): Room => ({ ...room, ...patch, version: room.version + 1 });

const countTeam = (players: readonly Player[], team: Team): number => players.filter((p) => p.team === team).length;

/** The emptiest team with room left (lowest index on ties), or null when every team is full. */
function openTeam(players: readonly Player[], mode: Mode): Team | null {
  const open = teamsOf(mode).filter((t) => countTeam(players, t) < teamSize(mode));
  if (open.length === 0) return null;
  return open.reduce((best, t) => (countTeam(players, t) < countTeam(players, best) ? t : best));
}

export function viewOf(room: Room): RoomView {
  return {
    code: room.code,
    phase: room.phase,
    mode: room.mode,
    stage: room.stage,
    friendlyFire: room.friendlyFire,
    hostId: room.hostId,
    players: room.players.map(({ id, name, charId, team, connected }) => ({ id, name, charId, team, connected })),
    seats: room.seats,
    winner: room.winner,
    speed: room.speed,
  };
}

/** Adds a player, or reconnects one who is already in the room (same account id). */
export function join(room: Room, who: { readonly id: string; readonly name: string }): Outcome {
  const existing = room.players.find((p) => p.id === who.id);
  if (existing) {
    const players = room.players.map((p) => (p.id === who.id ? { ...p, name: who.name, connected: true, goneAt: null } : p));
    const queues = room.queues[who.id] ? { ...room.queues, [who.id]: { ...room.queues[who.id], received: 0, applied: 0, pending: [] } } : room.queues;
    return ok(bump(room, { players, queues }));
  }
  if (room.phase !== 'lobby') return fail(room, 'in-progress');
  const team = openTeam(room.players, room.mode);
  if (team === null) return fail(room, 'full');
  const charId: CharId = CHAR_CHOICES[room.players.length % CHAR_CHOICES.length];
  const player: Player = { id: who.id, name: who.name, charId, team, connected: true, goneAt: null };
  return ok(bump(room, { players: [...room.players, player], hostId: room.hostId ?? who.id }));
}

export function disconnect(room: Room, id: string, now: number): Room {
  if (!room.players.some((p) => p.id === id && p.connected)) return room;
  return bump(room, { players: room.players.map((p) => (p.id === id ? { ...p, connected: false, goneAt: now } : p)) });
}

export function pick(room: Room, id: string, choice: { readonly charId?: CharId; readonly team?: Team }): Outcome {
  if (room.phase !== 'lobby') return fail(room, 'bad-phase');
  const me = room.players.find((p) => p.id === id);
  if (!me) return fail(room, 'not-seated');
  const team = choice.team ?? me.team;
  if (team >= teamCount(room.mode)) return fail(room, 'team-full');
  if (team !== me.team && countTeam(room.players, team) >= teamSize(room.mode)) return fail(room, 'team-full');
  const charId = choice.charId ?? me.charId;
  return ok(bump(room, { players: room.players.map((p) => (p.id === id ? { ...p, team, charId } : p)) }));
}

export function setMode(room: Room, id: string, mode: Mode): Outcome {
  if (room.hostId !== id) return fail(room, 'not-host');
  if (room.phase !== 'lobby') return fail(room, 'bad-phase');
  if (room.players.length > teamSize(mode) * teamCount(mode)) return fail(room, 'too-many-players');
  const placed: Player[] = [];
  for (const p of room.players) {
    const keep = p.team < teamCount(mode) && countTeam(placed, p.team) < teamSize(mode);
    placed.push({ ...p, team: keep ? p.team : (openTeam(placed, mode) ?? 0) });
  }
  return ok(bump(room, { mode, players: placed }));
}

/** Host-only match rules: stage (or random) and 2v2 friendly fire. */
export function setRules(room: Room, id: string, rules: { readonly stage?: StageChoice; readonly friendlyFire?: boolean }): Outcome {
  if (room.hostId !== id) return fail(room, 'not-host');
  if (room.phase !== 'lobby') return fail(room, 'bad-phase');
  return ok(bump(room, { stage: rules.stage ?? room.stage, friendlyFire: rules.friendlyFire ?? room.friendlyFire }));
}

/** The stage a match plays on; `random` is picked from the seed. */
export function resolveStage(choice: StageChoice, seed: number): StageId {
  return choice === 'random' ? STAGE_IDS[seed % STAGE_IDS.length] : choice;
}

function buildSeats(room: Room, seed: number): SeatView[] {
  const size = teamSize(room.mode);
  return teamsOf(room.mode).flatMap((team) => {
    const humans = room.players.filter((p) => p.team === team);
    return Array.from({ length: size }, (_, slot): SeatView => {
      const p = humans[slot];
      if (p) return { playerId: p.id, name: p.name, charId: p.charId, team, ai: false };
      const charId = CHAR_CHOICES[(seed + team * size + slot) % CHAR_CHOICES.length];
      return { playerId: null, name: `CPU ${CHARACTERS[charId].name}`, charId, team, ai: true };
    });
  });
}

export function start(room: Room, id: string, seed: number): Outcome {
  if (room.hostId !== id) return fail(room, 'not-host');
  if (room.phase !== 'lobby') return fail(room, 'bad-phase');
  const seats = buildSeats(room, seed);
  const fighters: FighterSetup[] = seats.map((s) => ({ charId: s.charId, team: s.team, control: s.ai ? 'ai' : 'human', name: s.name }));
  const game = createGame({ seed, fighters, stage: resolveStage(room.stage, seed), friendlyFire: room.mode === '2v2' && room.friendlyFire });
  const queues: Record<string, InputQueue> = Object.fromEntries(
    room.players.map((p) => [p.id, { received: 0, applied: 0, pending: [], held: 0 }]),
  );
  const missing = room.players.filter((p) => !p.connected).map((p) => p.id);
  const started = bump(room, { phase: 'playing', seats, game, queues, winner: null });
  return ok(missing.reduce((r, pid) => takeOver(r, pid), started));
}

export function rematch(room: Room, id: string): Outcome {
  if (room.hostId !== id) return fail(room, 'not-host');
  if (room.phase !== 'result') return fail(room, 'bad-phase');
  return ok(bump(room, { phase: 'lobby', game: null, queues: {} }));
}

/** Buffers a batch of inputs that starts at sequence `seq`. Already-received sequences are skipped. */
export function queueInputs(room: Room, id: string, seq: number, masks: readonly number[]): Outcome {
  if (room.phase !== 'playing') return fail(room, 'bad-phase');
  const q = room.queues[id];
  const seat = room.seats.findIndex((s) => s.playerId === id && !s.ai);
  if (!q || seat < 0) return fail(room, 'not-seated');
  if (seq > q.received + 1) return fail(room, 'bad-seq');
  const fresh = masks.slice(q.received + 1 - seq);
  if (fresh.length === 0) return ok(room);
  let pending = [...q.pending, ...fresh];
  let applied = q.applied;
  if (pending.length > INPUT_BACKLOG * room.speed) {
    const drop = pending.length - INPUT_CATCHUP * room.speed;
    applied += drop;
    pending = pending.slice(drop);
  }
  const next: InputQueue = { ...q, received: q.received + fresh.length, applied, pending };
  return ok({ ...room, queues: { ...room.queues, [id]: next } });
}

/** Hands a player's fighter to the server AI for the rest of the match. */
function takeOver(room: Room, id: string): Room {
  const ids = room.seats.flatMap((s, i) => (s.playerId === id && !s.ai ? [i] : []));
  if (ids.length === 0 || !room.game) return room;
  const game: GameState = { ...room.game, fighters: room.game.fighters.map((f) => (ids.includes(f.id) ? { ...f, control: 'ai', ai: { plan: [] } } : f)) };
  const seats = room.seats.map((s, i) => (ids.includes(i) ? { ...s, ai: true } : s));
  return bump(room, { game, seats });
}

function expire(room: Room, now: number): Room {
  const late = room.players.filter((p) => p.goneAt !== null && now - p.goneAt >= RECONNECT_GRACE_MS);
  if (late.length === 0) return room;
  if (room.phase === 'playing') {
    const ids = late.filter((p) => room.seats.some((s) => s.playerId === p.id && !s.ai)).map((p) => p.id);
    return ids.reduce((r, id) => takeOver(r, id), room);
  }
  const players = room.players.filter((p) => !late.includes(p));
  const hostId = players.some((p) => p.id === room.hostId) ? room.hostId : (players[0]?.id ?? null);
  return bump(room, { players, hostId });
}

export interface TickResult {
  readonly room: Room;
  readonly events: readonly GameEvent[];
}

/** One server tick: expires disconnected players, then (while playing) applies one queued input per player and steps the game. */
export function tick(room: Room, now: number): TickResult {
  const r = expire(room, now);
  if (r.phase !== 'playing' || !r.game) return { room: r, events: [] };
  const inputs: Record<number, ReturnType<typeof unpackInput>> = {};
  const queues: Record<string, InputQueue> = {};
  for (const [id, q] of Object.entries(r.queues)) {
    const [head, ...rest] = q.pending;
    const next = head === undefined ? q : { ...q, pending: rest, applied: q.applied + 1, held: head };
    queues[id] = next;
    r.seats.forEach((s, i) => {
      if (s.playerId === id && !s.ai) inputs[i] = unpackInput(next.held);
    });
  }
  const game = step(r.game, inputs as TickInputs);
  if (isResultReady(game)) return { room: bump(r, { game, queues, phase: 'result', winner: game.winner }), events: game.events };
  return { room: { ...r, game, queues }, events: game.events };
}

/** Packed input each fighter holds (0 for AI). */
export function heldInputs(room: Room): number[] {
  return room.seats.map((s) => (s.playerId && !s.ai ? (room.queues[s.playerId]?.held ?? 0) : 0));
}
