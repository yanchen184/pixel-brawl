import { CHAR_IDS, STAGE_IDS, type AiLevel, type SpecialId, type CharId, type FighterSetup, type GameSetup, type MatchRule, type StageId, type Team } from '../logic';

/** `survival`: four fighters, every one on its own team, last one standing wins. */
export type Mode = '1v1' | '2v2' | 'survival';
export type P2Slot = 'off' | 'opponent' | 'teammate';
export type StageChoice = StageId | 'random';

export const MODES: readonly Mode[] = ['1v1', '2v2', 'survival'];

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
  /** Defaults to 'pier'. 'random' is resolved from the seed. */
  readonly stage?: StageChoice;
  /** Teammates can hit each other (2v2 only). Off when omitted. */
  readonly friendlyFire?: boolean;
  /** Characters for the CPU seats, in seat order. The default picks are used when omitted or too short. */
  readonly cpuChars?: readonly CharId[];
  /** Specials player 1 cannot use yet. */
  readonly p1Locked?: readonly SpecialId[];
  /** Daily-challenge rule. None when omitted. */
  readonly rule?: MatchRule;
}

export type Seat = 'p1' | 'p2' | 'cpu';

export interface RosterEntry {
  readonly setup: FighterSetup;
  readonly seat: Seat;
}

const other = (c: CharId): CharId => (c === 'bram' ? 'suzu' : 'bram');

/** Characters not yet taken, in roster order, then the taken ones again. */
function freeChars(taken: readonly CharId[]): CharId[] {
  return [...CHAR_IDS.filter((c) => !taken.includes(c)), ...taken];
}

function seatFor(team: Team, charId: CharId, who: Seat, autoP1: boolean, level: AiLevel): RosterEntry {
  const control = who === 'cpu' || (who === 'p1' && autoP1) ? 'ai' : 'human';
  return { setup: control === 'ai' ? { charId, team, control, level } : { charId, team, control }, seat: who };
}

function survivalRoster(c: MatchConfig, seat: (team: Team, charId: CharId, who: Seat) => RosterEntry): RosterEntry[] {
  const humans = [seat(0, c.p1Char, 'p1')];
  if (c.p2 === 'opponent') humans.push(seat(1, c.p2Char, 'p2'));
  const pool = freeChars(humans.map((h) => h.setup.charId));
  const cpus = ([1, 2, 3] as const).slice(humans.length - 1).map((team, i) => seat(team, pool[i], 'cpu'));
  return [...humans, ...cpus];
}

/** Builds the fighter list for a match. Empty slots are filled by AI. */
export function buildRoster(c: MatchConfig): RosterEntry[] {
  const level = c.level ?? 'normal';
  let cpuIndex = 0;
  const seat = (team: Team, charId: CharId, who: Seat): RosterEntry => {
    const picked = who === 'cpu' ? (c.cpuChars?.[cpuIndex++] ?? charId) : charId;
    const entry = seatFor(team, picked, who, c.autoP1 && who === 'p1', level);
    return who === 'p1' && c.p1Locked?.length ? { ...entry, setup: { ...entry.setup, lockedSpecials: c.p1Locked } } : entry;
  };
  if (c.mode === 'survival') return survivalRoster(c, seat);
  const p2Opp = c.p2 === 'opponent';
  const p2Mate = c.p2 === 'teammate' && c.mode === '2v2';
  const p1 = seat(0, c.p1Char, 'p1');
  if (c.mode === '1v1') {
    return [p1, p2Opp ? seat(1, c.p2Char, 'p2') : seat(1, other(c.p1Char), 'cpu')];
  }
  const mate = p2Mate ? seat(0, c.p2Char, 'p2') : seat(0, other(c.p1Char), 'cpu');
  const foeA = p2Opp ? seat(1, c.p2Char, 'p2') : seat(1, other(c.p1Char), 'cpu');
  const foeB = seat(1, c.p1Char, 'cpu');
  return [p1, mate, foeA, foeB];
}

/** The stage a config plays on; 'random' picks from the seed so a rematch with the same seed repeats it. */
export function resolveStage(c: MatchConfig): StageId {
  const choice = c.stage ?? 'pier';
  return choice === 'random' ? STAGE_IDS[c.seed % STAGE_IDS.length] : choice;
}

export function toGameSetup(c: MatchConfig, roster: readonly RosterEntry[]): GameSetup {
  return {
    seed: c.seed,
    fighters: roster.map((r) => r.setup),
    stage: resolveStage(c),
    friendlyFire: c.mode === '2v2' && c.friendlyFire === true,
    ...(c.rule ? { rule: c.rule } : {}),
  };
}
