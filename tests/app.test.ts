import { describe, expect, it } from 'vitest';
import { buildRoster, type MatchConfig } from '../src/app/roster';
import { readParams } from '../src/app/params';
import { resultText } from '../src/app/result';

const base: MatchConfig = { mode: '1v1', p1Char: 'bram', p2Char: 'suzu', p2: 'off', seed: 1, autoP1: false };

const summary = (c: MatchConfig) => buildRoster(c).map((r) => `${r.seat}:${r.setup.team}:${r.setup.charId}:${r.setup.control}`);

describe('roster', () => {
  it('1v1 without P2 fills the enemy slot with an AI of the other character', () => {
    expect(summary(base)).toEqual(['p1:0:bram:human', 'cpu:1:suzu:ai']);
  });

  it('1v1 with P2 as opponent puts both humans on opposite teams', () => {
    expect(summary({ ...base, p2: 'opponent', p2Char: 'bram' })).toEqual(['p1:0:bram:human', 'p2:1:bram:human']);
  });

  it('2v2 with P2 as teammate fills both enemy slots with AI', () => {
    expect(summary({ ...base, mode: '2v2', p2: 'teammate' })).toEqual([
      'p1:0:bram:human',
      'p2:0:suzu:human',
      'cpu:1:suzu:ai',
      'cpu:1:bram:ai',
    ]);
  });

  it('teammate is ignored in 1v1 and the slot becomes an AI opponent', () => {
    expect(summary({ ...base, p2: 'teammate' })).toEqual(['p1:0:bram:human', 'cpu:1:suzu:ai']);
  });

  it('autoP1 hands player 1 to the AI', () => {
    expect(buildRoster({ ...base, autoP1: true })[0].setup.control).toBe('ai');
  });
});

describe('url params', () => {
  it('reads valid values', () => {
    expect(readParams('?test=1&speed=12&auto=1&start=1&mode=2v2&seed=42')).toEqual({
      test: true,
      speed: 12,
      auto: true,
      start: true,
      mode: '2v2',
      seed: 42,
      room: null,
      online: false,
    });
  });

  it('reads a room code from a shared link and rejects malformed codes', () => {
    expect(readParams('?room=abcd123456').room).toBe('ABCD123456');
    expect(readParams('?room=ABCDI23456').room).toBeNull();
    expect(readParams('?room=ABC').room).toBeNull();
    expect(readParams('?online=1').online).toBe(true);
  });

  it('clamps speed and ignores invalid values', () => {
    const p = readParams('?speed=999&mode=3v3&seed=-4');
    expect(p.speed).toBe(16);
    expect(p.mode).toBeNull();
    expect(p.seed).toBeNull();
    expect(readParams('').speed).toBe(1);
  });
});

describe('result text', () => {
  it('reports a draw', () => {
    expect(resultText(-1, buildRoster(base), base).title).toBe('平手');
  });

  it('speaks from P1 side against the computer', () => {
    const r = buildRoster(base);
    expect(resultText(0, r, base).title).toBe('勝利！');
    expect(resultText(1, r, base).title).toBe('落敗');
  });

  it('names the winning player when P2 is an opponent', () => {
    const c: MatchConfig = { ...base, p2: 'opponent' };
    expect(resultText(1, buildRoster(c), c).title).toBe('P2 獲勝');
  });
});
