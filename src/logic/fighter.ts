import { CHARACTERS, moveTotal, type HealSpecial, type ProjectileSpecial } from './characters';
import { heldWeapon, isAirborne, setAction } from './combat';
import { ITEM_DEFS } from './data/items';
import { RINGOUT_Y, STAGES } from './data/stages';
import { ferryDelta, hasFloor, onFerry, ringOut } from './stage';
import {
  DEPTH,
  DOWN_TICKS,
  FRICTION,
  GETUP_INVULN,
  GETUP_TICKS,
  GRAVITY,
  JUMP_VELOCITY,
  MAX_MP,
  MP_REGEN,
  PICKUP_RANGE_X,
  PICKUP_RANGE_Z,
  PICKUP_TICKS,
  RUN_TAP_WINDOW,
  STAGE_MARGIN,
  STAGE_WIDTH,
  THROW_RELEASE,
  THROW_SPEED,
  THROW_TICKS,
} from './constants';
import { detectSpecial, horizontal, pressedKeys, recordPresses, vertical } from './input';
import type { Action, Facing, Fighter, GameState, InputKey, InputState } from './types';

const FREE: ReadonlySet<Action> = new Set<Action>(['idle', 'walk', 'run', 'guard']);

/** Switches between idle/walk/run without restarting the animation clock when the action is unchanged. */
function setFree(f: Fighter, action: Action): void {
  if (f.action !== action) setAction(f, action);
}

function trackRun(f: Fighter, keys: readonly InputKey[], tick: number): void {
  for (const key of keys) {
    if (key !== 'left' && key !== 'right') continue;
    const dir: Facing = key === 'left' ? -1 : 1;
    if (f.lastTap && f.lastTap.dir === dir && tick - f.lastTap.tick <= RUN_TAP_WINDOW) f.running = true;
    f.lastTap = { dir, tick };
  }
}

function nearbyGroundItem(s: GameState, f: Fighter): number | null {
  const item = s.items.find(
    (i) =>
      i.state === 'ground' &&
      i.y <= 1 &&
      Math.abs(i.x - f.x) <= PICKUP_RANGE_X &&
      Math.abs(i.z - f.z) <= PICKUP_RANGE_Z,
  );
  return item ? item.id : null;
}

/** Tries a special move. Returns false when the input is not a special or MP is too low. */
function trySpecial(s: GameState, f: Fighter): boolean {
  const match = detectSpecial(f.presses, s.tick, f.facing);
  if (!match) return false;
  const sp = CHARACTERS[f.charId].specials[match.special];
  if (f.mp < sp.cost) return false;
  f.mp -= sp.cost;
  f.facing = match.facing;
  f.running = false;
  f.presses = [];
  f.special = match.special;
  s.events.push({ type: 'cast', x: f.x, z: f.z, y: f.y + 20, special: match.special, fighter: f.id });
  f.vz = 0;
  if (sp.kind !== 'rush') {
    setAction(f, 'cast');
    f.vx = 0;
    return true;
  }
  setAction(f, 'rise');
  f.vy = sp.vy;
  f.vx = f.facing * sp.vx;
  if (sp.vy > 0) f.y = Math.max(f.y, 0.01);
  return true;
}

function pickUp(s: GameState, f: Fighter, itemId: number): void {
  const item = s.items.find((i) => i.id === itemId);
  if (!item) return;
  setAction(f, 'pickup');
  f.vx = 0;
  s.events.push({ type: 'pickup', x: item.x, z: item.z, y: 6, target: f.id });
  const def = ITEM_DEFS[item.kind];
  if (def.use === 'heal') {
    const amount = Math.min(CHARACTERS[f.charId].maxHp - f.hp, def.heal);
    f.hp += amount;
    s.items = s.items.filter((i) => i.id !== item.id);
    s.events.push({ type: 'heal', x: f.x, z: f.z, y: f.y + 40, amount, target: f.id });
    return;
  }
  item.state = 'held';
  item.owner = f.id;
  item.team = f.team;
  f.holding = item.id;
}

