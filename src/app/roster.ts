import type { AiLevel, CharId, FighterSetup, GameSetup, Team } from '../logic';

export type Mode = '1v1' | '2v2';
export type P2Slot = 'off' | 'opponent' | 'teammate';

export interface MatchConfig {
  readonly mode: Mode;
  readonly p1Char: CharId;
  readonly p2Char: CharId;
  readonly p2: P2Slot;
  readonly seed: number;
  /** When true, player 1 is also AI-controlled (test and demo mode). */
  readonly autoP1: boolean;
  /** Difficulty of every AI-controlled fighter. Defaults to 'normal'. */
  readonly level?: AiLevel;
}

export type Seat = 'p1' | 'p2' | 'cpu';

export interface RosterEntry {
  readonly setup: FighterSetup;
  readonly seat: Seat;
}

const other = (c: CharId): CharId => (c === 'bram' ? 'suzu' : 'bram');

function seatFor(team: Team, charId: CharId, who: Seat, autoP1: boolean, level: AiLevel): RosterEntry {
  const control = who === 'cpu' || (who === 'p1' && autoP1) ? 'ai' : 'human';
  return { setup: control === 'ai' ? { charId, team, control, level } : { charId, team, control }, seat: who };
}

/** Builds the fighter list for a match. Empty slots are filled by AI. */
export function buildRoster(c: MatchConfig): RosterEntry[] {
  const level = c.level ?? 'normal';
  const seat = (team: Team, charId: CharId, who: Seat, autoP1: boolean): RosterEntry => seatFor(team, charId, who, autoP1, level);
  const p2Opp = c.p2 === 'opponent';
  const p2Mate = c.p2 === 'teammate' && c.mode === '2v2';
  const p1 = seat(0, c.p1Char, 'p1', c.autoP1);
  if (c.mode === '1v1') {
    return [p1, p2Opp ? seat(1, c.p2Char, 'p2', false) : seat(1, other(c.p1Char), 'cpu', false)];
  }
  const mate = p2Mate ? seat(0, c.p2Char, 'p2', false) : seat(0, other(c.p1Char), 'cpu', false);
  const foeA = p2Opp ? seat(1, c.p2Char, 'p2', false) : seat(1, other(c.p1Char), 'cpu', false);
  const foeB = seat(1, c.p1Char, 'cpu', false);
  return [p1, mate, foeA, foeB];
}

export function toGameSetup(c: MatchConfig, roster: readonly RosterEntry[]): GameSetup {
  return { seed: c.seed, fighters: roster.map((r) => r.setup) };
}
