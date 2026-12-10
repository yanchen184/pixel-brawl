import { applyHit, isHittable } from './combat';
import {
  BODY_HEIGHT,
  DEPTH,
  HIT_DEPTH,
  ITEM_DAMAGE,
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
  const target = s.fighters.find(
    (t) =>
      t.team !== item.team &&
      isHittable(t) &&
      Math.abs(t.z - item.z) <= HIT_DEPTH &&
      Math.abs(t.x - item.x) <= 12 &&
      item.y >= t.y &&
      item.y <= t.y + BODY_HEIGHT,
  );
  if (target) {
    const facing: Facing = item.vx >= 0 ? 1 : -1;
    applyHit(s, target, { damage: ITEM_DAMAGE[item.kind], knock: 'down', stun: 0, push: 2, strong: true, facing, item: true });
    return true;
  }
  if (item.x <= STAGE_MARGIN || item.x >= STAGE_WIDTH - STAGE_MARGIN) {
    item.x = Math.min(STAGE_WIDTH - STAGE_MARGIN, Math.max(STAGE_MARGIN, item.x));
    item.vx = 0;
  }
  if (item.y <= 0) settle(item);
  return false;
}

export function updateItems(s: GameState): void {
  const removed = new Set<number>();
  for (const item of s.items) {
    if (item.state === 'flying') {
      if (updateFlying(s, item)) removed.add(item.id);
    } else if (item.state === 'ground' && item.y > 0) {
      item.y = Math.max(0, item.y + item.vy);
      item.vy -= ITEM_GRAVITY;
      if (item.y <= 0) settle(item);
    }
  }
  if (removed.size > 0) s.items = s.items.filter((i) => !removed.has(i.id));
}

/** Drops a random item from the sky on a random timer, up to MAX_ITEMS at once. */
export function spawnItems(s: GameState, rng: StepRng): void {
  s.itemTimer -= 1;
  if (s.itemTimer > 0) return;
  s.itemTimer = rng.int(ITEM_SPAWN_MIN, ITEM_SPAWN_MAX);
  if (s.items.length >= MAX_ITEMS) return;
  const id = s.nextId++;
  s.items.push({
    id,
    kind: rng.chance(0.5) ? 'rock' : 'crate',
    x: Math.round(rng.range(SPAWN_EDGE, STAGE_WIDTH - SPAWN_EDGE)),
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