function startAttack(s: GameState, f: Fighter, input: InputState): void {
  if (trySpecial(s, f)) return;
  const h = horizontal(input);
  if (h !== 0) f.facing = h;
  f.vz = 0;
  if (f.holding !== null) {
    f.vx = 0;
    if (heldWeapon(s, f) && !input.down) {
      startSwing(s, f);
      return;
    }
    setAction(f, 'throw');
    return;
  }
  const itemId = nearbyGroundItem(s, f);
  if (itemId !== null) {
    pickUp(s, f, itemId);
    return;
  }
  if (f.running) {
    setAction(f, 'dash');
    f.vx = f.facing * CHARACTERS[f.charId].dash.speed;
    f.running = false;
    return;
  }
  setAction(f, 'attack');
  f.comboStep = 0;
  f.comboQueued = false;
  f.vx = 0;
}

function startJump(f: Fighter, input: InputState): void {
  const c = CHARACTERS[f.charId];
  const h = horizontal(input);
  setAction(f, 'jump');
  f.vy = JUMP_VELOCITY;
  f.y = 0.01;
  f.vx = f.running ? f.facing * c.runX * 0.9 : h * c.walkX;
  f.vz = vertical(input) * c.walkZ * 0.6;
  f.running = false;
}

function moveFree(f: Fighter, input: InputState): void {
  const c = CHARACTERS[f.charId];
  const h = horizontal(input);
  const v = vertical(input);
  if (input.defend) {
    if (h !== 0) f.facing = h;
    f.vx = 0;
    f.vz = 0;
    f.running = false;
    setFree(f, 'guard');
    return;
  }
  if (f.running && h !== f.facing) f.running = false;
  if (h !== 0) f.facing = h;
  if (f.running) {
    f.vx = f.facing * c.runX;
    f.vz = v * c.walkZ * 0.6;
    setFree(f, 'run');
    return;
  }
  f.vx = h * c.walkX;
  f.vz = v * c.walkZ;
  setFree(f, h !== 0 || v !== 0 ? 'walk' : 'idle');
}

function updateFree(s: GameState, f: Fighter, input: InputState, keys: readonly InputKey[]): void {
  trackRun(f, keys, s.tick);
  if (keys.includes('attack')) {
    startAttack(s, f, input);
    return;
  }
  if (keys.includes('jump')) {
    startJump(f, input);
    return;
  }
  moveFree(f, input);
}

function updateAttack(f: Fighter, keys: readonly InputKey[]): void {
  const move = CHARACTERS[f.charId].combo[f.comboStep];
  if (keys.includes('attack') && f.actionTick >= 2) f.comboQueued = true;
  if (f.actionTick < moveTotal(move)) return;
  if (f.comboQueued && f.comboStep < 2) {
    const step = f.comboStep + 1;
    setAction(f, 'attack');
    f.comboStep = step;
    f.comboQueued = false;
    return;
  }
  f.comboStep = 0;
  f.comboQueued = false;
  setAction(f, 'idle');
}

function startSwing(s: GameState, f: Fighter): void {
  const item = s.items.find((i) => i.id === f.holding);
  if (!item) return;
  item.uses -= 1;
  setAction(f, 'swing');
  s.events.push({ type: 'swing', x: f.x, z: f.z, y: f.y + 24, fighter: f.id });
}

/** Ends a swing; a weapon with no uses left breaks. */
function endSwing(s: GameState, f: Fighter): void {
  setAction(f, 'idle');
  const item = s.items.find((i) => i.id === f.holding);
  if (!item || item.uses > 0) return;
  f.holding = null;
  s.items = s.items.filter((i) => i.id !== item.id);
  s.events.push({ type: 'weaponBreak', x: item.x, z: item.z, y: item.y, target: f.id });
}

