import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/logic';
import { applyPatch, diff } from '../../src/net/codec';
import { SNAPSHOT_EVERY, BROADCAST_EVERY } from '../../src/net/protocol';
import { createRoom, heldInputs, join, queueInputs, start, tick, type Outcome, type Room } from '../../src/net/room';
import { Predictor, SyncDecoder, SyncEncoder } from '../../src/net/sync';

const must = (o: Outcome): Room => {
  if (!o.ok) throw new Error(o.error);
  return o.room;
};

const noEvents = (s: GameState): GameState => ({ ...s, events: [] });

/** Deterministic pseudo-random input script. */
const script = (n: number): number[] => Array.from({ length: n }, (_, i) => [0, 8, 8, 16, 4, 4, 32, 64, 9, 0][(i * 7 + (i >> 3)) % 10] ?? 0);

const soloMatch = (seed: number): Room => must(start(must(join(createRoom('ABCDEFGHJK'), { id: 'me', name: 'Me' })), 'me', seed));

describe('codec diff/patch', () => {
  it('rebuilds the next state from the previous one', () => {
    let room = soloMatch(2);
    const a = noEvents(room.game!);
    room = must(queueInputs(room, 'me', 1, script(16)));
    for (let i = 0; i < 16; i += 1) room = tick(room, 0).room;
    const b = noEvents(room.game!);
    expect(applyPatch(a, diff(a, b))).toEqual(b);
    expect(diff(b, b)).toBeUndefined();
  });
});

describe('server and client agree', () => {
  it('client prediction with the same inputs equals the authoritative state', () => {
    const inputs = script(600);
    let room = soloMatch(11);
    const predictor = new Predictor(0);
    predictor.reconcile(room.game!, 0, heldInputs(room));
    inputs.forEach((mask, i) => {
      predictor.advance(i + 1, mask);
      room = must(queueInputs(room, 'me', i + 1, [mask]));
      room = tick(room, 0).room;
    });
    expect(noEvents(predictor.current!)).toEqual(noEvents(room.game!));
  });

  it('replays unacknowledged inputs on top of a late authoritative state', () => {
    const inputs = script(120);
    let room = soloMatch(4);
    const predictor = new Predictor(0);
    predictor.reconcile(room.game!, 0, heldInputs(room));
    inputs.forEach((mask, i) => predictor.advance(i + 1, mask));
    const expected = predictor.current!;
    // Server has only processed the first 90 inputs (latency).
    inputs.slice(0, 90).forEach((mask, i) => {
      room = must(queueInputs(room, 'me', i + 1, [mask]));
      room = tick(room, 0).room;
    });
    const replayed = predictor.reconcile(room.game!, room.queues.me!.applied, heldInputs(room));
    expect(predictor.pendingCount).toBe(30);
    expect(noEvents(replayed)).toEqual(noEvents(expected));
  });

  it('decoder rebuilds the exact server state from snapshots and deltas', () => {
    const inputs = script(400);
    let room = soloMatch(9);
    const encoder = new SyncEncoder();
    const decoder = new SyncDecoder();
    let snaps = 0;
    let deltas = 0;
    inputs.forEach((mask, i) => {
      room = must(queueInputs(room, 'me', i + 1, [mask]));
      const r = tick(room, 0);
      room = r.room;
      encoder.collect(r.events);
      if (room.game!.tick % BROADCAST_EVERY !== 0) return;
      const { snap, delta } = encoder.encode(room.game!);
      const ok = delta ? decoder.apply({ t: 'delta', ...delta, ack: 0, held: [] }) : decoder.apply({ t: 'snap', state: snap.state, ack: 0, held: [], ev: snap.ev });
      if (delta) deltas += 1;
      else snaps += 1;
      expect(ok).toBe(true);
      expect(decoder.current).toEqual(noEvents(room.game!));
    });
    expect(snaps).toBeGreaterThanOrEqual(Math.floor(400 / SNAPSHOT_EVERY));
    expect(deltas).toBeGreaterThan(snaps);
  });

  it('a delta against a state the client does not hold is refused', () => {
    const decoder = new SyncDecoder();
    expect(decoder.apply({ t: 'delta', base: 3, tick: 6, patch: null, ack: 0, held: [], ev: [] })).toBe(false);
  });
});
