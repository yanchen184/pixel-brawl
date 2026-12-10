import { CHARACTER_DATA, CHARACTER_ORDER } from './data/characters';
import type { CharId, ProjectileKind, SpecialId } from './types';

export type Knock = 'stun' | 'down';

export interface MoveDef {
  /** Ticks before the hitbox turns on. */
  readonly startup: number;
  /** Ticks the hitbox stays on. */
  readonly active: number;
  /** Ticks after the hitbox turns off. */
  readonly recovery: number;
  readonly damage: number;
  /** Hitbox spans [reachMin, reach] in front of the fighter's center; a negative reachMin also covers the back. */
  readonly reachMin: number;
  readonly reach: number;
  /** Hitbox height band above the attacker's feet. */
  readonly low: number;
  readonly high: number;
  readonly knock: Knock;
  readonly stun: number;
  readonly push: number;
  readonly strong: boolean;
  /** Ignores guard (grabs). */
  readonly unblockable?: boolean;
}

export interface ProjectileDef {
  readonly kind: ProjectileKind;
  readonly speed: number;
  readonly damage: number;
  readonly ttl: number;
  readonly height: number;
  /** Spawn distance in front of the caster. */
  readonly ahead: number;
  /** Ticks before it can hit. */
  readonly arm: number;
}

/** When the AI considers a special: horizontal distance band to the target. */
export interface AiHint {
  readonly minX: number;
  readonly maxX: number;
}

interface SpecialBase {
  readonly label: string;
  readonly desc: string;
  readonly cost: number;
  readonly ai: AiHint;
}

/** Fires a projectile `startup` ticks into the `cast` action. */
export interface ProjectileSpecial extends SpecialBase {
  readonly kind: 'projectile';
  readonly startup: number;
  readonly recovery: number;
  readonly projectile: ProjectileDef;
}

/** Moves with a hitbox in the `rise` action. `vy > 0` leaps and ends on landing; `vy = 0` stays on the ground for the move's length. */
export interface RushSpecial extends SpecialBase {
  readonly kind: 'rush';
  readonly vx: number;
  readonly vy: number;
  readonly move: MoveDef;
}

/** Heals the caster and teammates within `radius` on tick `startup` of the `cast` action. */
export interface HealSpecial extends SpecialBase {
  readonly kind: 'heal';
  readonly startup: number;
  readonly recovery: number;
  readonly amount: number;
  readonly radius: number;
}

export type SpecialDef = ProjectileSpecial | RushSpecial | HealSpecial;

export interface CharacterDef {
  readonly id: CharId;
  readonly name: string;
  /** Fighting style shown on the select screen. */
  readonly style: string;
  readonly title: string;
  readonly maxHp: number;
  /** Divides knockback and launch speed taken. */
  readonly weight: number;
  readonly walkX: number;
  readonly walkZ: number;
  readonly runX: number;
  readonly combo: readonly [MoveDef, MoveDef, MoveDef];
  readonly airAttack: MoveDef;
  readonly dash: MoveDef & { readonly speed: number };
  readonly specials: Readonly<Record<SpecialId, SpecialDef>>;
}

export const CHARACTERS: Readonly<Record<CharId, CharacterDef>> = CHARACTER_DATA;
export const CHAR_IDS: readonly CharId[] = CHARACTER_ORDER;
export const SPECIAL_IDS: readonly SpecialId[] = ['forward', 'up', 'down'];

export function moveTotal(m: MoveDef): number {
  return m.startup + m.active + m.recovery;
}

/** Ticks a special's action lasts on the ground. */
export function specialLength(sp: SpecialDef): number {
  return sp.kind === 'rush' ? moveTotal(sp.move) : sp.startup + sp.recovery;
}
