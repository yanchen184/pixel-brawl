import { CHARACTERS } from './characters';
import type { StepRng } from './rng';
import { NO_INPUT, type Action, type Fighter, type GameState, type InputState } from './types';

const FREE_ACTIONS: ReadonlySet<Action> = new Set<Action>(['idle', 'walk', 'run', 'guard']);
const DISABLED_ACTIONS: ReadonlySet<Action> = new Set<Action>(['hurt', 'guardStun', 'fall', 'down', 'getup', 'ko']);
const ATTACK_RANGE_X = 28;
const ALIGN_Z = 6;
const LOW_HP_RATIO = 0.3;

type Dir = -1 | 1;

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

function comboPlan(rng: StepRng): InputState[] {
  const hits = rng.int(1, 3);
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
  const toward: Dir = t.x >= f.x ? 1 : -1;
  const c = CHARACTERS[f.charId];
  if (f.facing !== toward) return [press(dirKey(toward)), NO_INPUT];
  const roll = rng.next();
  if (roll < 0.14) return hold(press({ defend: true }), rng.int(10, 20));
  if (roll < 0.24 && f.mp >= c.rise.cost) return specialPlan({ up: true });
  if (roll < 0.32) return hold(press({ ...dirKey(toward === 1 ? -1 : 1), down: rng.chance(0.5) }), rng.int(8, 14));
  return comboPlan(rng);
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
  const targetX = t.x - toward * (ATTACK_RANGE_X - 8);
  return hold(press(steer(f, targetX, t.z, 3)), rng.int(6, 12));
}

function planFor(s: GameState, f: Fighter, rng: StepRng): InputState[] {
  const t = nearestEnemy(s, f);
  if (!t) return [NO_INPUT];
  const c = CHARACTERS[f.charId];
  const outmatched = f.hp < c.maxHp * LOW_HP_RATIO && t.hp > f.hp * 1.5;
  if (outmatched && rng.chance(0.4)) return retreatPlan(f, t, rng);
  const fromItem = itemPlan(s, f, t, rng);
  if (fromItem) return fromItem;
  const close = Math.abs(t.x - f.x) <= ATTACK_RANGE_X && Math.abs(t.z - f.z) <= ALIGN_Z;
  return close ? closePlan(f, t, rng) : approachPlan(f, t, rng);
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
  if (mem.plan.length === 0) {
    if (!FREE_ACTIONS.has(f.action) && f.action !== 'attack') return NO_INPUT;
    mem.plan = planFor(s, f, rng);
  }
  const [next, ...rest] = mem.plan;
  mem.plan = rest;
  return next ?? NO_INPUT;
}
