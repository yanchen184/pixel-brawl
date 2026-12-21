import { CHARACTERS, type Knock, type MoveDef } from './characters';
import { ITEM_DEFS } from './data/items';
import {
  BODY_HEIGHT,
  FALL_VX,
  FALL_VY,
  GUARD_DAMAGE_RATIO,
  GUARD_STUN,
  HITSTOP_GUARD,
  HITSTOP_ITEM,
  HITSTOP_LIGHT,
  HITSTOP_SPECIAL,
  HITSTOP_STRONG,
  HIT_DEPTH,
  LAUNCH_JUGGLE,
  LAUNCH_KO,
  LAUNCH_SPECIAL,
  LAUNCH_STRONG,
  STAGE_WIDTH,
} from './constants';
import type { Action, Facing, Fighter, GameState, Team } from './types';

const BODY_HALF_WIDTH = 8;

export function setAction(f: Fighter, action: Action): void {
  f.action = action;
  f.actionTick = 0;
  f.hitIds = [];
}

export function isAirborne(f: Fighter): boolean {
  return f.y > 0 || f.vy > 0;
}

/** Fighters that can be hit right now. */
export function isHittable(f: Fighter): boolean {
  if (f.hp <= 0 || f.invuln > 0) return false;
  return f.action !== 'fall' && f.action !== 'down' && f.action !== 'getup' && f.action !== 'ko';
}

/** The swing of the weapon the fighter holds, if it holds one. */
export function heldWeapon(s: GameState, f: Fighter): MoveDef | null {
  if (f.holding === null) return null;
  const item = s.items.find((i) => i.id === f.holding);
  if (!item) return null;
  const def = ITEM_DEFS[item.kind];
  return def.use === 'weapon' ? def.swing : null;
}

/** The move whose hitbox the fighter's current action uses, if any. */
export function currentMove(s: GameState, f: Fighter): MoveDef | null {
  const c = CHARACTERS[f.charId];
  switch (f.action) {
    case 'attack':
      return c.combo[f.comboStep] ?? null;
    case 'airAttack':
      return c.airAttack;
    case 'dash':
      return c.dash;
    case 'rise': {
      const sp = f.special ? c.specials[f.special] : null;
      return sp && sp.kind === 'rush' ? sp.move : null;
    }
    case 'swing':
      return heldWeapon(s, f);
    default:
      return null;
  }
}

export function isActiveFrame(f: Fighter, m: MoveDef): boolean {
  return f.actionTick >= m.startup && f.actionTick < m.startup + m.active;
}

export function meleeOverlaps(a: Fighter, m: MoveDef, t: Fighter): boolean {
  if (Math.abs(t.z - a.z) > HIT_DEPTH) return false;
  const dx = (t.x - a.x) * a.facing;
  if (dx + BODY_HALF_WIDTH < m.reachMin || dx - BODY_HALF_WIDTH > m.reach) return false;
  const low = a.y + m.low;
  const high = a.y + m.high;
  return high >= t.y && low <= t.y + BODY_HEIGHT;
}

export function isGuardingAgainst(t: Fighter, attackFacing: Facing): boolean {
  return (t.action === 'guard' || t.action === 'guardStun') && t.facing === -attackFacing;
}

export interface HitSpec {
  readonly damage: number;
  readonly knock: Knock;
  readonly stun: number;
  readonly push: number;
  readonly strong: boolean;
  readonly facing: Facing;
  readonly item?: boolean;
  /** Hit from a special move (projectile or rising special). */
  readonly special?: boolean;
  /** Ignores guard. */
  readonly unblockable?: boolean;
}

/** Whether `attacker` (fighter id and team) may hurt `t`. Teammates only when friendly fire is on. */
export function canHit(s: GameState, attacker: { readonly id: number; readonly team: Team }, t: Fighter): boolean {
  if (t.id === attacker.id) return false;
  return s.friendlyFire || t.team !== attacker.team;
}

/** Knocks a fighter off its feet. `power` scales the launch arc. */
export function startFall(t: Fighter, facing: Facing, power = LAUNCH_STRONG): void {
  setAction(t, 'fall');
  t.vy = FALL_VY * power;
  t.vx = facing * FALL_VX * power;
  t.vz = 0;
  t.y = Math.max(t.y, 0.01);
  t.facing = (-facing) as Facing;
  t.running = false;
  t.comboStep = 0;
}

export function dropHeldItem(s: GameState, f: Fighter): void {
  if (f.holding === null) return;
  const item = s.items.find((i) => i.id === f.holding);
  f.holding = null;
  if (!item) return;
  item.state = 'ground';
  item.owner = null;
  item.team = null;
  item.x = f.x;
  item.z = f.z;
  item.y = Math.max(0, f.y + 20);
  item.vx = 0;
  item.vy = 0;
}

/** Hit-stop length in ticks for a connected (not guarded) hit. */
export function hitStopFor(hit: HitSpec, ko: boolean): number {
  if (hit.special || ko) return HITSTOP_SPECIAL;
  if (hit.item) return HITSTOP_ITEM;
  return hit.strong ? HITSTOP_STRONG : HITSTOP_LIGHT;
}

function launchPower(t: Fighter, hit: HitSpec): number {
  if (t.hp <= 0) return LAUNCH_KO;
  if (hit.special) return LAUNCH_SPECIAL;
  if (hit.knock === 'down' || hit.item) return LAUNCH_STRONG;
  return LAUNCH_JUGGLE;
}

