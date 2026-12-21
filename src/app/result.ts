import type { Team } from '../logic';
import { L, charName } from '../i18n';
import type { MatchConfig, RosterEntry } from './roster';

export const TEAM_NAMES = ['黃隊', '藍隊', '紅隊', '綠隊'] as const;
const TEAM_NAMES_EN = ['Yellow team', 'Blue team', 'Red team', 'Green team'] as const;

export const teamName = (t: Team): string => L(TEAM_NAMES[t], TEAM_NAMES_EN[t]);

export interface ResultText {
  readonly title: string;
  readonly sub: string;
}

function survivalText(winner: Team, roster: readonly RosterEntry[], c: MatchConfig): ResultText {
  const champ = roster.find((r) => r.setup.team === winner);
  const name = champ ? charName(champ.setup.charId) : teamName(winner);
  const sub = L(`${name}撐到最後`, `${name} is the last one standing`);
  if (c.autoP1) return { title: L(`${teamName(winner)}獲勝`, `${teamName(winner)} wins`), sub };
  if (champ?.seat === 'p1') return { title: roster.some((r) => r.seat === 'p2') ? L('P1 獲勝', 'P1 wins') : L('勝利！', 'Victory!'), sub };
  if (champ?.seat === 'p2') return { title: L('P2 獲勝', 'P2 wins'), sub };
  return { title: L('落敗', 'Defeat'), sub: L(`${sub}，再來一局吧`, `${sub}. Try again!`) };
}

/** Result wording from the viewer's side: P1's team when a human plays P1, neutral otherwise. */
export function resultText(winner: Team | -1 | null, roster: readonly RosterEntry[], c: MatchConfig): ResultText {
  if (winner === null || winner === -1) return { title: L('平手', 'Draw'), sub: L('雙方同時倒下', 'Both sides fell together') };
  if (c.mode === 'survival') return survivalText(winner, roster, c);
  const name = teamName(winner);
  const p2 = roster.find((r) => r.seat === 'p2');
  const last = L(`${name}撐到最後`, `${name} held on to the end`);
  if (c.autoP1) return { title: L(`${name}獲勝`, `${name} wins`), sub: L('電腦對戰結束', 'CPU match over') };
  if (p2 && p2.setup.team !== 0) {
    return { title: winner === 0 ? L('P1 獲勝', 'P1 wins') : L('P2 獲勝', 'P2 wins'), sub: last };
  }
  return winner === 0
    ? { title: L('勝利！', 'Victory!'), sub: last }
    : { title: L('落敗', 'Defeat'), sub: L(`${name}獲勝，再來一局吧`, `${name} wins. Try again!`) };
}
