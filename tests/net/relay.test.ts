import { describe, expect, it } from 'vitest';
import { RECONNECT_GRACE_MS } from '../../src/net/protocol';
import { HASH_EVERY, MAX_QUEUE, parseRelayMessage, RelayRoom } from '../../src/net/relay';

function playing(): RelayRoom {
  const room = new RelayRoom('ABCDEFGHJK');
  expect(room.join('a', 'A')).toEqual({ ok: true, seat: 0 });
  expect(room.join('b', 'B')).toEqual({ ok: true, seat: 1 });
  expect(room.start('a', 7, false)).toEqual({ ok: true });
  return room;
}

const decode = (log: string): number[] => [...atob(log)].map((c) => c.charCodeAt(0));

describe('parseRelayMessage', () => {
  it('accepts valid messages and rejects malformed ones', () => {
    expect(parseRelayMessage('{"t":"in","s":1,"k":[1,2]}')).toEqual({ t: 'in', s: 1, k: [1, 2] });
    expect(parseRelayMessage('{"t":"pick","charId":"suzu"}')).toEqual({ t: 'pick', charId: 'suzu' });
    expect(parseRelayMessage(`{"t":"hash","n":${HASH_EVERY},"h":4294967295}`)).toEqual({ t: 'hash', n: HASH_EVERY, h: 4294967295 });
    expect(parseRelayMessage('{"t":"in","s":1,"k":[64]}')).toBeNull();
    expect(parseRelayMessage('{"t":"hash","n":61,"h":1}')).toBeNull();
    expect(parseRelayMessage('{"t":"pick","charId":"x"}')).toBeNull();
    expect(parseRelayMessage('{"t":"start","x":1}')).toBeNull();
    expect(parseRelayMessage('not json')).toBeNull();
  });
});

describe('RelayRoom', () => {
  it('only the host starts, and only with an opponent', () => {
    const room = new RelayRoom('ABCDEFGHJK');
    room.join('a', 'A');
    expect(room.start('a', 1, false)).toEqual({ ok: false, error: 'need-opponent' });
    room.join('b', 'B');
    expect(room.start('b', 1, false)).toEqual({ ok: false, error: 'not-host' });
    expect(room.join('c', 'C')).toEqual({ ok: false, error: 'room-full' });
    expect(room.start('a', 1, false)).toEqual({ ok: true });
    expect(room.goMessage()).toEqual({ t: 'go', match: 1, seed: 1, chars: ['bram', 'suzu'] });
  });

  it('forwards one input per seat per tick and repeats held directions without press bits', () => {
    const room = playing();
    room.queueInputs('a', 1, [1 | 8, 2]);
    room.queueInputs('b', 1, [4]);
    expect(room.tick(0).frame).toEqual({ t: 'f', n: 0, k: [9, 4], ai: 0 });
    expect(room.tick(0).frame).toEqual({ t: 'f', n: 1, k: [2, 4], ai: 0 });
    room.queueInputs('b', 2, [4 | 32]);
    expect(room.tick(0).frame).toEqual({ t: 'f', n: 2, k: [2, 36], ai: 0 });
    expect(room.tick(0).frame).toEqual({ t: 'f', n: 3, k: [2, 4], ai: 0 });
  });

  it('ignores resent samples and keeps press bits when the queue overflows', () => {
    const room = playing();
    room.queueInputs('a', 1, [8, 0]);
    room.queueInputs('a', 1, [8, 0, 1]);
    expect(room.tick(0).frame?.k[0]).toBe(8);
    expect(room.tick(0).frame?.k[0]).toBe(0);
    expect(room.tick(0).frame?.k[0]).toBe(1);
    room.queueInputs('a', 4, [32, ...Array<number>(MAX_QUEUE).fill(0)]);
    expect(room.tick(0).frame?.k[0]).toBe(32);
  });

  it('hands a dropped seat to the computer after the grace period and back on reconnect', () => {
    const room = playing();
    room.disconnect('b', 1000);
    expect(room.tick(1000 + RECONNECT_GRACE_MS - 1).frame?.ai).toBe(0);
    const out = room.tick(1000 + RECONNECT_GRACE_MS);
    expect(out.frame?.ai).toBe(2);
    expect(out.roomChanged).toBe(true);
    expect(room.view().seats[1]?.ai).toBe(true);
    expect(room.join('b', 'B')).toEqual({ ok: true, seat: 1 });
    expect(room.tick(0).frame?.ai).toBe(0);
  });

  it('keeps the whole input log for a reconnecting client', () => {
    const room = playing();
    room.queueInputs('a', 1, [1, 2]);
    room.queueInputs('b', 1, [4]);
    room.tick(0);
    room.tick(0);
    const sync = room.syncMessage();
    expect(sync?.t).toBe('sync');
    if (sync?.t !== 'sync') return;
    expect(sync.seed).toBe(7);
    expect(decode(sync.log)).toEqual([1, 4, 0, 2, 4, 0]);
  });

  it('counts a desync when the two hashes differ', () => {
    const room = playing();
    for (let i = 0; i < HASH_EVERY * 2; i++) room.tick(0);
    expect(room.reportHash('a', HASH_EVERY, 5)).toBe(false);
    expect(room.reportHash('b', HASH_EVERY, 5)).toBe(false);
    expect(room.reportHash('a', HASH_EVERY * 2, 5)).toBe(false);
    expect(room.reportHash('b', HASH_EVERY * 2, 6)).toBe(true);
    expect(room.view().desyncs).toBe(1);
  });

  it('shows the result once both players report the same end, then allows a rematch', () => {
    const room = playing();
    for (let i = 0; i < 10; i++) room.tick(0);
    room.reportOver('a', 9, 1);
    expect(room.phase).toBe('playing');
    room.reportOver('b', 9, 1);
    expect(room.phase).toBe('result');
    expect(room.winner).toBe(1);
    expect(room.desyncs).toBe(0);
    expect(room.start('b', 3, true)).toEqual({ ok: true });
    expect(room.goMessage()).toMatchObject({ match: 2, seed: 3 });
    expect(room.view().tick).toBe(0);
  });

  it('does not wait for a disconnected opponent to report the end', () => {
    const room = playing();
    for (let i = 0; i < 10; i++) room.tick(0);
    room.disconnect('b', 0);
    room.reportOver('a', 9, 0);
    expect(room.phase).toBe('result');
    expect(room.winner).toBe(0);
  });
});
