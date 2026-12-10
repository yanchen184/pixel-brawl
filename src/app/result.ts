import type { Team } from '../logic';
import type { MatchConfig, RosterEntry } from './roster';

export const TEAM_NAMES = ['黃隊', '藍隊', '紅隊', '綠隊'] as const;

export interface ResultText {
  readonly title: string;
  readonly sub: string;
}

/** Result wording from the viewer's side: P1's team when a human plays P1, neutral otherwise. */
export function resultText(winner: Team | -1 | null, roster: readonly RosterEntry[], c: MatchConfig): ResultText {
  if (winner === null || winner === -1) return { title: '平手', sub: '雙方同時倒下' };
  const name = TEAM_NAMES[winner];
  const p2 = roster.find((r) => r.seat === 'p2');
  if (c.autoP1) return { title: `${name}獲勝`, sub: '電腦對戰結束' };
  if (p2 && p2.setup.team !== 0) {
    return { title: winner === 0 ? 'P1 獲勝' : 'P2 獲勝', sub: `${name}撐到最後` };
  }
  return winner === 0 ? { title: '勝利！', sub: `${name}撐到最後` } : { title: '落敗', sub: `${name}獲勝，再來一局吧` };
}
