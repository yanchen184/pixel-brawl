import { CHAR_IDS, type AiLevel, type CharId, type SpecialId, type StageId } from '../logic';
import type { MatchConfig, Mode } from '../app/roster';

export interface ArcadeFight {
  readonly mode: Mode;
  readonly stage: StageId;
  readonly level: AiLevel;
  /** CPU fighters in seat order (2v2: ally first, then the two rivals). */
  readonly cpuChars: readonly CharId[];
}

export const ARCADE_LENGTH = 6;

/** Deterministic shuffle so the same run seed gives the same ladder. */
function shuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Six fights of rising difficulty: two easy duels, a normal duel, a 2v2 with a CPU ally,
 * a hard duel and a four-way hard survival finale. Rivals never use the player's fighter.
 */
export function arcadeLadder(p1: CharId, seed: number): ArcadeFight[] {
  const r = shuffle(
    CHAR_IDS.filter((c) => c !== p1),
    seed,
  );
  return [
    { mode: '1v1', stage: 'pier', level: 'easy', cpuChars: [r[0]] },
    { mode: '1v1', stage: 'cliff', level: 'easy', cpuChars: [r[1]] },
    { mode: '1v1', stage: 'foundry', level: 'normal', cpuChars: [r[2]] },
    { mode: '2v2', stage: 'pier', level: 'normal', cpuChars: [r[3], r[4], r[0]] },
    { mode: '1v1', stage: 'cliff', level: 'hard', cpuChars: [r[4]] },
    { mode: 'survival', stage: 'foundry', level: 'hard', cpuChars: [r[1], r[2], r[3]] },
  ];
}

/** The CPU fighters the player has to beat in a fight (the 2v2 ally is skipped). */
export function rivalsOf(f: ArcadeFight): readonly CharId[] {
  return f.mode === '2v2' ? f.cpuChars.slice(1) : f.cpuChars;
}

export function fightConfig(f: ArcadeFight, p1Char: CharId, seed: number, p1Locked: readonly SpecialId[]): MatchConfig {
  return {
    mode: f.mode,
    p1Char,
    p2Char: p1Char,
    p2: 'off',
    seed,
    autoP1: false,
    level: f.level,
    stage: f.stage,
    friendlyFire: false,
    cpuChars: f.cpuChars,
    p1Locked,
  };
}
