import { CHAR_IDS, STAGE_IDS, type AiLevel, type CharId, type MatchRule, type SpecialId, type StageId } from '../logic';

/** Total XP needed to reach level 1, 2, 3, … */
export const LEVEL_XP: readonly number[] = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

/** Player level that unlocks each fighter. */
export const CHAR_UNLOCK_LEVEL: Readonly<Record<CharId, number>> = { bram: 1, suzu: 1, eko: 2, gunda: 3, tink: 5, pell: 7 };

/** Arcade wins with a fighter needed to unlock each special. */
export const SPECIAL_UNLOCK_WINS: Readonly<Record<SpecialId, number>> = { forward: 0, up: 2, down: 5 };

export const XP = {
  win: (fightIndex: number): number => 40 + 15 * fightIndex,
  loss: 10,
  clear: 200,
  daily: 150,
  challenge: 120,
} as const;

export type DailyKind = 'wins' | 'specials' | 'reach';

export interface DailyGoal {
  readonly day: string;
  readonly kind: DailyKind;
  readonly target: number;
  readonly count: number;
  readonly done: boolean;
}

export interface Progress {
  readonly xp: number;
  /** Arcade fights won, per fighter. */
  readonly wins: Readonly<Record<CharId, number>>;
  /** Full arcade clears, per fighter. */
  readonly clears: Readonly<Record<CharId, number>>;
  /** Furthest arcade fight reached (1-based), per fighter. */
  readonly best: Readonly<Record<CharId, number>>;
  readonly daily: DailyGoal;
  /** Consecutive days played, and the last day counted. */
  readonly streak: { readonly days: number; readonly last: string };
  readonly tutorialDone: boolean;
  readonly lastChar: CharId;
  /** Today's challenge: attempts and whether it was beaten. */
  readonly challenge: ChallengeState;
}

export interface ChallengeState {
  readonly day: string;
  readonly tries: number;
  readonly won: boolean;
}

/** One fixed fight per day, the same for every player: rival, stage and a rule twist. */
export interface DailyChallenge {
  readonly day: string;
  readonly rival: CharId;
  readonly stage: StageId;
  readonly rule: MatchRule;
  readonly level: AiLevel;
}

const CHALLENGE_RULES: readonly MatchRule[] = ['heavy', 'fullMeter', 'lastStand'];
/** Half health is handicap enough, so that rule keeps the rival on normal. */
const CHALLENGE_LEVEL: Readonly<Record<MatchRule, AiLevel>> = { heavy: 'hard', fullMeter: 'hard', lastStand: 'normal' };

const DAILY_TARGET: Readonly<Record<DailyKind, number>> = { wins: 3, specials: 8, reach: 4 };
const DAILY_KINDS: readonly DailyKind[] = ['wins', 'specials', 'reach'];

const perChar = (): Record<CharId, number> => Object.fromEntries(CHAR_IDS.map((c) => [c, 0])) as Record<CharId, number>;

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

