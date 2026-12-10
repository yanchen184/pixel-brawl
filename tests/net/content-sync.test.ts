import { describe, expect, it } from 'vitest';
import { CHAR_IDS, STAGE_IDS, type CharId, type GameEvent, type GameState, type StageId } from '../../src/logic';
import { BROADCAST_EVERY, type Mode, type StageChoice } from '../../src/net/protocol';
import { createRoom, heldInputs, join, pick, queueInputs, resolveStage, setMode, setRules, start, tick, viewOf, type Outcome, type Room } from '../../src/net/room';
import { Predictor, SyncDecoder, SyncEncoder } from '../../src/net/sync';

const must = (o: Outcome): Room => {
  if (!o.ok) throw new Error(o.error);
  return o.room;
};

const noEvents = (s: GameState): GameState => ({ ...s, events: [] });

const [UP, DOWN, RIGHT, ATTACK, JUMP, DEFEND] = [1, 2, 8, 16, 32, 64];

/** Walks, combos, jumps and throws all three specials (defend → direction → attack), then repeats. */
const PATTERN: readonly number[] = [
  ...Array<number>(18).fill(RIGHT),
  ATTACK, 0, ATTACK, 0, ATTACK, 0, 0, 0,
  DEFEND, 0, RIGHT, 0, ATTACK, ...Array<number>(30).fill(0),
  DEFEND, 0, UP, 0, ATTACK, ...Array<number>(30).fill(0),
  DEFEND, 0, DOWN, 0, ATTACK, ...Array<number>(30).fill(0),
  JUMP, 0, 0, 0, ATTACK, ...Array<number>(20).fill(0),
  DOWN, DOWN, DOWN, DOWN, ATTACK, 0,
];
const script = (n: number): number[] => Array.from({ length: n }, (_, i) => PATTERN[i % PATTERN.length] ?? 0);

interface Setup {
  readonly mode: Mode;
  readonly charId: CharId;
  readonly stage: StageChoice;
  readonly friendlyFire?: boolean;
  readonly seed: number;
}

/** One human ('me') plus server AI in every other seat, configured through the same calls the host's messages make. */
function startRoom(c: Setup): Room {
  let r = must(join(createRoom('ABCDEFGHJK'), { id: 'me', name: 'Me' }));
  r = must(setMode(r, 'me', c.mode));
  r = must(setRules(r, 'me', { stage: c.stage, friendlyFire: c.friendlyFire ?? false }));
  r = must(pick(r, 'me', { charId: c.charId }));
  return must(start(r, 'me', c.seed));
}

interface Run {
  readonly room: Room;
  readonly events: readonly GameEvent[];
}

/**
 * Plays `ticks` ticks on the server while a client predicts with the same inputs and rebuilds the
 * broadcast state from snapshots and deltas. Fails on the first tick either copy drifts.
 */
function playInLockstep(room0: Room, ticks: number): Run {
  let room = room0;
  const me = room.seats.findIndex((s) => s.playerId === 'me');
  const predictor = new Predictor(me);
  predictor.reconcile(room.game!, 0, heldInputs(room));
  const encoder = new SyncEncoder();
  const decoder = new SyncDecoder();
  const events: GameEvent[] = [];
  script(ticks).forEach((mask, i) => {
    if (room.phase !== 'playing') return;
    predictor.advance(i + 1, mask);
    room = must(queueInputs(room, 'me', i + 1, [mask]));
    const r = tick(room, 0);
    room = r.room;
    events.push(...r.events);
    encoder.collect(r.events);
    expect(noEvents(predictor.current!)).toEqual(noEvents(room.game!));
    if (room.game!.tick % BROADCAST_EVERY !== 0) return;
    const { snap, delta } = encoder.encode(room.game!);
    expect(delta ? decoder.apply({ t: 'delta', ...delta, ack: 0, held: [] }) : decoder.apply({ t: 'snap', state: snap.state, ack: 0, held: [], ev: snap.ev })).toBe(true);
    expect(decoder.current).toEqual(noEvents(room.game!));
  });
  return { room, events };
}

const kinds = (events: readonly GameEvent[]): Set<string> => new Set(events.map((e) => e.type));

