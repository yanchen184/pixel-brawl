import { describe, expect, it } from 'vitest';
import { RECONNECT_GRACE_MS } from '../../src/net/protocol';
import { createRoom, disconnect, join, pick, queueInputs, rematch, setMode, start, tick, type Outcome, type Room } from '../../src/net/room';

const must = (o: Outcome): Room => {
  if (!o.ok) throw new Error(`expected ok, got ${o.error}`);
  return o.room;
};

const errorOf = (o: Outcome): string | null => (o.ok ? null : o.error);

const withPlayers = (n: number, mode: '1v1' | '2v2' = '2v2'): Room => {
  let r = createRoom('ABCDEFGHJK');
  if (mode === '1v1') r = must(join(r, { id: 'u0', name: 'P0' }));
  if (mode === '1v1') r = must(setMode(r, 'u0', '1v1'));
  for (let i = mode === '1v1' ? 1 : 0; i < n; i += 1) r = must(join(r, { id: `u${i}`, name: `P${i}` }));
  return r;
};

/** Runs ticks until the match ends (all fighters AI-driven means no inputs are needed). */
const playOut = (room: Room, now = 0): Room => {
  let r = room;
  for (let i = 0; i < 60 * 60 * 10 && r.phase === 'playing'; i += 1) r = tick(r, now).room;
  return r;
};

describe('room: joining', () => {
  it('first player becomes host and players alternate teams', () => {
    const r = withPlayers(3);
    expect(r.hostId).toBe('u0');
    expect(r.players.map((p) => p.team)).toEqual([0, 1, 0]);
  });

  it('a fifth player is refused as full', () => {
    const r = withPlayers(4);
    expect(errorOf(join(r, { id: 'u4', name: 'P4' }))).toBe('full');
  });

  it('1v1 holds two players', () => {
    const r = withPlayers(2, '1v1');
    expect(errorOf(join(r, { id: 'u2', name: 'P2' }))).toBe('full');
  });

  it('new players cannot join a match in progress', () => {
    const r = must(start(withPlayers(2), 'u0', 1));
    expect(errorOf(join(r, { id: 'late', name: 'Late' }))).toBe('in-progress');
  });

  it('only the host changes mode, and 1v1 rejects a room of three', () => {
    const r = withPlayers(3);
    expect(errorOf(setMode(r, 'u1', '1v1'))).toBe('not-host');
    expect(errorOf(setMode(r, 'u0', '1v1'))).toBe('too-many-players');
  });

  it('picks change character and team, but not into a full team', () => {
    let r = withPlayers(3);
    r = must(pick(r, 'u1', { charId: 'bram' }));
    expect(r.players[1]?.charId).toBe('bram');
    expect(errorOf(pick(r, 'u1', { team: 0 }))).toBe('team-full');
    r = must(pick(r, 'u2', { team: 1 }));
    expect(r.players[2]?.team).toBe(1);
  });
});

describe('room: starting', () => {
  it('only the host starts; empty seats are filled by server AI', () => {
    const r = withPlayers(2);
    expect(errorOf(start(r, 'u1', 1))).toBe('not-host');
    const s = must(start(r, 'u0', 1));
    expect(s.phase).toBe('playing');
    expect(s.seats.map((x) => [x.team, x.ai, x.playerId])).toEqual([
      [0, false, 'u0'],
      [0, true, null],
      [1, false, 'u1'],
      [1, true, null],
    ]);
    expect(s.game?.fighters.map((f) => f.control)).toEqual(['human', 'ai', 'human', 'ai']);
  });

  it('1v1 has two fighters', () => {
    const s = must(start(withPlayers(1, '1v1'), 'u0', 3));
    expect(s.seats).toHaveLength(2);
    expect(s.seats[1]?.ai).toBe(true);
  });
});

describe('room: disconnects', () => {
  it('a player who comes back within the grace period keeps their fighter', () => {
    let r = must(start(withPlayers(2), 'u0', 1));
    r = disconnect(r, 'u1', 1000);
    r = tick(r, 1000 + RECONNECT_GRACE_MS - 1).room;
    r = must(join(r, { id: 'u1', name: 'P1' }));
    expect(r.players[1]?.connected).toBe(true);
    expect(r.seats[2]?.ai).toBe(false);
    expect(r.game?.fighters[2]?.control).toBe('human');
  });

  it('after the grace period the server AI takes the fighter over', () => {
    let r = must(start(withPlayers(2), 'u0', 1));
    r = disconnect(r, 'u1', 1000);
    r = tick(r, 1000 + RECONNECT_GRACE_MS).room;
    expect(r.seats[2]?.ai).toBe(true);
    expect(r.game?.fighters[2]?.control).toBe('ai');
    expect(errorOf(queueInputs(r, 'u1', 1, [1]))).toBe('not-seated');
  });

  it('in the lobby a player who stays away is removed and host passes on', () => {
    let r = withPlayers(2);
    r = disconnect(r, 'u0', 0);
    r = tick(r, RECONNECT_GRACE_MS).room;
    expect(r.players.map((p) => p.id)).toEqual(['u1']);
    expect(r.hostId).toBe('u1');
  });

  it('a player already gone at start is AI-driven from the first tick', () => {
    let r = withPlayers(2);
    r = disconnect(r, 'u1', 0);
    r = must(start(r, 'u0', 1));
    expect(r.seats[2]?.ai).toBe(true);
  });
});

describe('room: inputs', () => {
  const playing = (): Room => must(start(withPlayers(2), 'u0', 1));

  it('applies one queued input per tick and acknowledges it', () => {
    let r = must(queueInputs(playing(), 'u0', 1, [8, 8, 8]));
    r = tick(r, 0).room;
    expect(r.queues.u0).toMatchObject({ received: 3, applied: 1, held: 8 });
  });

  it('ignores inputs it already has and rejects gaps', () => {
    let r = must(queueInputs(playing(), 'u0', 1, [1, 2]));
    r = must(queueInputs(r, 'u0', 2, [2, 3]));
    expect(r.queues.u0?.pending).toEqual([1, 2, 3]);
    expect(errorOf(queueInputs(r, 'u0', 9, [1]))).toBe('bad-seq');
  });

  it('drops the oldest inputs when a client floods the queue', () => {
    const r = must(queueInputs(playing(), 'u0', 1, Array.from({ length: 16 }, () => 4)));
    expect(r.queues.u0?.pending.length).toBeLessThanOrEqual(8);
    expect(r.queues.u0?.applied).toBe(16 - (r.queues.u0?.pending.length ?? 0));
  });

  it('refuses inputs outside a match or from AI seats', () => {
    expect(errorOf(queueInputs(withPlayers(2), 'u0', 1, [1]))).toBe('bad-phase');
    expect(errorOf(queueInputs(playing(), 'nobody', 1, [1]))).toBe('not-seated');
  });
});

describe('room: result and rematch', () => {
  it('plays to a result, then the host brings everyone back to the lobby', () => {
    let r = withPlayers(2);
    r = disconnect(disconnect(r, 'u0', 0), 'u1', 0);
    r = must(start(r, 'u0', 5));
    r = playOut(r);
    expect(r.phase).toBe('result');
    expect(r.winner).not.toBeNull();
    expect(errorOf(rematch(r, 'u1'))).toBe('not-host');
    r = must(join(r, { id: 'u0', name: 'P0' }));
    r = must(rematch(r, 'u0'));
    expect(r.phase).toBe('lobby');
    expect(r.game).toBeNull();
    expect(must(start(r, 'u0', 6)).phase).toBe('playing');
  });
});