function hashText(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** The same goal for everyone on a given day. */
export function dailyFor(day: string): DailyGoal {
  const h = hashText(day);
  const kind = DAILY_KINDS[h % DAILY_KINDS.length];
  return { day, kind, target: DAILY_TARGET[kind], count: 0, done: false };
}

/** Today's challenge. The rival is fixed for the day; a player using that fighter meets the next one in the roster. */
export function challengeFor(day: string, player: CharId): DailyChallenge {
  const h = hashText(`${day}#challenge`);
  const pick = CHAR_IDS[(h >>> 4) % CHAR_IDS.length];
  const rival = pick === player ? CHAR_IDS[(CHAR_IDS.indexOf(pick) + 1) % CHAR_IDS.length] : pick;
  const rule = CHALLENGE_RULES[h % CHALLENGE_RULES.length];
  return { day, rival, stage: STAGE_IDS[(h >>> 8) % STAGE_IDS.length], rule, level: CHALLENGE_LEVEL[rule] };
}

export function newProgress(today: string): Progress {
  return {
    xp: 0,
    wins: perChar(),
    clears: perChar(),
    best: perChar(),
    daily: dailyFor(today),
    streak: { days: 1, last: today },
    tutorialDone: false,
    lastChar: 'bram',
    challenge: { day: today, tries: 0, won: false },
  };
}

export function levelOf(xp: number): number {
  return LEVEL_XP.filter((need) => xp >= need).length;
}

/** XP into the current level and the size of that level, for the progress bar. `size` is 0 at max level. */
export function levelBar(xp: number): { readonly level: number; readonly into: number; readonly size: number } {
  const level = levelOf(xp);
  const base = LEVEL_XP[level - 1];
  const next = LEVEL_XP[level];
  return next === undefined ? { level, into: 0, size: 0 } : { level, into: xp - base, size: next - base };
}

export function isCharUnlocked(p: Progress, id: CharId): boolean {
  return levelOf(p.xp) >= CHAR_UNLOCK_LEVEL[id];
}

export function lockedSpecials(p: Progress, id: CharId): SpecialId[] {
  return (Object.keys(SPECIAL_UNLOCK_WINS) as SpecialId[]).filter((sid) => p.wins[id] < SPECIAL_UNLOCK_WINS[sid]);
}

/** Rolls the daily goal and streak forward to `today`. Unchanged when already on today. */
export function visit(p: Progress, today: string): Progress {
  const daily = p.daily.day === today ? p.daily : dailyFor(today);
  const challenge = p.challenge.day === today ? p.challenge : { day: today, tries: 0, won: false };
  const rolled = daily === p.daily && challenge === p.challenge ? p : { ...p, daily, challenge };
  if (p.streak.last === today) return rolled;
  const days = p.streak.last === previousDay(today) ? p.streak.days + 1 : 1;
  return { ...rolled, streak: { days, last: today } };
}

/** Applies one daily-challenge fight. The XP bonus is paid once per day. */
export function recordChallenge(p: Progress, won: boolean): { readonly progress: Progress; readonly gains: Gains } {
  const first = won && !p.challenge.won;
  const xpGain = first ? XP.challenge : XP.loss;
  const xp = p.xp + xpGain;
  const next: Progress = { ...p, xp, challenge: { ...p.challenge, tries: p.challenge.tries + 1, won: p.challenge.won || won } };
  const newChars = CHAR_IDS.filter((c) => !isCharUnlocked(p, c) && isCharUnlocked(next, c));
  return { progress: next, gains: { xp: xpGain, levelUp: levelOf(xp) > levelOf(p.xp), newChars, newSpecials: [], dailyDone: false } };
}

/** The next thing to unlock: a fighter by level first, then a special of `char` by wins. Null when everything is open. */
export type NextUnlock =
  | { readonly kind: 'char'; readonly id: CharId; readonly level: number; readonly xpLeft: number }
  | { readonly kind: 'special'; readonly id: SpecialId; readonly winsLeft: number };

export function nextUnlock(p: Progress, char: CharId): NextUnlock | null {
  const lockedChar = [...CHAR_IDS].filter((c) => !isCharUnlocked(p, c)).sort((a, b) => CHAR_UNLOCK_LEVEL[a] - CHAR_UNLOCK_LEVEL[b])[0];
  if (lockedChar) {
    const level = CHAR_UNLOCK_LEVEL[lockedChar];
    return { kind: 'char', id: lockedChar, level, xpLeft: LEVEL_XP[level - 1] - p.xp };
  }
  const special = lockedSpecials(p, char).sort((a, b) => SPECIAL_UNLOCK_WINS[a] - SPECIAL_UNLOCK_WINS[b])[0];
  return special ? { kind: 'special', id: special, winsLeft: SPECIAL_UNLOCK_WINS[special] - p.wins[char] } : null;
}

export interface FightReport {
  readonly char: CharId;
  /** 0-based fight index in the arcade run. */
  readonly fightIndex: number;
  readonly won: boolean;
  /** Specials player 1 cast during the fight. */
  readonly specials: number;
  /** The run is cleared with this win. */
  readonly cleared: boolean;
}

/** What changed, for the result screen. */
export interface Gains {
  readonly xp: number;
  readonly levelUp: boolean;
  readonly newChars: readonly CharId[];
  readonly newSpecials: readonly SpecialId[];
  readonly dailyDone: boolean;
}

function bumpDaily(d: DailyGoal, r: FightReport): DailyGoal {
  if (d.done) return d;
  const add = d.kind === 'wins' ? (r.won ? 1 : 0) : d.kind === 'specials' ? r.specials : 0;
  const count = d.kind === 'reach' ? Math.max(d.count, r.fightIndex + (r.won ? 2 : 1)) : d.count + add;
  const capped = Math.min(count, d.target);
  return { ...d, count: capped, done: capped >= d.target };
}

/** Applies one finished arcade fight. Pure: returns the new progress and what was gained. */
export function recordFight(p: Progress, r: FightReport): { readonly progress: Progress; readonly gains: Gains } {
  const daily = bumpDaily(p.daily, r);
  const dailyDone = daily.done && !p.daily.done;
  const xpGain = (r.won ? XP.win(r.fightIndex) : XP.loss) + (r.cleared ? XP.clear : 0) + (dailyDone ? XP.daily : 0);
  const xp = p.xp + xpGain;
  const wins = r.won ? { ...p.wins, [r.char]: p.wins[r.char] + 1 } : p.wins;
  const reached = Math.min(6, r.fightIndex + (r.won ? 2 : 1));
  const best = { ...p.best, [r.char]: Math.max(p.best[r.char], r.cleared ? 6 : reached) };
  const clears = r.cleared ? { ...p.clears, [r.char]: p.clears[r.char] + 1 } : p.clears;
  const next: Progress = { ...p, xp, wins, best, clears, daily };
  const newChars = CHAR_IDS.filter((c) => !isCharUnlocked(p, c) && isCharUnlocked(next, c));
  const before = lockedSpecials(p, r.char);
  const after = lockedSpecials(next, r.char);
  const newSpecials = before.filter((sid) => !after.includes(sid));
  return { progress: next, gains: { xp: xpGain, levelUp: levelOf(xp) > levelOf(p.xp), newChars, newSpecials, dailyDone } };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

function readPerChar(v: unknown): Record<CharId, number> {
  const out = perChar();
  if (!isRecord(v)) return out;
  for (const c of CHAR_IDS) out[c] = Math.floor(num(v[c], 0));
  return out;
}

/** Restores saved progress; anything missing or malformed falls back to a fresh value. */
export function parseProgress(raw: string | null, today: string): Progress {
  const fresh = newProgress(today);
  if (!raw) return fresh;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fresh;
  }
  if (!isRecord(data)) return fresh;
  const d = isRecord(data.daily) ? data.daily : {};
  const kind = DAILY_KINDS.includes(d.kind as DailyKind) ? (d.kind as DailyKind) : null;
  const daily: DailyGoal =
    kind && typeof d.day === 'string'
      ? { day: d.day, kind, target: DAILY_TARGET[kind], count: Math.min(num(d.count, 0), DAILY_TARGET[kind]), done: d.done === true }
      : fresh.daily;
  const s = isRecord(data.streak) ? data.streak : {};
  const lastChar = CHAR_IDS.includes(data.lastChar as CharId) ? (data.lastChar as CharId) : 'bram';
  const c = isRecord(data.challenge) ? data.challenge : {};
  const challenge: ChallengeState =
    typeof c.day === 'string' ? { day: c.day, tries: Math.floor(num(c.tries, 0)), won: c.won === true } : fresh.challenge;
  return visit(
    {
      xp: Math.floor(num(data.xp, 0)),
      wins: readPerChar(data.wins),
      clears: readPerChar(data.clears),
      best: readPerChar(data.best),
      daily,
      streak: typeof s.last === 'string' ? { days: Math.max(1, Math.floor(num(s.days, 1))), last: s.last } : fresh.streak,
      tutorialDone: data.tutorialDone === true,
      lastChar,
      challenge,
    },
    today,
  );
}