describe('online rooms carry stage, friendly fire and survival', () => {
  it('the host sets the stage and friendly fire; others cannot', () => {
    let r = must(join(createRoom('ABCDEFGHJK'), { id: 'h', name: 'Host' }));
    r = must(join(r, { id: 'g', name: 'Guest' }));
    expect(viewOf(r)).toMatchObject({ stage: 'pier', friendlyFire: false });
    expect(setRules(r, 'g', { stage: 'cliff' })).toMatchObject({ ok: false, error: 'not-host' });
    r = must(setRules(r, 'h', { stage: 'foundry', friendlyFire: true }));
    expect(viewOf(r)).toMatchObject({ stage: 'foundry', friendlyFire: true });
    const s = must(start(r, 'h', 5));
    expect(s.game).toMatchObject({ stage: 'foundry', friendlyFire: true });
    expect(setRules(s, 'h', { stage: 'pier' })).toMatchObject({ ok: false, error: 'bad-phase' });
  });

  it('random stage is resolved from the seed and covers every stage', () => {
    const seen = new Set<StageId>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const s = startRoom({ mode: '1v1', charId: 'bram', stage: 'random', seed });
      expect(s.game!.stage).toBe(resolveStage('random', seed));
      seen.add(s.game!.stage);
    }
    expect([...seen].sort()).toEqual([...STAGE_IDS].sort());
  });

  it('friendly fire only applies to 2v2', () => {
    expect(startRoom({ mode: '1v1', charId: 'bram', stage: 'pier', friendlyFire: true, seed: 1 }).game!.friendlyFire).toBe(false);
    expect(startRoom({ mode: 'survival', charId: 'bram', stage: 'pier', friendlyFire: true, seed: 1 }).game!.friendlyFire).toBe(false);
    expect(startRoom({ mode: '2v2', charId: 'bram', stage: 'pier', friendlyFire: true, seed: 1 }).game!.friendlyFire).toBe(true);
  });

  it('survival seats four players on four teams and fills the rest with AI', () => {
    let r = createRoom('ABCDEFGHJK');
    for (const id of ['a', 'b', 'c']) r = must(join(r, { id, name: id }));
    r = must(setMode(r, 'a', 'survival'));
    expect(r.players.map((p) => p.team)).toEqual([0, 1, 2]);
    expect(pick(r, 'a', { team: 1 })).toMatchObject({ ok: false, error: 'team-full' });
    r = must(join(r, { id: 'd', name: 'd' }));
    expect(r.players.map((p) => p.team)).toEqual([0, 1, 2, 3]);
    const s = must(start(r, 'a', 3));
    expect(s.seats.map((x) => x.team)).toEqual([0, 1, 2, 3]);
    expect(new Set(s.game!.fighters.map((f) => f.team)).size).toBe(4);
  });

  it('switching survival back to 2v2 regroups players into two teams', () => {
    let r = createRoom('ABCDEFGHJK');
    for (const id of ['a', 'b', 'c', 'd']) r = must(join(r, { id, name: id }));
    r = must(setMode(r, 'a', 'survival'));
    r = must(setMode(r, 'a', '2v2'));
    expect([0, 1].map((t) => r.players.filter((p) => p.team === t).length)).toEqual([2, 2]);
    expect(setMode(r, 'a', '1v1')).toMatchObject({ ok: false, error: 'too-many-players' });
  });
});

describe('server and client agree on the new content', () => {
  const cases = CHAR_IDS.flatMap((charId, i) => STAGE_IDS.map((stage, j) => ({ charId, stage, seed: 101 + i * 7 + j })));
  const seen: GameEvent[] = [];

  it.each(cases)('$charId on $stage stays in lockstep', ({ charId, stage, seed }) => {
    const run = playInLockstep(startRoom({ mode: '2v2', charId, stage, seed }), 900);
    expect(run.room.game!.stage).toBe(stage);
    expect(run.events.some((e) => e.type === 'cast' && e.fighter === 0)).toBe(true);
    seen.push(...run.events);
  });

  it('survival with every character stays in lockstep', () => {
    const run = playInLockstep(startRoom({ mode: 'survival', charId: 'pell', stage: 'cliff', seed: 77 }), 1500);
    expect(new Set(run.room.game!.fighters.map((f) => f.charId)).size).toBe(4);
    seen.push(...run.events);
  });

  it('2v2 with friendly fire stays in lockstep', () => {
    const run = playInLockstep(startRoom({ mode: '2v2', charId: 'gunda', stage: 'foundry', friendlyFire: true, seed: 55 }), 1500);
    expect(run.room.game!.friendlyFire).toBe(true);
    seen.push(...run.events);
  });

  it('the runs above exercised specials, projectiles, items and both stage hazards', () => {
    const k = kinds(seen);
    for (const type of ['cast', 'projectile', 'itemSpawn', 'pickup', 'hit', 'hazard', 'ringout']) expect(k, type).toContain(type);
    const casters = new Set(seen.flatMap((e) => (e.type === 'cast' ? [e.special] : [])));
    expect([...casters].sort()).toEqual(['down', 'forward', 'up']);
  });
});
