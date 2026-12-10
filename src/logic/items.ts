import { applyHit, canHit, isHittable } from './combat';
import { ITEM_DEFS, pickItemKind } from './data/items';
import { STAGES } from './data/stages';
import { ferryDelta, hasFloor, onFerry } from './stage';
import {
  BODY_HEIGHT,
  DEPTH,
  HIT_DEPTH,
  ITEM_GRAVITY,
  ITEM_SPAWN_MAX,
  ITEM_SPAWN_MIN,
  MAX_ITEMS,
  STAGE_MARGIN,
  STAGE_WIDTH,
} from './constants';
import type { StepRng } from './rng';
import type { Facing, GameState, Item } from './types';

const SPAWN_HEIGHT = 140;
const SPAWN_EDGE = 80;
/** Distance kept from the end of a floor span. */
const SPAWN_INSET = 30;

function settle(item: Item): void {
  item.state = 'ground';
  item.y = 0;
  item.vx = 0;
  item.vy = 0;
  item.owner = null;
  item.team = null;
}

/** Returns true when the flying item hit someone and should be removed. */
function updateFlying(s: GameState, item: Item): boolean {
  item.x += item.vx;
  item.y += item.vy;
  item.vy -= ITEM_GRAVITY;
  const owner = item.owner !== null && item.team !== null ? { id: item.owner, team: item.team } : null;
  const target = s.fighters.find(
    (t) =>
      (owner === null || canHit(s, owner, t)) &&
      isHittable(t) &&
      Math.abs(t.z - item.z) <= HIT_DEPTH &&
      Math.abs(t.x - item.x) <= 12 &&
      item.y >= t.y &&
      item.y <= t.y + BODY_HEIGHT,
  );
  if (target) {
    const facing: Facing = item.vx >= 0 ? 1 : -1;
    applyHit(s, target, { damage: throwDamage(item.kind), knock: 'down', stun: 0, push: 2, strong: true, facing, item: true });
    return true;
  }
  if (!STAGES[s.stage].walls) return item.x < 0 || item.x > STAGE_WIDTH || (item.y <= 0 && settleOrDrop(s, item));
  if (item.x <= STAGE_MARGIN || item.x >= STAGE_WIDTH - STAGE_MARGIN) {
    item.x = Math.min(STAGE_WIDTH - STAGE_MARGIN, Math.max(STAGE_MARGIN, item.x));
    item.vx = 0;
  }
  return item.y <= 0 && settleOrDrop(s, item);
}

function throwDamage(kind: Item['kind']): number {
  const def = ITEM_DEFS[kind];
  return def.use === 'heal' ? 0 : def.throwDamage;
}

/** Lands an item; returns true when there is no floor under it and it falls away. */
function settleOrDrop(s: GameState, item: Item): boolean {
  if (!hasFloor(s.stage, s.tick, item.x)) return true;
  settle(item);
  return false;
}

function onFixedFloor(s: GameState, x: number): boolean {
  return STAGES[s.stage].floor.some(([a, b]) => x >= a && x <= b);
}

export function updateItems(s: GameState): void {
  const removed = new Set<number>();
  for (const item of s.items) {
    if (item.state === 'flying') {
      if (updateFlying(s, item)) removed.add(item.id);
    } else if (item.state === 'ground' && item.y > 0) {
      item.y = Math.max(0, item.y + item.vy);
      item.vy -= ITEM_GRAVITY;
      if (item.y <= 0 && settleOrDrop(s, item)) removed.add(item.id);
    } else if (item.state === 'ground') {
      if (onFerry(s.stage, s.tick, item.x) && !onFixedFloor(s, item.x)) item.x += ferryDelta(s.stage, s.tick);
      if (!hasFloor(s.stage, s.tick, item.x)) removed.add(item.id);
    }
  }
  if (removed.size > 0) s.items = s.items.filter((i) => !removed.has(i.id));
}

/** Drops a random item onto solid floor on a random timer, up to MAX_ITEMS at once. */
export function spawnItems(s: GameState, rng: StepRng): void {
  s.itemTimer -= 1;
  if (s.itemTimer > 0) return;
  s.itemTimer = rng.int(ITEM_SPAWN_MIN, ITEM_SPAWN_MAX);
  if (s.items.length >= MAX_ITEMS) return;
  const id = s.nextId++;
  const kind = pickItemKind(rng.next());
  const def = ITEM_DEFS[kind];
  const spans = STAGES[s.stage].floor;
  const [a, b] = spans[rng.int(0, spans.length - 1)];
  const lo = Math.max(a + SPAWN_INSET, SPAWN_EDGE);
  const hi = Math.min(b - SPAWN_INSET, STAGE_WIDTH - SPAWN_EDGE);
  s.items.push({
    id,
    kind,
    uses: def.use === 'weapon' ? def.uses : 0,
    x: Math.round(rng.range(lo, hi)),
    z: Math.round(rng.range(6, DEPTH - 6)),
    y: SPAWN_HEIGHT,
    vx: 0,
    vy: 0,
    state: 'ground',
    owner: null,
    team: null,
  });
  s.events.push({ type: 'itemSpawn', id });
}
