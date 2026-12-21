import { describe, expect, it } from 'vitest';
import { CHARACTERS, CHAR_IDS, HEAVY_DAMAGE, LAST_STAND_HP, MAX_MP, NO_INPUT, createGame, type GameEvent } from '../src/logic';
import { buildRoster, toGameSetup, type MatchConfig } from '../src/app/roster';
import { HAPTIC_MS, hapticFor } from '../src/app/haptics';
import {
  LEVEL_XP,
  XP,
  challengeFor,
  newProgress,
  nextUnlock,
  parseProgress,
  recordChallenge,
  visit,
  type Progress,
} from '../src/cg/progress';
import { duel, place, play, press } from './helpers';

const DAY = '2026-12-22';
const jab = CHARACTERS.bram.combo[0];

function ruleGame(rule?: 'heavy' | 'fullMeter' | 'lastStand') {
  const c: MatchConfig = { mode: '1v1', p1Char: 'bram', p2Char: 'bram', p2: 'off', seed: 1, autoP1: false, cpuChars: ['suzu'], ...(rule ? { rule } : {}) };
  return createGame(toGameSetup(c, buildRoster(c)));
}

describe('match rules', () => {
  it('fullMeter starts every fighter with full MP', () => {
    for (const f of ruleGame('fullMeter').fighters) expect(f.mp).toBe(MAX_MP);
  });

  it('lastStand halves only player 1 health', () => {
    const plain = ruleGame();
    const s = ruleGame('lastStand');
    expect(s.fighters[0].hp).toBe(Math.round(plain.fighters[0].hp * LAST_STAND_HP));
    expect(s.fighters[1].hp).toBe(plain.fighters[1].hp);
  });

  it('heavy scales hit damage by 1.5x', () => {
    const base = place(place(duel(), 0, 400, 30, 1), 1, 418, 30, -1);
    const heavy = { ...base, damageScale: HEAVY_DAMAGE };
    const hp = heavy.fighters[1].hp;
    const after = play(heavy, 0, [press({ attack: true }), ...Array(12).fill(NO_INPUT)]);
    expect(after.fighters[1].hp).toBe(hp - Math.round(jab.damage * HEAVY_DAMAGE));
  });
});

describe('daily challenge', () => {
  it('is the same for everyone on a day and never pits a fighter against itself', () => {
    const a = challengeFor(DAY, 'bram');
    expect(challengeFor(DAY, 'bram')).toEqual(a);
    for (const p1 of CHAR_IDS) expect(challengeFor(DAY, p1).rival).not.toBe(p1);
  });

  it('cycles through every rule over a month', () => {
    const rules = new Set(Array.from({ length: 30 }, (_, i) => challengeFor(`2026-12-${String(i + 1).padStart(2, '0')}`, 'bram').rule));
    expect(rules).toEqual(new Set(['heavy', 'fullMeter', 'lastStand']));
  });

  it('pays the bonus once per day and counts every try', () => {
    const p = newProgress(DAY);
    const lost = recordChallenge(p, false);
    expect(lost.gains.xp).toBe(XP.loss);
    const won = recordChallenge(lost.progress, true);
    expect(won.gains.xp).toBe(XP.challenge);
    const again = recordChallenge(won.progress, true);
    expect(again.gains.xp).toBe(XP.loss);
    expect(again.progress.challenge).toEqual({ day: DAY, tries: 3, won: true });
  });

  it('resets on a new day and survives a save round-trip', () => {
    const won = recordChallenge(newProgress(DAY), true).progress;
    expect(parseProgress(JSON.stringify(won), DAY).challenge).toEqual(won.challenge);
    expect(visit(won, '2026-12-23').challenge).toEqual({ day: '2026-12-23', tries: 0, won: false });
  });

  it('loads old saves without a challenge field', () => {
    const { challenge: _drop, ...old } = newProgress(DAY);
    expect(parseProgress(JSON.stringify(old), DAY).challenge).toEqual({ day: DAY, tries: 0, won: false });
  });
});

describe('next unlock', () => {
  it('points to the next fighter by level with the XP still needed', () => {
    const next = nextUnlock(newProgress(DAY), 'bram');
    expect(next).toEqual({ kind: 'char', id: 'eko', level: 2, xpLeft: LEVEL_XP[1] });
  });

  it('points to the next special once every fighter is open', () => {
    const p: Progress = { ...newProgress(DAY), xp: 1_000_000 };
    expect(nextUnlock(p, 'bram')).toEqual({ kind: 'special', id: 'up', winsLeft: 2 });
    expect(nextUnlock({ ...p, wins: { ...p.wins, bram: 99 } }, 'bram')).toBeNull();
  });
});

describe('haptics', () => {
  const hit = (target: number, strong: boolean, special = false): GameEvent => ({
    type: 'hit', x: 0, z: 0, y: 0, strong, special, damage: 5, stop: 4, facing: 1, target,
  });

  it('buzzes only when player 1 takes a heavy hit or is knocked out', () => {
    expect(hapticFor([hit(0, false)])).toBe(0);
    expect(hapticFor([hit(1, true)])).toBe(0);
    expect(hapticFor([hit(0, true)])).toBe(HAPTIC_MS.strongHit);
    expect(hapticFor([hit(0, true), hit(0, true, true)])).toBe(HAPTIC_MS.special);
    expect(hapticFor([{ type: 'ko', x: 0, z: 0, target: 0 }])).toBe(HAPTIC_MS.ko);
  });
});
