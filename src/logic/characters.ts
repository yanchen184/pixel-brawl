import type { CharId, ProjectileKind } from './types';

export type Knock = 'stun' | 'down';

export interface MoveDef {
  /** Ticks before the hitbox turns on. */
  readonly startup: number;
  /** Ticks the hitbox stays on. */
  readonly active: number;
  /** Ticks after the hitbox turns off. */
  readonly recovery: number;
  readonly damage: number;
  /** Hitbox spans [reachMin, reach] in front of the fighter's center. */
  readonly reachMin: number;
  readonly reach: number;
  /** Hitbox height band above the attacker's feet. */
  readonly low: number;
  readonly high: number;
  readonly knock: Knock;
  readonly stun: number;
  readonly push: number;
  readonly strong: boolean;
}

export interface WaveDef {
  readonly cost: number;
  readonly startup: number;
  readonly recovery: number;
  readonly kind: ProjectileKind;
  readonly speed: number;
  readonly damage: number;
  readonly ttl: number;
  readonly height: number;
}

export interface RiseDef {
  readonly cost: number;
  readonly move: MoveDef;
  readonly vy: number;
  readonly vx: number;
}

export interface CharacterDef {
  readonly id: CharId;
  readonly name: string;
  readonly title: string;
  readonly maxHp: number;
  readonly walkX: number;
  readonly walkZ: number;
  readonly runX: number;
  readonly combo: readonly [MoveDef, MoveDef, MoveDef];
  readonly airAttack: MoveDef;
  readonly dash: MoveDef & { readonly speed: number };
  readonly wave: WaveDef & { readonly label: string };
  readonly rise: RiseDef & { readonly label: string };
}

const jab = (o: Partial<MoveDef>): MoveDef => ({
  startup: 4,
  active: 3,
  recovery: 9,
  damage: 10,
  reachMin: 2,
  reach: 24,
  low: 14,
  high: 32,
  knock: 'stun',
  stun: 16,
  push: 1.2,
  strong: false,
  ...o,
});

export const CHARACTERS: Readonly<Record<CharId, CharacterDef>> = {
  bram: {
    id: 'bram',
    name: '岩拳 布拉姆',
    title: '碼頭搬運工，拳頭重、腳步慢',
    maxHp: 320,
    walkX: 1.1,
    walkZ: 0.75,
    runX: 2.5,
    combo: [
      jab({ damage: 12, stun: 22 }),
      jab({ damage: 13, startup: 5, stun: 22 }),
      jab({ damage: 22, startup: 7, active: 4, recovery: 16, reach: 27, knock: 'down', strong: true, push: 2 }),
    ],
    airAttack: jab({ damage: 18, startup: 3, active: 10, recovery: 4, low: 0, high: 30, reach: 24, stun: 20 }),
    dash: { ...jab({ damage: 24, startup: 3, active: 16, recovery: 14, reach: 20, knock: 'down', strong: true }), speed: 3.2 },
    wave: {
      label: '震地波',
      cost: 25,
      startup: 14,
      recovery: 18,
      kind: 'shock',
      speed: 3.4,
      damage: 34,
      ttl: 110,
      height: 8,
    },
    rise: {
      label: '破岩上勾',
      cost: 35,
      vy: 5.2,
      vx: 1.2,
      move: jab({ damage: 38, startup: 3, active: 18, recovery: 10, reach: 22, low: 10, high: 48, knock: 'down', strong: true }),
    },
  },
  suzu: {
    id: 'suzu',
    name: '風鈴 小鈴',
    title: '屋頂跑酷少女，出手快、身形輕',
    maxHp: 270,
    walkX: 1.45,
    walkZ: 0.95,
    runX: 3,
    combo: [
      jab({ damage: 9, startup: 3, recovery: 7, stun: 18 }),
      jab({ damage: 10, startup: 3, recovery: 7, stun: 18 }),
      jab({ damage: 18, startup: 5, active: 4, recovery: 13, reach: 29, low: 8, high: 30, knock: 'down', strong: true, push: 2.2 }),
    ],
    airAttack: jab({ damage: 15, startup: 2, active: 10, recovery: 3, low: 0, high: 30, reach: 26, stun: 18 }),
    dash: { ...jab({ damage: 20, startup: 2, active: 14, recovery: 12, reach: 22, knock: 'down', strong: true }), speed: 3.8 },
    wave: {
      label: '星輪斬',
      cost: 25,
      startup: 10,
      recovery: 14,
      kind: 'disc',
      speed: 4.8,
      damage: 26,
      ttl: 90,
      height: 22,
    },
    rise: {
      label: '旋風踢',
      cost: 35,
      vy: 5.6,
      vx: 1.6,
      move: jab({ damage: 32, startup: 2, active: 20, recovery: 8, reach: 24, low: 6, high: 46, knock: 'down', strong: true }),
    },
  },
};

export const CHAR_IDS: readonly CharId[] = ['bram', 'suzu'];

export function moveTotal(m: MoveDef): number {
  return m.startup + m.active + m.recovery;
}
