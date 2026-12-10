import type { MoveDef } from '../characters';
import type { ItemKind } from '../types';

/** Item data: what each pickup does and its numbers. */

interface ItemBase {
  readonly label: string;
  /** Relative chance in the spawn table. */
  readonly spawnWeight: number;
}

/** Carried overhead and thrown with attack. */
export interface ThrowItemDef extends ItemBase {
  readonly use: 'throw';
  readonly throwDamage: number;
}

/** Held in hand: attack swings it, down + attack throws it. Breaks after `uses` swings. */
export interface WeaponItemDef extends ItemBase {
  readonly use: 'weapon';
  readonly throwDamage: number;
  readonly uses: number;
  readonly swing: MoveDef;
}

/** Used up on pickup. */
export interface HealItemDef extends ItemBase {
  readonly use: 'heal';
  readonly heal: number;
}

export type ItemDef = ThrowItemDef | WeaponItemDef | HealItemDef;

const swing = (o: Partial<MoveDef>): MoveDef => ({
  startup: 6,
  active: 4,
  recovery: 12,
  damage: 16,
  reachMin: 4,
  reach: 36,
  low: 8,
  high: 36,
  knock: 'stun',
  stun: 20,
  push: 1.6,
  strong: false,
  ...o,
});

export const ITEM_DEFS: Readonly<Record<ItemKind, ItemDef>> = {
  rock: { use: 'throw', label: '石塊', spawnWeight: 3, throwDamage: 22 },
  crate: { use: 'throw', label: '木箱', spawnWeight: 2, throwDamage: 36 },
  stick: { use: 'weapon', label: '木棍', spawnWeight: 2, throwDamage: 18, uses: 8, swing: swing({ damage: 17, reach: 38, startup: 7 }) },
  knife: { use: 'weapon', label: '短刀', spawnWeight: 2, throwDamage: 26, uses: 6, swing: swing({ damage: 21, reach: 28, startup: 4, recovery: 10 }) },
  bun: { use: 'heal', label: '肉包', spawnWeight: 2, heal: 80 },
};

export const ITEM_KINDS: readonly ItemKind[] = ['rock', 'crate', 'stick', 'knife', 'bun'];

/** Picks a kind from the spawn table with `roll` in [0, 1). */
export function pickItemKind(roll: number): ItemKind {
  const total = ITEM_KINDS.reduce((sum, k) => sum + ITEM_DEFS[k].spawnWeight, 0);
  let left = roll * total;
  for (const k of ITEM_KINDS) {
    left -= ITEM_DEFS[k].spawnWeight;
    if (left < 0) return k;
  }
  return ITEM_KINDS[ITEM_KINDS.length - 1];
}
