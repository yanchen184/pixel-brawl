import { describe, expect, it } from 'vitest';
import { createGame, CHAR_IDS } from '../src/logic';
import { buildRoster, toGameSetup } from '../src/app/roster';
import { arcadeLadder, fightConfig, rivalsOf, ARCADE_LENGTH } from '../src/cg/arcade';
import {
  XP,
  dailyFor,
  isCharUnlocked,
  levelBar,
  levelOf,
  lockedSpecials,
  newProgress,
  parseProgress,
  recordFight,
  visit,
} from '../src/cg/progress';

const DAY = '2026-12-22';

describe('arcade ladder', () => {
  it('has six fights of rising difficulty that never use the player character as a rival', () => {
    for (const p1 of CHAR_IDS) {
      const ladder = arcadeLadder(p1, 42);
      expect(ladder).toHaveLength(ARCADE_LENGTH);
      expect(ladder.map((f) => f.level)).toEqual(['easy', 'easy', 'normal', 'normal', 'hard', 'hard']);
      expect(ladder.map((f) => f.mode)).toEqual(['1v1', '1v1', '1v1', '2v2', '1v1', 'survival']);
      for (const f of ladder) expect(f.cpuChars).not.toContain(p1);
    }
  });

  it('is deterministic per seed and varies across seeds', () => {
    expect(arcadeLadder('bram', 7)).toEqual(arcadeLadder('bram', 7));
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => arcadeLadder('bram', s)[0].cpuChars[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('2v2 rivals exclude the ally', () => {
    const f = arcadeLadder('suzu', 3)[3];
    expect(rivalsOf(f)).toEqual(f.cpuChars.slice(1));
  });

  it('fight config seats the chosen CPU characters in order', () => {
    const ladder = arcadeLadder('eko', 9);
    const duel = buildRoster(fightConfig(ladder[0], 'eko', 1, []));
    expect(duel.map((r) => r.setup.charId)).toEqual(['eko', ladder[0].cpuChars[0]]);
    const team = buildRoster(fightConfig(ladder[3], 'eko', 1, []));
    expect(team.map((r) => `${r.setup.team}:${r.setup.charId}`)).toEqual([
      '0:eko',
      `0:${ladder[3].cpuChars[0]}`,
      `1:${ladder[3].cpuChars[1]}`,
      `1:${ladder[3].cpuChars[2]}`,
    ]);
    const surv = buildRoster(fightConfig(ladder[5], 'eko', 1, []));
    expect(surv.map((r) => r.setup.charId)).toEqual(['eko', ...ladder[5].cpuChars]);
    expect(surv.slice(1).every((r) => r.setup.control === 'ai' && r.setup.level === 'hard')).toBe(true);
  });

  it('locked specials reach only player 1 in the game state', () => {
    const c = fightConfig(arcadeLadder('bram', 1)[0], 'bram', 1, ['up', 'down']);
    const g = createGame(toGameSetup(c, buildRoster(c)));
    expect(g.fighters[0].lockedSpecials).toEqual(['up', 'down']);
    expect(g.fighters[1].lockedSpecials).toBeUndefined();
  });
});

describe('progress', () => {
  it('levels follow the XP table and the bar reports progress inside a level', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(99)).toBe(1);
    expect(levelOf(100)).toBe(2);
    expect(levelBar(130)).toEqual({ level: 2, into: 30, size: 150 });
    expect(levelBar(99999).size).toBe(0);
  });

  it('a new player has two fighters and only the forward special', () => {
    const p = newProgress(DAY);
    expect(CHAR_IDS.filter((c) => isCharUnlocked(p, c))).toEqual(['bram', 'suzu']);
    expect(lockedSpecials(p, 'bram')).toEqual(['up', 'down']);
  });

  it('wins give rising XP, unlock specials and the next fighter', () => {
    let p = { ...newProgress(DAY), daily: { ...dailyFor(DAY), done: true } };
    const gains = [0, 1, 2].map((fightIndex) => {
      const r = recordFight(p, { char: 'bram', fightIndex, won: true, specials: 0, cleared: false });
      p = r.progress;
      return r.gains;
    });
    expect(gains.map((g) => g.xp)).toEqual([XP.win(0), XP.win(1), XP.win(2)]);
    expect(gains[1].newSpecials).toEqual(['up']);
    expect(gains[2].newChars).toEqual(['eko']);
    expect(gains[2].levelUp).toBe(true);
    expect(p.best.bram).toBe(4);
  });

  it('a loss gives a little XP and does not count as a win', () => {
    const p = newProgress(DAY);
    const r = recordFight(p, { char: 'suzu', fightIndex: 2, won: false, specials: 0, cleared: false });
    expect(r.progress.wins.suzu).toBe(0);
    expect(r.progress.best.suzu).toBe(3);
    expect(p.xp).toBe(0);
  });

  it('a clear adds the clear bonus and counts the clear', () => {
    const r = recordFight(newProgress(DAY), { char: 'bram', fightIndex: 5, won: true, specials: 0, cleared: true });
    expect(r.gains.xp).toBeGreaterThanOrEqual(XP.win(5) + XP.clear);
    expect(r.progress.clears.bram).toBe(1);
    expect(r.progress.best.bram).toBe(6);
  });

  it('the daily goal pays once', () => {
    const base = { ...newProgress(DAY), daily: { ...dailyFor(DAY), kind: 'wins' as const, target: 3, count: 2, done: false } };
    const r = recordFight(base, { char: 'bram', fightIndex: 0, won: true, specials: 0, cleared: false });
    expect(r.gains.dailyDone).toBe(true);
    expect(r.gains.xp).toBe(XP.win(0) + XP.daily);
    const again = recordFight(r.progress, { char: 'bram', fightIndex: 1, won: true, specials: 0, cleared: false });
    expect(again.gains.dailyDone).toBe(false);
  });

  it('streak grows on consecutive days and resets after a gap', () => {
    const p = newProgress('2026-12-31');
    expect(visit(p, '2026-12-31')).toBe(p);
    const next = visit(p, '2027-01-01');
    expect(next.streak).toEqual({ days: 2, last: '2027-01-01' });
    expect(next.daily.day).toBe('2027-01-01');
    expect(visit(next, '2027-01-05').streak.days).toBe(1);
  });

  it('saved progress round-trips and bad data falls back to a fresh save', () => {
    const r = recordFight(newProgress(DAY), { char: 'tink', fightIndex: 3, won: true, specials: 4, cleared: false });
    const saved = { ...r.progress, tutorialDone: true, lastChar: 'tink' as const };
    expect(parseProgress(JSON.stringify(saved), DAY)).toEqual(saved);
    expect(parseProgress('not json', DAY)).toEqual(newProgress(DAY));
    expect(parseProgress(null, DAY)).toEqual(newProgress(DAY));
    const tampered = parseProgress(JSON.stringify({ xp: -5, lastChar: 'zzz', wins: { bram: 'x' } }), DAY);
    expect(tampered.xp).toBe(0);
    expect(tampered.lastChar).toBe('bram');
    expect(tampered.wins.bram).toBe(0);
  });
});
