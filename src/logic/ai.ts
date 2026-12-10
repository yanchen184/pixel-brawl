import { CHARACTERS, SPECIAL_IDS, type SpecialDef } from './characters';
import { ITEM_DEFS } from './data/items';
import { horizontal } from './input';
import type { StepRng } from './rng';
import { dangerAt, hasFloor } from './stage';
import { NO_INPUT, type Action, type AiLevel, type Fighter, type GameState, type InputState, type Item, type SpecialId } from './types';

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
  /** Chance per plan to use a special whose range fits. */
  readonly special: number;
  /** Chance per plan to go for a nearby item. */
  readonly item: number;
  /** Ticks ahead the AI checks for floor and hazards before stepping; low values walk into them. */
  readonly look: number;
}

export const AI_PROFILES: Readonly<Record<AiLevel, AiProfile>> = {
  easy: { react: 0.15, guard: 0.12, backoff: 0.2, wait: 0.35, combo: 2, special: 0.08, item: 0.25, look: 3 },
  normal: { react: 0.4, guard: 0.18, backoff: 0.22, wait: 0.3, combo: 3, special: 0.16, item: 0.4, look: 12 },
  hard: { react: 0.65, guard: 0.2, backoff: 0.18, wait: 0.2, combo: 3, special: 0.22, item: 0.5, look: 16 },
};
const ENEMY_ATTACKS: ReadonlySet<Action> = new Set<Action>(['attack', 'airAttack', 'dash', 'rise', 'cast', 'swing']);
/** Below this HP ratio a fighter with a heal special uses it when it has room. */
const HEAL_HP_RATIO = 0.5;
const ITEM_SEEK_X = 200;
/** A target this close to open floor's end is worth knocking down for a ring-out. */
const LEDGE_X = 70;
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
  const fwd = c.specials.forward;
  if (fwd.kind === 'projectile' && f.mp >= fwd.cost && Math.abs(t.z - f.z) <= ALIGN_Z && rng.chance(0.35)) {
    return specialPlan(dirKey(away === 1 ? -1 : 1));
  }
  const drift = rng.chance(0.5) ? { up: true } : { down: true };
  return hold(press({ ...dirKey(away), ...drift }), rng.int(10, 18));
}

function wantsItem(f: Fighter, item: Item): boolean {
  const def = ITEM_DEFS[item.kind];
  if (def.use !== 'heal') return true;
  return f.hp < CHARACTERS[f.charId].maxHp * 0.75;
}

function heldPlan(s: GameState, f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const item = s.items.find((i) => i.id === f.holding);
  const toward = towardOf(f, t);
  const aligned = Math.abs(t.z - f.z) <= ALIGN_Z;
  const dx = Math.abs(t.x - f.x);
  if (item && ITEM_DEFS[item.kind].use === 'weapon') {
    if (aligned && dx <= 40) return [press(dirKey(toward)), press({ attack: true }), ...hold(NO_INPUT, 6)];
    if (aligned && dx > 90 && rng.chance(0.15)) return [press(dirKey(toward)), press({ down: true, attack: true }), NO_INPUT];
    return hold(press(steer(f, t.x - toward * 30, t.z, 3)), 8);
  }
  if (aligned) return [press(dirKey(toward)), press({ ...dirKey(toward), attack: true }), NO_INPUT];
  return hold(press(steer(f, f.x, t.z, 999)), 6);
}

function itemPlan(s: GameState, f: Fighter, t: Fighter, rng: StepRng): InputState[] | null {
  if (f.holding !== null) return heldPlan(s, f, t, rng);
  const item = s.items.find(
    (i) => i.state === 'ground' && i.y <= 1 && Math.abs(i.x - f.x) < ITEM_SEEK_X && wantsItem(f, i) && !dangerAt(s.stage, s.tick, i.x),
  );
  if (!item || !rng.chance(AI_PROFILES[f.aiLevel].item)) return null;
  if (Math.abs(item.x - f.x) <= 12 && Math.abs(item.z - f.z) <= 6) return [press({ attack: true }), NO_INPUT];
  return hold(press(steer(f, item.x, item.z, 6)), 8);
}

function specialKeys(id: SpecialId, toward: Dir): Partial<InputState> {
  if (id === 'forward') return dirKey(toward);
  return id === 'up' ? { up: true } : { down: true };
}

/** Where a special leaves the caster: rushes travel, the rest stay put. */
function landingX(f: Fighter, sp: SpecialDef): number {
  if (sp.kind !== 'rush') return f.x;
  const air = sp.vy > 0 ? (2 * sp.vy) / 0.25 : sp.move.startup + sp.move.active + sp.move.recovery;
  return f.x + f.facing * sp.vx * air;
}

