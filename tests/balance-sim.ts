import { CHAR_IDS, CHARACTERS, createGame, step, type AiLevel, type CharId, type GameState, type StageId } from '../src/logic';

/** Ticks after which an unfinished match is decided by remaining HP share. */
export const MATCH_CAP = 60 * 150;

export interface MatchResult {
  readonly winner: 0 | 1 | -1;
  readonly ticks: number;
}

function hpShare(s: GameState, team: 0 | 1): number {
  return s.fighters.filter((f) => f.team === team).reduce((sum, f) => sum + Math.max(0, f.hp) / CHARACTERS[f.charId].maxHp, 0);
}

/** One AI-vs-AI 1v1 match. */
export function runMatch(a: CharId, b: CharId, stage: StageId, seed: number, level: AiLevel = 'normal'): MatchResult {
  let s = createGame({
    seed,
    stage,
    fighters: [
      { charId: a, team: 0, control: 'ai', level },
      { charId: b, team: 1, control: 'ai', level },
    ],
  });
  while (s.phase === 'fight' && s.tick < MATCH_CAP) s = step(s, {});
  if (s.phase === 'over') return { winner: s.winner === 0 || s.winner === 1 ? s.winner : -1, ticks: s.tick };
  const d = hpShare(s, 0) - hpShare(s, 1);
  return { winner: d > 0 ? 0 : d < 0 ? 1 : -1, ticks: s.tick };
}

export interface BalanceRow {
  readonly id: CharId;
  readonly wins: number;
  readonly games: number;
  readonly rate: number;
}

/**
 * Every ordered pair of different characters on every stage, `seeds` matches each.
 * A draw counts as half a win for both sides.
 */
export function balanceTable(stages: readonly StageId[], seeds: number, level: AiLevel = 'normal'): BalanceRow[] {
  const wins = new Map<CharId, number>(CHAR_IDS.map((id) => [id, 0]));
  const games = new Map<CharId, number>(CHAR_IDS.map((id) => [id, 0]));
  for (const stage of stages) {
    for (const a of CHAR_IDS) {
      for (const b of CHAR_IDS) {
        if (a === b) continue;
        for (let i = 0; i < seeds; i += 1) {
          const r = runMatch(a, b, stage, 1000 + i * 7919 + CHAR_IDS.indexOf(a) * 31 + CHAR_IDS.indexOf(b), level);
          games.set(a, (games.get(a) ?? 0) + 1);
          games.set(b, (games.get(b) ?? 0) + 1);
          if (r.winner === 0) wins.set(a, (wins.get(a) ?? 0) + 1);
          else if (r.winner === 1) wins.set(b, (wins.get(b) ?? 0) + 1);
          else {
            wins.set(a, (wins.get(a) ?? 0) + 0.5);
            wins.set(b, (wins.get(b) ?? 0) + 0.5);
          }
        }
      }
    }
  }
  return CHAR_IDS.map((id) => {
    const g = games.get(id) ?? 0;
    const w = wins.get(id) ?? 0;
    return { id, wins: w, games: g, rate: g === 0 ? 0 : w / g };
  });
}
