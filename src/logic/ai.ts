import { CHARACTERS } from './characters';
import type { StepRng } from './rng';
import { NO_INPUT, type Action, type AiLevel, type Fighter, type GameState, type InputState } from './types';

const FREE_ACTIONS: ReadonlySet<Action> = new Set<Action>(['idle', 'walk', 'run', 'guard']);
const DISABLED_ACTIONS: ReadonlySet<Action> = new Set<Action>(['hurt', 'guardStun', 'fall', 'down', 'getup', 'ko']);
const ATTACK_RANGE_X = 28;
const ALIGN_Z = 6;
const LOW_HP_RATIO = 0.3;
/** Retreating only makes sense while the enemy is close enough to press; farther away it just stalls the match. */
const RETREAT_RANGE_X = 120;

type Dir = -1 | 1;

/** Per-difficulty tuning. Probabilities are per plan, except `react` which is per enemy attack start. */
interface AiProfile {
  /** Chance to guard when an adjacent enemy starts an attack. */
  readonly react: number;
  /** Chance to guard instead of attacking at close range. */
  readonly guard: number;
  /** Chance to step back out of range at close range. */
  readonly backoff: number;
  /** Chance to wait (spacing) at mid range instead of closing in. */
  readonly wait: number;
  /** Maximum hits per combo plan. */
  readonly combo: number;
}

export const AI_PROFILES: Readonly<Record<AiLevel, AiProfile>> = {
  easy: { react: 0.15, guard: 0.12, backoff: 0.2, wait: 0.35, combo: 2 },
  normal: { react: 0.4, guard: 0.18, backoff: 0.22, wait: 0.3, combo: 3 },
  hard: { react: 0.65, guard: 0.2, backoff: 0.18, wait: 0.2, combo: 3 },
};
const ENEMY_ATTACKS: ReadonlySet<Action> = new Set<Action>(['attack', 'airAttack', 'dash', 'rise', 'cast']);
const REACT_RANGE_X = 44;
const OVERLAP_X = 6;

const press = (keys: Partial<InputState>): InputState => ({ ...NO_INPUT, ...keys });
const hold = (input: InputState, ticks: number): InputState[] => Array.from({ length: ticks }, () => input);
const dirKey = (dir: Dir): Partial<InputState> => (dir === 1 ? { right: true } : { left: true });

/** Direction keys that move `f` toward (x, z), with a dead zone so it does not jitter. */
function steer(f: Fighter, x: number, z: number, deadX: number): Partial<InputState> {
  const keys: { left?: boolean; right?: boolean; up?: boolean; down?: boolean } = {};
  if (x - f.x > deadX) keys.right = true;
  else if (f.x - x > deadX) keys.left = true;
  if (z - f.z > 2) keys.down = true;
  else if (f.z - z > 2) keys.up = true;
  return keys;
}

/** Direction to `t`; when the two overlap, keeps the current facing so the AI does not spin in place. */
function towardOf(f: Fighter, t: Fighter): Dir {
  if (Math.abs(t.x - f.x) < OVERLAP_X) return f.facing;
  return t.x >= f.x ? 1 : -1;
}