function releaseThrow(s: GameState, f: Fighter): void {
  const item = s.items.find((i) => i.id === f.holding);
  f.holding = null;
  if (!item) return;
  item.state = 'flying';
  item.owner = f.id;
  item.team = f.team;
  item.x = f.x + f.facing * 10;
  item.z = f.z;
  item.y = f.y + 24;
  item.vx = f.facing * THROW_SPEED;
  item.vy = 1;
}

function fireProjectile(s: GameState, f: Fighter, sp: ProjectileSpecial): void {
  const p = sp.projectile;
  const id = s.nextId++;
  s.projectiles.push({
    id,
    kind: p.kind,
    owner: f.id,
    team: f.team,
    x: f.x + f.facing * p.ahead,
    z: f.z,
    y: p.height,
    vx: f.facing * p.speed,
    ttl: p.ttl,
    damage: p.damage,
    arm: p.arm,
  });
  s.events.push({ type: 'projectile', id, kind: p.kind });
}

/** Heals the caster and teammates within the radius. */
function castHeal(s: GameState, f: Fighter, sp: HealSpecial): void {
  for (const g of s.fighters) {
    if (g.hp <= 0 || g.team !== f.team) continue;
    if (Math.abs(g.x - f.x) > sp.radius || Math.abs(g.z - f.z) > sp.radius) continue;
    const amount = Math.min(CHARACTERS[g.charId].maxHp - g.hp, sp.amount);
    g.hp += amount;
    s.events.push({ type: 'heal', x: g.x, z: g.z, y: g.y + 40, amount, target: g.id });
  }
}

function endSpecial(f: Fighter): void {
  f.special = null;
  setAction(f, 'idle');
}

function updateCast(s: GameState, f: Fighter): void {
  const sp = f.special ? CHARACTERS[f.charId].specials[f.special] : null;
  if (!sp || sp.kind === 'rush') {
    endSpecial(f);
    return;
  }
  if (f.actionTick === sp.startup) {
    if (sp.kind === 'projectile') fireProjectile(s, f, sp);
    else castHeal(s, f, sp);
  }
  if (f.actionTick >= sp.startup + sp.recovery) endSpecial(f);
}

/** Ground rushes (no leap) end after their move; leaping ones end on landing. */
function updateRise(f: Fighter): void {
  const sp = f.special ? CHARACTERS[f.charId].specials[f.special] : null;
  if (!sp || sp.kind !== 'rush') {
    endSpecial(f);
    return;
  }
  if (sp.vy === 0 && f.actionTick >= moveTotal(sp.move)) {
    f.vx = 0;
    endSpecial(f);
  }
}

/** Advances timed (non-free) actions. */
function updateTimed(s: GameState, f: Fighter, input: InputState, keys: readonly InputKey[]): void {
  switch (f.action) {
    case 'attack':
      updateAttack(f, keys);
      return;
    case 'jump':
      if (keys.includes('attack')) setAction(f, 'airAttack');
      return;
    case 'airAttack': {
      const m = CHARACTERS[f.charId].airAttack;
      if (f.actionTick >= moveTotal(m)) setAction(f, 'jump');
      return;
    }
    case 'dash':
      if (f.actionTick >= moveTotal(CHARACTERS[f.charId].dash)) setAction(f, 'idle');
      return;
    case 'cast':
      updateCast(s, f);
      return;
    case 'rise':
      if (!isAirborne(f)) updateRise(f);
      return;
    case 'swing': {
      const m = heldWeapon(s, f);
      if (!m || f.actionTick >= moveTotal(m)) endSwing(s, f);
      return;
    }
    case 'guardStun':
    case 'hurt':
      f.stun -= 1;
      if (f.stun <= 0) setAction(f, input.defend && f.action === 'guardStun' ? 'guard' : 'idle');
      return;
    case 'down':
      if (f.actionTick >= DOWN_TICKS) setAction(f, 'getup');
      return;
    case 'getup':
      if (f.actionTick >= GETUP_TICKS) {
        setAction(f, 'idle');
        f.invuln = GETUP_INVULN;
      }
      return;
    case 'pickup':
      if (f.actionTick >= PICKUP_TICKS) setAction(f, 'idle');
      return;
    case 'throw':
      if (f.actionTick === THROW_RELEASE) releaseThrow(s, f);
      if (f.actionTick >= THROW_TICKS) setAction(f, 'idle');
      return;
    default:
      return;
  }
}