function freeze(f: Fighter | undefined, ticks: number): void {
  if (f) f.freeze = Math.max(f.freeze, ticks);
}

/**
 * Applies one hit to a target and records the matching event.
 * `attacker` (melee only) shares the hit-stop with the target.
 */
export function applyHit(s: GameState, t: Fighter, base: HitSpec, attacker?: Fighter): void {
  const hit = s.damageScale ? { ...base, damage: Math.round(base.damage * s.damageScale) } : base;
  const ex = t.x - hit.facing * 4;
  const ey = t.y + 22;
  const weight = CHARACTERS[t.charId].weight;
  if (!hit.item && !hit.unblockable && isGuardingAgainst(t, hit.facing)) {
    t.hp = Math.max(0, t.hp - Math.max(1, Math.round(hit.damage * GUARD_DAMAGE_RATIO)));
    s.events.push({ type: 'guard', x: ex, z: t.z, y: ey, facing: hit.facing, target: t.id });
    freeze(t, HITSTOP_GUARD);
    freeze(attacker, HITSTOP_GUARD);
    if (t.hp <= 0) {
      dropHeldItem(s, t);
      startFall(t, hit.facing, LAUNCH_KO);
      return;
    }
    setAction(t, 'guardStun');
    t.stun = GUARD_STUN;
    t.vx = (hit.facing * hit.push * 0.8) / weight;
    return;
  }
  const dealt = Math.min(t.hp, hit.damage);
  t.hp = Math.max(0, t.hp - hit.damage);
  dropHeldItem(s, t);
  const stop = hitStopFor(hit, t.hp <= 0);
  freeze(t, stop);
  freeze(attacker, stop);
  if (hit.item) {
    s.events.push({ type: 'itemHit', x: ex, z: t.z, y: ey, target: t.id });
  } else {
    s.events.push({
      type: 'hit',
      x: ex,
      z: t.z,
      y: ey,
      strong: hit.strong,
      special: hit.special ?? false,
      damage: dealt,
      stop,
      facing: hit.facing,
      target: t.id,
    });
  }
  if (t.hp <= 0 || hit.knock === 'down' || hit.item || isAirborne(t)) {
    startFall(t, hit.facing, launchPower(t, hit) / weight);
    return;
  }
  setAction(t, 'hurt');
  t.stun = hit.stun;
  t.vx = (hit.facing * hit.push) / weight;
  t.vz = 0;
  t.facing = (-hit.facing) as Facing;
  t.running = false;
  t.comboStep = 0;
}

/** Melee hitboxes of every fighter against everyone it may hit. */
export function resolveMelee(s: GameState): void {
  for (const a of s.fighters) {
    if (a.hp <= 0) continue;
    const m = currentMove(s, a);
    if (!m || !isActiveFrame(a, m)) continue;
    for (const t of s.fighters) {
      if (!canHit(s, a, t)) continue;
      if (a.hitIds.includes(t.id) || !isHittable(t)) continue;
      if (!meleeOverlaps(a, m, t)) continue;
      a.hitIds.push(t.id);
      const special = a.action === 'rise';
      const hit = { damage: m.damage, knock: m.knock, stun: m.stun, push: m.push, strong: m.strong, facing: a.facing, special, unblockable: m.unblockable };
      applyHit(s, t, hit, a);
    }
  }
}

function projectileHits(px: number, pz: number, py: number, t: Fighter): boolean {
  return Math.abs(t.z - pz) <= HIT_DEPTH && Math.abs(t.x - px) <= 12 && py + 8 >= t.y && py - 8 <= t.y + BODY_HEIGHT;
}

export function updateProjectiles(s: GameState): void {
  const removed = new Set<number>();
  for (const p of s.projectiles) {
    p.x += p.vx;
    p.ttl -= 1;
    if (p.ttl <= 0 || p.x < 0 || p.x > STAGE_WIDTH) {
      removed.add(p.id);
      continue;
    }
    if (p.arm > 0) {
      p.arm -= 1;
      continue;
    }
    const owner = { id: p.owner, team: p.team };
    const target = s.fighters.find((t) => canHit(s, owner, t) && isHittable(t) && projectileHits(p.x, p.z, p.y, t));
    if (target) {
      const facing: Facing = p.vx > 0 || (p.vx === 0 && target.x >= p.x) ? 1 : -1;
      applyHit(s, target, { damage: p.damage, knock: 'down', stun: 0, push: 2, strong: true, facing, special: true });
      removed.add(p.id);
    }
  }
  // projectiles from fighters who can hurt each other cancel out when they meet
  for (const a of s.projectiles) {
    for (const b of s.projectiles) {
      if (a.id >= b.id || a.owner === b.owner || removed.has(a.id) || removed.has(b.id)) continue;
      if (a.team === b.team && !s.friendlyFire) continue;
      if (Math.abs(a.x - b.x) <= 10 && Math.abs(a.z - b.z) <= HIT_DEPTH) {
        removed.add(a.id);
        removed.add(b.id);
      }
    }
  }
  for (const p of s.projectiles) {
    if (removed.has(p.id)) s.events.push({ type: 'projectileEnd', id: p.id, x: p.x, z: p.z, y: p.y });
  }
  s.projectiles = s.projectiles.filter((p) => !removed.has(p.id));
}