function nearestEnemy(s: GameState, f: Fighter): Fighter | null {
  let best: Fighter | null = null;
  let bestD = Infinity;
  for (const t of s.fighters) {
    if (t.team === f.team || t.hp <= 0) continue;
    const d = Math.abs(t.x - f.x) + Math.abs(t.z - f.z) * 2;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function specialPlan(dir: Partial<InputState>): InputState[] {
  return [press({ defend: true }), NO_INPUT, press(dir), NO_INPUT, press({ attack: true }), NO_INPUT];
}

function comboPlan(rng: StepRng, maxHits: number): InputState[] {
  const hits = rng.int(1, maxHits);
  const plan: InputState[] = [];
  for (let i = 0; i < hits; i += 1) plan.push(press({ attack: true }), ...hold(NO_INPUT, 5));
  return plan;
}

function retreatPlan(f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const away: Dir = t.x >= f.x ? -1 : 1;
  const c = CHARACTERS[f.charId];
  if (f.mp >= c.wave.cost && Math.abs(t.z - f.z) <= ALIGN_Z && rng.chance(0.35)) {
    return specialPlan(dirKey(away === 1 ? -1 : 1));
  }
  const drift = rng.chance(0.5) ? { up: true } : { down: true };
  return hold(press({ ...dirKey(away), ...drift }), rng.int(10, 18));
}

function itemPlan(s: GameState, f: Fighter, t: Fighter, rng: StepRng): InputState[] | null {
  if (f.holding !== null) {
    if (Math.abs(t.z - f.z) <= ALIGN_Z) {
      const toward: Dir = t.x >= f.x ? 1 : -1;
      return [press(dirKey(toward)), press({ ...dirKey(toward), attack: true }), NO_INPUT];
    }
    return hold(press(steer(f, f.x, t.z, 999)), 6);
  }
  const item = s.items.find((i) => i.state === 'ground' && i.y <= 1 && Math.abs(i.x - f.x) < 140);
  if (!item || !rng.chance(0.4)) return null;
  if (Math.abs(item.x - f.x) <= 12 && Math.abs(item.z - f.z) <= 6) return [press({ attack: true }), NO_INPUT];
  return hold(press(steer(f, item.x, item.z, 6)), 8);
}

function closePlan(f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const toward = towardOf(f, t);
  const c = CHARACTERS[f.charId];
  const p = AI_PROFILES[f.aiLevel];
  if (f.facing !== toward) return [press(dirKey(toward)), NO_INPUT];
  const roll = rng.next();
  if (roll < p.guard) return hold(press({ defend: true }), rng.int(12, 24));
  if (roll < p.guard + 0.08 && f.mp >= c.rise.cost) return specialPlan({ up: true });
  if (roll < p.guard + 0.08 + p.backoff) {
    return hold(press({ ...dirKey(toward === 1 ? -1 : 1), down: rng.chance(0.5) }), rng.int(14, 24));
  }
  return comboPlan(rng, p.combo);
}

function approachPlan(f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const dx = t.x - f.x;
  const toward: Dir = dx >= 0 ? 1 : -1;
  const c = CHARACTERS[f.charId];
  const aligned = Math.abs(t.z - f.z) <= ALIGN_Z;
  if (aligned && f.mp >= c.wave.cost && Math.abs(dx) > 70 && rng.chance(0.12)) return specialPlan(dirKey(toward));
  if (aligned && Math.abs(dx) > 70 && Math.abs(dx) < 160 && rng.chance(0.15)) {
    return [press(dirKey(toward)), NO_INPUT, ...hold(press(dirKey(toward)), 14), press({ ...dirKey(toward), attack: true }), NO_INPUT];
  }
  if (Math.abs(dx) < 90 && rng.chance(AI_PROFILES[f.aiLevel].wait)) {
    return hold(press(steer(f, f.x, t.z, 999)), rng.int(14, 30));
  }
  const targetX = t.x - toward * (ATTACK_RANGE_X - 8);
  return hold(press(steer(f, targetX, t.z, 3)), rng.int(6, 12));
}

function planFor(s: GameState, f: Fighter, rng: StepRng): InputState[] {
  const t = nearestEnemy(s, f);
  if (!t) return [NO_INPUT];
  const c = CHARACTERS[f.charId];
  const outmatched =
    f.hp < c.maxHp * LOW_HP_RATIO && t.hp > f.hp * 1.5 && Math.abs(t.x - f.x) < RETREAT_RANGE_X;
  if (outmatched && rng.chance(0.4)) return retreatPlan(f, t, rng);
  const fromItem = itemPlan(s, f, t, rng);
  if (fromItem) return fromItem;
  const close = Math.abs(t.x - f.x) <= ATTACK_RANGE_X && Math.abs(t.z - f.z) <= ALIGN_Z;
  return close ? closePlan(f, t, rng) : approachPlan(f, t, rng);
}

/** True on the tick an adjacent enemy starts an attack `f` could still guard. */
function reactThreat(s: GameState, f: Fighter): boolean {
  if (!FREE_ACTIONS.has(f.action) || f.action === 'guard') return false;
  return s.fighters.some(
    (t) =>
      t.team !== f.team &&
      t.hp > 0 &&
      ENEMY_ATTACKS.has(t.action) &&
      t.actionTick === 1 &&
      t.freeze === 0 &&
      Math.abs(t.x - f.x) <= REACT_RANGE_X &&
      Math.abs(t.z - f.z) <= ALIGN_Z,
  );
}

/**
 * AI input for one tick. The AI queues short input plans (so key presses register as edges)
 * and only re-plans when the queue is empty and the fighter is free to act.
 */
export function decideAi(s: GameState, f: Fighter, rng: StepRng): InputState {
  const mem = f.ai;
  if (DISABLED_ACTIONS.has(f.action)) {
    mem.plan = [];
    return NO_INPUT;
  }
  const threat = reactThreat(s, f);
  if (threat && rng.chance(AI_PROFILES[f.aiLevel].react)) {
    mem.plan = hold(press({ defend: true }), 16);
  }
  if (mem.plan.length === 0) {
    if (!FREE_ACTIONS.has(f.action) && f.action !== 'attack') return NO_INPUT;
    mem.plan = planFor(s, f, rng);
  }
  const [next, ...rest] = mem.plan;
  mem.plan = rest;
  return next ?? NO_INPUT;
}
