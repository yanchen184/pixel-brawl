import { CHARACTERS, type Team } from '../logic';
import type { MatchConfig, RosterEntry } from './roster';

export const TEAM_NAMES = ['黃隊', '藍隊', '紅隊', '綠隊'] as const;

export interface ResultText {
  readonly title: string;
  readonly sub: string;
}

function survivalText(winner: Team, roster: readonly RosterEntry[], c: MatchConfig): ResultText {
  const champ = roster.find((r) => r.setup.team === winner);
  const name = champ ? CHARACTERS[champ.setup.charId].name : TEAM_NAMES[winner];
  const sub = `${name}撐到最後`;
  if (c.autoP1) return { title: `${TEAM_NAMES[winner]}獲勝`, sub };
  if (champ?.seat === 'p1') return { title: roster.some((r) => r.seat === 'p2') ? 'P1 獲勝' : '勝利！', sub };
  if (champ?.seat === 'p2') return { title: 'P2 獲勝', sub };
  return { title: '落敗', sub: `${sub}，再來一局吧` };
}

/** Result wording from the viewer's side: P1's team when a human plays P1, neutral otherwise. */
export function resultText(winner: Team | -1 | null, roster: readonly RosterEntry[], c: MatchConfig): ResultText {
  if (winner === null || winner === -1) return { title: '平手', sub: '雙方同時倒下' };
  if (c.mode === 'survival') return survivalText(winner, roster, c);
  const name = TEAM_NAMES[winner];
  const p2 = roster.find((r) => r.seat === 'p2');
  if (c.autoP1) return { title: `${name}獲勝`, sub: '電腦對戰結束' };
  if (p2 && p2.setup.team !== 0) {
    return { title: winner === 0 ? 'P1 獲勝' : 'P2 獲勝', sub: `${name}撐到最後` };
  }
  return winner === 0 ? { title: '勝利！', sub: `${name}撐到最後` } : { title: '落敗', sub: `${name}獲勝，再來一局吧` };
}
