import { describe, expect, it } from 'vitest';
import { MAX_INPUTS_PER_MESSAGE, MAX_MESSAGE_BYTES, parseClientMessage, RateLimiter, randomRoomCode, ROOM_CODE_PATTERN } from '../../src/net/protocol';
import { packInput, unpackInput, MAX_INPUT_MASK } from '../../src/net/codec';

const parse = (m: unknown) => parseClientMessage(JSON.stringify(m));

describe('parseClientMessage', () => {
  it('accepts every well-formed message', () => {
    expect(parse({ t: 'hello', ticket: 'a.b.c' })).toEqual({ t: 'hello', ticket: 'a.b.c' });
    expect(parse({ t: 'pick', charId: 'suzu' })).toMatchObject({ t: 'pick', charId: 'suzu' });
    expect(parse({ t: 'pick', team: 1 })).toMatchObject({ t: 'pick', team: 1 });
    expect(parse({ t: 'mode', mode: '1v1' })).toEqual({ t: 'mode', mode: '1v1' });
    expect(parse({ t: 'mode', mode: 'survival' })).toEqual({ t: 'mode', mode: 'survival' });
    expect(parse({ t: 'pick', charId: 'pell', team: 3 })).toMatchObject({ t: 'pick', charId: 'pell', team: 3 });
    expect(parse({ t: 'rules', stage: 'random' })).toMatchObject({ t: 'rules', stage: 'random' });
    expect(parse({ t: 'rules', stage: 'cliff', friendlyFire: true })).toEqual({ t: 'rules', stage: 'cliff', friendlyFire: true });
    expect(parse({ t: 'start' })).toEqual({ t: 'start' });
    expect(parse({ t: 'rematch' })).toEqual({ t: 'rematch' });
    expect(parse({ t: 'in', s: 1, k: [0, MAX_INPUT_MASK] })).toEqual({ t: 'in', s: 1, k: [0, MAX_INPUT_MASK] });
    expect(parse({ t: 'ping', c: 12.5 })).toEqual({ t: 'ping', c: 12.5 });
  });

  it.each([
    ['not JSON', '{'],
    ['an array', '[]'],
    ['unknown type', JSON.stringify({ t: 'admin' })],
    ['extra keys', JSON.stringify({ t: 'start', as: 'host' })],
    ['an identity claim on hello', JSON.stringify({ t: 'hello', ticket: 'x', id: 'someone' })],
    ['unknown character', JSON.stringify({ t: 'pick', charId: 'boss' })],
    ['bad team', JSON.stringify({ t: 'pick', team: 4 })],
    ['unknown stage', JSON.stringify({ t: 'rules', stage: 'moon' })],
    ['non-boolean friendly fire', JSON.stringify({ t: 'rules', friendlyFire: 'yes' })],
    ['empty rules', JSON.stringify({ t: 'rules' })],
    ['extra keys on rules', JSON.stringify({ t: 'rules', stage: 'pier', speed: 9 })],
    ['empty pick', JSON.stringify({ t: 'pick' })],
    ['bad mode', JSON.stringify({ t: 'mode', mode: '3v3' })],
    ['input mask out of range', JSON.stringify({ t: 'in', s: 1, k: [MAX_INPUT_MASK + 1] })],
    ['fractional mask', JSON.stringify({ t: 'in', s: 1, k: [1.5] })],
    ['sequence zero', JSON.stringify({ t: 'in', s: 0, k: [1] })],
    ['empty input batch', JSON.stringify({ t: 'in', s: 1, k: [] })],
    ['too many inputs', JSON.stringify({ t: 'in', s: 1, k: Array.from({ length: MAX_INPUTS_PER_MESSAGE + 1 }, () => 0) })],
    ['oversized message', JSON.stringify({ t: 'hello', ticket: 'x'.repeat(MAX_MESSAGE_BYTES) })],
  ])('rejects %s', (_name, raw) => {
    expect(parseClientMessage(raw)).toBeNull();
  });

  it('rejects binary frames', () => {
    expect(parseClientMessage(new ArrayBuffer(4))).toBeNull();
  });
});

describe('RateLimiter', () => {
  it('allows a burst, then refills over time', () => {
    const rl = new RateLimiter(3, 10, 0);
    expect([rl.take(0), rl.take(0), rl.take(0), rl.take(0)]).toEqual([true, true, true, false]);
    expect(rl.take(100)).toBe(true);
    expect(rl.take(100)).toBe(false);
  });
});

describe('room codes', () => {
  it('are 10 characters from the unambiguous alphabet and do not repeat', () => {
    const codes = Array.from({ length: 2000 }, randomRoomCode);
    expect(codes.every((c) => ROOM_CODE_PATTERN.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('input packing', () => {
  it('round-trips every mask', () => {
    for (let m = 0; m <= MAX_INPUT_MASK; m += 1) expect(packInput(unpackInput(m))).toBe(m);
  });
});
