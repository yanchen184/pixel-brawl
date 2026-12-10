import { RESPAWN_HEIGHT, RESPAWN_INVULN, RINGOUT_DAMAGE, STAGES, type FerryDef, type HazardDef } from './data/stages';
import { applyHit, dropHeldItem, isHittable, setAction } from './combat';
import { STAGE_WIDTH } from './constants';
import type { Facing, Fighter, GameState, StageId } from './types';

/** Left edge of the ferry on `tick`. */
export function ferryX(f: FerryDef, tick: number): number {
  const travel = f.x1 - f.x0 - f.width;
  const quarter = f.period / 4;
  const t = tick % f.period;
  if (t < quarter) return f.x0;
  if (t < quarter * 2) return f.x0 + (travel * (t - quarter)) / quarter;
  if (t < quarter * 3) return f.x0 + travel;
  return f.x0 + travel - (travel * (t - quarter * 3)) / quarter;
}

export function onFerry(stage: StageId, tick: number, x: number): boolean {
  const f = STAGES[stage].ferry;
  if (!f) return false;
  const left = ferryX(f, tick);
  return x >= left && x <= left + f.width;
}

/** True when there is floor under `x` on `tick`. */
export function hasFloor(stage: StageId, tick: number, x: number): boolean {
  if (STAGES[stage].floor.some(([a, b]) => x >= a && x <= b)) return true;
  return onFerry(stage, tick, x);
}

/** How far the ferry moved during `tick`. */
export function ferryDelta(stage: StageId, tick: number): number {
  const f = STAGES[stage].ferry;
  return f ? ferryX(f, tick) - ferryX(f, tick - 1) : 0;
}

export type HazardPhase = 'idle' | 'warn' | 'active';

export function hazardPhase(h: HazardDef, tick: number): HazardPhase {
  const t = (tick + h.offset) % h.period;
  if (t >= h.period - h.active) return 'active';
  if (t >= h.period - h.active - h.warn) return 'warn';
  return 'idle';
}

/** Hazards that are warning or active and cover `x` on `tick`. */
export function dangerAt(stage: StageId, tick: number, x: number): boolean {
  return STAGES[stage].hazards.some((h) => x >= h.x0 - 6 && x <= h.x1 + 6 && hazardPhase(h, tick) !== 'idle');
}

/** Burns fighters standing in an active hazard. */
export function updateHazards(s: GameState): void {
  for (const h of STAGES[s.stage].hazards) {
    if (hazardPhase(h, s.tick) !== 'active') continue;
    const mid = (h.x0 + h.x1) / 2;
    for (const f of s.fighters) {
      if (!isHittable(f) || f.y > h.height || f.x < h.x0 || f.x > h.x1) continue;
      const facing: Facing = f.x >= mid ? 1 : -1;
      s.events.push({ type: 'hazard', x: f.x, z: f.z, y: f.y + 10, target: f.id });
      applyHit(s, f, { damage: h.damage, knock: 'down', stun: 0, push: 2, strong: true, facing, unblockable: true });
    }
  }
}

/** Nearest solid floor point to respawn on. */
function respawnX(stage: StageId, x: number): number {
  const spans = STAGES[stage].floor;
  const side = x < STAGE_WIDTH / 2 ? spans[0] : spans[spans.length - 1];
  return x < STAGE_WIDTH / 2 ? side[0] + 100 : side[1] - 100;
}

/** A fighter fell off the stage: lose HP, then drop back in (or stay out on a KO). */
export function ringOut(s: GameState, f: Fighter): void {
  dropHeldItem(s, f);
  s.events.push({ type: 'ringout', x: f.x, z: f.z, target: f.id });
  f.hp = Math.max(0, f.hp - RINGOUT_DAMAGE);
  f.vx = 0;
  f.vz = 0;
  f.vy = 0;
  if (f.hp <= 0) {
    setAction(f, 'ko');
    s.events.push({ type: 'ko', x: f.x, z: f.z, target: f.id });
    return;
  }
  f.x = respawnX(s.stage, f.x);
  f.y = RESPAWN_HEIGHT;
  f.running = false;
  f.special = null;
  setAction(f, 'jump');
  f.invuln = RESPAWN_INVULN;
}