function land(s: GameState, f: Fighter): void {
  f.y = 0;
  f.vy = 0;
  switch (f.action) {
    case 'fall':
      f.vx *= 0.3;
      s.events.push({ type: 'land', x: f.x, z: f.z, target: f.id });
      if (f.hp <= 0) {
        setAction(f, 'ko');
        s.events.push({ type: 'ko', x: f.x, z: f.z, target: f.id });
      } else {
        setAction(f, 'down');
      }
      return;
    case 'jump':
    case 'airAttack':
      setAction(f, 'idle');
      f.vx = 0;
      f.vz = 0;
      return;
    case 'rise':
      f.vx = 0;
      endSpecial(f);
      return;
    default:
      return;
  }
}

function clampX(s: GameState, x: number): number {
  const lo = STAGES[s.stage].walls ? STAGE_MARGIN : 0;
  return Math.min(STAGE_WIDTH - lo, Math.max(lo, x));
}

/** Below the floor with no ground: keep dropping until ring-out. */
function fallThrough(s: GameState, f: Fighter): void {
  f.y += f.vy;
  f.vy -= GRAVITY;
  if (f.y < RINGOUT_Y) ringOut(s, f);
}

function applyPhysics(s: GameState, f: Fighter): void {
  if (f.action === 'ko' && f.y < 0) return;
  const grounded = f.y === 0 && f.vy <= 0;
  if (grounded && onFerry(s.stage, s.tick, f.x) && !STAGES[s.stage].floor.some(([a, b]) => f.x >= a && f.x <= b)) {
    f.x += ferryDelta(s.stage, s.tick);
  }
  f.x = clampX(s, f.x + f.vx);
  f.z = Math.min(DEPTH, Math.max(0, f.z + f.vz));
  if (f.y < 0) {
    fallThrough(s, f);
    return;
  }
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy;
    f.vy -= GRAVITY;
    if (f.y > 0) return;
    if (hasFloor(s.stage, s.tick, f.x)) land(s, f);
    return;
  }
  if (!hasFloor(s.stage, s.tick, f.x)) {
    if (f.action !== 'fall') {
      setAction(f, 'fall');
      f.special = null;
      f.running = false;
    }
    f.vy = -GRAVITY;
    fallThrough(s, f);
    return;
  }
  if (!FREE.has(f.action) && f.action !== 'dash' && f.action !== 'rise') {
    f.vx *= FRICTION;
    f.vz *= FRICTION;
  }
}

function syncHeldItem(s: GameState, f: Fighter): void {
  if (f.holding === null) return;
  const item = s.items.find((i) => i.id === f.holding);
  if (!item) return;
  item.x = f.x + f.facing * 6;
  item.z = f.z;
  item.y = f.y + 30;
}

/** One tick of one fighter: input, action state machine, physics. */
export function updateFighter(s: GameState, f: Fighter, input: InputState): void {
  const keys = pressedKeys(f.prev, input);
  f.prev = input;
  if (keys.length > 0) f.presses = recordPresses(f.presses, keys, s.tick);
  if (f.freeze > 0) {
    f.freeze -= 1;
    if (f.action === 'attack' && keys.includes('attack')) f.comboQueued = true;
    return;
  }
  f.actionTick += 1;
  if (f.invuln > 0) f.invuln -= 1;
  if (f.hp > 0) f.mp = Math.min(MAX_MP, f.mp + MP_REGEN);

  if (f.hp > 0) {
    if (FREE.has(f.action)) updateFree(s, f, input, keys);
    else updateTimed(s, f, input, keys);
  }
  applyPhysics(s, f);
  syncHeldItem(s, f);
}
