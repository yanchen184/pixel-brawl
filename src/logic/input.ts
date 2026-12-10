import { PRESS_HISTORY, SEQUENCE_WINDOW } from './constants';
import type { Facing, InputKey, InputState, KeyPress, SpecialId } from './types';

/** Order matters when keys go down on the same tick: defend first, attack last, so a chord reads as a sequence. */
const KEYS: readonly InputKey[] = ['defend', 'up', 'down', 'left', 'right', 'jump', 'attack'];

/** Keys that went from released to pressed between two ticks. */
export function pressedKeys(prev: InputState, cur: InputState): InputKey[] {
  return KEYS.filter((k) => cur[k] && !prev[k]);
}

export function recordPresses(history: readonly KeyPress[], keys: readonly InputKey[], tick: number): KeyPress[] {
  const next = [...history, ...keys.map((key) => ({ key, tick }))];
  return next.slice(Math.max(0, next.length - PRESS_HISTORY));
}

export interface SpecialMatch {
  readonly special: SpecialId;
  /** Facing the special is aimed toward: the pressed side for 'forward', unchanged otherwise. */
  readonly facing: Facing;
}

/**
 * Recognises defend → direction → attack. `history` must already contain the attack press of this tick.
 * Left/right gives the forward special, up and down give their own. Presses of other keys in between break it.
 */
export function detectSpecial(history: readonly KeyPress[], tick: number, facing: Facing): SpecialMatch | null {
  const n = history.length;
  if (n < 3) return null;
  const atk = history[n - 1];
  const dir = history[n - 2];
  const def = history[n - 3];
  if (atk.key !== 'attack' || atk.tick !== tick) return null;
  if (def.key !== 'defend') return null;
  if (tick - def.tick > SEQUENCE_WINDOW) return null;
  if (dir.tick < def.tick) return null;
  if (dir.key === 'up') return { special: 'up', facing };
  if (dir.key === 'down') return { special: 'down', facing };
  if (dir.key === 'right') return { special: 'forward', facing: 1 };
  if (dir.key === 'left') return { special: 'forward', facing: -1 };
  return null;
}

/** Horizontal intent: -1, 0 or 1. */
export function horizontal(input: InputState): -1 | 0 | 1 {
  if (input.left === input.right) return 0;
  return input.left ? -1 : 1;
}

export function vertical(input: InputState): -1 | 0 | 1 {
  if (input.up === input.down) return 0;
  return input.up ? -1 : 1;
}
