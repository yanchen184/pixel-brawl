import { describe, expect, it } from 'vitest';
import { buildRoster, resolveStage, toGameSetup, type MatchConfig } from '../src/app/roster';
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

  it('survival puts four fighters on four teams with distinct characters', () => {
    const r = buildRoster({ ...base, mode: 'survival' });
    expect(r.map((x) => x.setup.team)).toEqual([0, 1, 2, 3]);
    expect(new Set(r.map((x) => x.setup.charId)).size).toBe(4);
    expect(r.filter((x) => x.setup.control === 'human')).toHaveLength(1);
  });

  it('survival with P2 as opponent seats two humans on their own teams', () => {
    const r = buildRoster({ ...base, mode: 'survival', p2: 'opponent' });
    expect(r.map((x) => `${x.seat}:${x.setup.team}`)).toEqual(['p1:0', 'p2:1', 'cpu:2', 'cpu:3']);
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
      stage: null,
      char: null,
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

  it('reads survival mode, a stage and a character', () => {
    const p = readParams('?mode=survival&stage=foundry&char=pell');
    expect([p.mode, p.stage, p.char]).toEqual(['survival', 'foundry', 'pell']);
    expect(readParams('?stage=moon&char=nobody').stage).toBeNull();
    expect(readParams('?stage=random').stage).toBe('random');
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

describe('game setup', () => {
  it('uses the chosen stage, defaults to the pier and picks a stage from the seed for random', () => {
    expect(toGameSetup({ ...base, stage: 'cliff' }, buildRoster(base)).stage).toBe('cliff');
    expect(toGameSetup(base, buildRoster(base)).stage).toBe('pier');
    const picks = new Set([1, 2, 3].map((seed) => resolveStage({ ...base, seed, stage: 'random' })));
    expect(picks.size).toBe(3);
  });

  it('turns friendly fire on only in 2v2', () => {
    const on = { ...base, friendlyFire: true };
    expect(toGameSetup({ ...on, mode: '2v2' }, buildRoster({ ...on, mode: '2v2' })).friendlyFire).toBe(true);
    expect(toGameSetup(on, buildRoster(on)).friendlyFire).toBe(false);
    expect(toGameSetup({ ...on, mode: 'survival' }, buildRoster({ ...on, mode: 'survival' })).friendlyFire).toBe(false);
  });
});

describe('survival result text', () => {
  const c: MatchConfig = { ...base, mode: 'survival' };
  it('tells P1 whether they were the last one standing', () => {
    const r = buildRoster(c);
    expect(resultText(0, r, c).title).toBe('勝利！');
    expect(resultText(2, r, c).title).toBe('落敗');
  });
});