/** A special that fits the current distance, or a heal when hurt. */
function specialChoice(s: GameState, f: Fighter, t: Fighter, rng: StepRng): InputState[] | null {
  const c = CHARACTERS[f.charId];
  const toward = towardOf(f, t);
  const dx = Math.abs(t.x - f.x);
  const aligned = Math.abs(t.z - f.z) <= ALIGN_Z;
  for (const id of SPECIAL_IDS) {
    const sp = c.specials[id];
    if (f.mp < sp.cost || sp.kind !== 'heal') continue;
    if (f.hp < c.maxHp * HEAL_HP_RATIO && dx >= sp.ai.minX) return specialPlan(specialKeys(id, toward));
  }
  if (!rng.chance(AI_PROFILES[f.aiLevel].special)) return null;
  const fits = SPECIAL_IDS.filter((id) => {
    const sp = c.specials[id];
    if (sp.kind === 'heal' || f.mp < sp.cost || !aligned) return false;
    if (dx < sp.ai.minX || dx > sp.ai.maxX) return false;
    return f.facing === toward && hasFloor(s.stage, s.tick, landingX(f, sp));
  });
  if (fits.length === 0) return null;
  const id = fits[rng.int(0, fits.length - 1)];
  return specialPlan(specialKeys(id, toward));
}

/** True when the target stands near the end of open floor (a ring-out is on). */
function nearLedge(s: GameState, t: Fighter): boolean {
  return !hasFloor(s.stage, s.tick, t.x - LEDGE_X) || !hasFloor(s.stage, s.tick, t.x + LEDGE_X);
}

function closePlan(s: GameState, f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const toward = towardOf(f, t);
  const c = CHARACTERS[f.charId];
  const p = AI_PROFILES[f.aiLevel];
  if (f.facing !== toward) return [press(dirKey(toward)), NO_INPUT];
  const roll = rng.next();
  if (roll < p.guard) return hold(press({ defend: true }), rng.int(12, 24));
  if (roll < p.guard + 0.08 && f.mp >= c.specials.up.cost) return specialPlan({ up: true });
  if (roll < p.guard + 0.08 + p.backoff) {
    return hold(press({ ...dirKey(toward === 1 ? -1 : 1), down: rng.chance(0.5) }), rng.int(14, 24));
  }
  if (nearLedge(s, t)) return comboPlan(rng, 3);
  return comboPlan(rng, p.combo);
}

function approachPlan(f: Fighter, t: Fighter, rng: StepRng): InputState[] {
  const dx = t.x - f.x;
  const toward: Dir = dx >= 0 ? 1 : -1;
  const aligned = Math.abs(t.z - f.z) <= ALIGN_Z;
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
  const special = specialChoice(s, f, t, rng);
  if (special) return special;
  const fromItem = itemPlan(s, f, t, rng);
  if (fromItem) return fromItem;
  const close = Math.abs(t.x - f.x) <= ATTACK_RANGE_X && Math.abs(t.z - f.z) <= ALIGN_Z;
  return close ? closePlan(s, f, t, rng) : approachPlan(f, t, rng);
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

/** Horizontal step a free fighter would take with this input over `ticks`. */
function stepAhead(f: Fighter, input: InputState, ticks: number): number {
  const h = horizontal(input);
  const c = CHARACTERS[f.charId];
  return h * (f.running ? c.runX : c.walkX) * ticks;
}

/** Drops horizontal movement that would walk off the floor or into a hazard within the lookahead. */
function safeInput(s: GameState, f: Fighter, input: InputState): InputState {
  if (!FREE_ACTIONS.has(f.action) || input.attack || input.jump) return input;
  const look = AI_PROFILES[f.aiLevel].look;
  const ahead = f.x + stepAhead(f, input, look);
  if (ahead === f.x) return input;
  const tick = s.tick + look;
  const safe = hasFloor(s.stage, tick, ahead) && hasFloor(s.stage, s.tick + 1, f.x + stepAhead(f, input, 1));
  if (safe && (dangerAt(s.stage, tick, f.x) || !dangerAt(s.stage, tick, ahead))) return input;
  f.running = false;
  return { ...input, left: false, right: false };
}

/** Steps out of a hazard that is warning or burning under the fighter. */
function escapePlan(s: GameState, f: Fighter): InputState[] | null {
  if (!FREE_ACTIONS.has(f.action) || f.y > 0) return null;
  const look = AI_PROFILES[f.aiLevel].look;
  if (!dangerAt(s.stage, s.tick + look, f.x)) return null;
  for (let d = 10; d <= 120; d += 10) {
    for (const dir of [-1, 1] as const) {
      const x = f.x + dir * d;
      if (hasFloor(s.stage, s.tick, x) && !dangerAt(s.stage, s.tick + look, x)) return hold(press(dirKey(dir)), Math.ceil(d / CHARACTERS[f.charId].walkX));
    }
  }
  return null;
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
  const escape = mem.plan.length === 0 || !mem.plan[0].left && !mem.plan[0].right ? escapePlan(s, f) : null;
  if (escape) mem.plan = escape;
  if (mem.plan.length === 0) {
    if (!FREE_ACTIONS.has(f.action) && f.action !== 'attack') return NO_INPUT;
    mem.plan = planFor(s, f, rng);
  }
  const [next, ...rest] = mem.plan;
  mem.plan = rest;
  return next ? safeInput(s, f, next) : NO_INPUT;
}
