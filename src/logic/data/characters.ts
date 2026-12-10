import type { CharacterDef, MoveDef, ProjectileDef, SpecialDef } from '../characters';
import type { CharId } from '../types';

/** Character data: all tuning numbers for the six fighters live here. */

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

const shot = (o: Partial<ProjectileDef> & Pick<ProjectileDef, 'kind'>): ProjectileDef => ({
  speed: 3.5,
  damage: 24,
  ttl: 100,
  height: 16,
  ahead: 16,
  arm: 0,
  ...o,
});

const launcher = (o: Partial<MoveDef>): MoveDef =>
  jab({ startup: 3, active: 18, recovery: 10, reach: 22, low: 10, high: 48, knock: 'down', strong: true, ...o });

const NEAR = { minX: 0, maxX: 34 } as const;
const MID = { minX: 60, maxX: 220 } as const;
const FAR = { minX: 90, maxX: 400 } as const;

export const CHARACTER_ORDER: readonly CharId[] = ['bram', 'suzu', 'eko', 'gunda', 'tink', 'pell'];

const bram: CharacterDef = {
  id: 'bram',
  name: '岩拳 布拉姆',
  style: '力量型',
  title: '碼頭搬運工，拳頭重、腳步慢',
  maxHp: 450,
  weight: 1.25,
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
  specials: {
    forward: {
      kind: 'projectile',
      label: '震地波',
      desc: '捶地送出一道沿地面前進的震波',
      cost: 25,
      ai: FAR,
      startup: 14,
      recovery: 18,
      projectile: shot({ kind: 'shock', speed: 3.4, damage: 34, ttl: 110, height: 8 }),
    },
    up: { kind: 'rush', label: '破岩上勾', desc: '跳起上勾拳，把人打上天', cost: 35, ai: NEAR, vx: 1.2, vy: 5.2, move: launcher({ damage: 38 }) },
    down: {
      kind: 'rush',
      label: '落錘',
      desc: '雙拳高舉往前砸，出手慢但很痛',
      cost: 30,
      ai: { minX: 0, maxX: 38 },
      vx: 0.4,
      vy: 0,
      move: jab({ damage: 44, startup: 14, active: 6, recovery: 18, reach: 36, low: 0, high: 40, knock: 'down', strong: true, push: 2.4 }),
    },
  },
};

const suzu: CharacterDef = {
  id: 'suzu',
  name: '風鈴 小鈴',
  style: '速度型',
  title: '屋頂跑酷少女，出手快、身形輕',
  maxHp: 430,
  weight: 0.85,
  walkX: 1.45,
  walkZ: 0.95,
  runX: 3,
  combo: [
    jab({ damage: 11, startup: 3, recovery: 7, stun: 18 }),
    jab({ damage: 10, startup: 3, recovery: 7, stun: 18 }),
    jab({ damage: 18, startup: 5, active: 4, recovery: 13, reach: 29, low: 8, high: 30, knock: 'down', strong: true, push: 2.2 }),
  ],
  airAttack: jab({ damage: 15, startup: 2, active: 10, recovery: 3, low: 0, high: 30, reach: 26, stun: 18 }),
  dash: { ...jab({ damage: 20, startup: 2, active: 14, recovery: 12, reach: 22, knock: 'down', strong: true }), speed: 3.8 },
  specials: {
    forward: {
      kind: 'projectile',
      label: '星輪斬',
      desc: '甩出高速飛行的星形刃',
      cost: 25,
      ai: FAR,
      startup: 10,
      recovery: 14,
      projectile: shot({ kind: 'disc', speed: 4.8, damage: 26, ttl: 90, height: 22 }),
    },
    up: { kind: 'rush', label: '旋風踢', desc: '旋身上踢，出招快', cost: 35, ai: NEAR, vx: 1.6, vy: 5.6, move: launcher({ damage: 32, startup: 2, active: 20, recovery: 8, reach: 24, low: 6, high: 46 }) },
    down: {
      kind: 'rush',
      label: '滑步踢',
      desc: '貼地滑行踢腳，穿過對手腳下',
      cost: 20,
      ai: { minX: 20, maxX: 90 },
      vx: 4.6,
      vy: 0,
      move: jab({ damage: 24, startup: 2, active: 14, recovery: 12, reach: 22, low: 0, high: 16, knock: 'down', strong: true }),
    },
  },
};

const eko: CharacterDef = {
  id: 'eko',
  name: '回音 艾可',
  style: '遠攻型',
  title: '燈塔守夜的弓手，遠距離壓制、近身吃虧',
  maxHp: 435,
  weight: 0.9,
  walkX: 1.3,
  walkZ: 0.9,
  runX: 2.8,
  combo: [
    jab({ damage: 10, startup: 4, recovery: 8, stun: 16 }),
    jab({ damage: 11, startup: 4, recovery: 8, stun: 16 }),
    jab({ damage: 19, startup: 6, active: 4, recovery: 14, reach: 28, knock: 'down', strong: true, push: 2.2 }),
  ],
  airAttack: jab({ damage: 14, startup: 3, active: 9, recovery: 4, low: 0, high: 30, reach: 24, stun: 18 }),
  dash: { ...jab({ damage: 18, startup: 3, active: 14, recovery: 14, reach: 20, knock: 'down', strong: true }), speed: 3.4 },
  specials: {
    forward: {
      kind: 'projectile',
      label: '連珠箭',
      desc: '快速射出一支箭，耗氣少',
      cost: 14,
      ai: MID,
      startup: 6,
      recovery: 10,
      projectile: shot({ kind: 'arrow', speed: 6.5, damage: 22, ttl: 80, height: 24 }),
    },
    up: {
      kind: 'rush',
      label: '後躍踢',
      desc: '踢開貼身的對手並往後翻躍拉開距離',
      cost: 25,
      ai: NEAR,
      vx: -2.4,
      vy: 4.6,
      move: launcher({ damage: 20, startup: 1, active: 8, recovery: 6, reach: 26, low: 4, high: 34 }),
    },
    down: {
      kind: 'projectile',
      label: '落雷球',
      desc: '放出緩慢但沉重的雷球',
      cost: 35,
      ai: FAR,
      startup: 16,
      recovery: 18,
      projectile: shot({ kind: 'orb', speed: 2.2, damage: 46, ttl: 160, height: 14 }),
    },
  },
};

const gunda: CharacterDef = {
  id: 'gunda',
  name: '鐵臂 頓達',
  style: '投技型',
  title: '鍋爐房的大個子，抓住就摔、防不住',
  maxHp: 465,
  weight: 1.35,
  walkX: 1.0,
  walkZ: 0.7,
  runX: 2.4,
  combo: [
    jab({ damage: 12, startup: 5, stun: 22 }),
    jab({ damage: 14, startup: 5, stun: 22 }),
    jab({ damage: 20, startup: 8, active: 4, recovery: 16, reach: 26, knock: 'down', strong: true, push: 2 }),
  ],
  airAttack: jab({ damage: 18, startup: 4, active: 10, recovery: 5, low: 0, high: 30, reach: 22, stun: 20 }),
  dash: { ...jab({ damage: 22, startup: 4, active: 16, recovery: 16, reach: 20, knock: 'down', strong: true }), speed: 3 },
  specials: {
    forward: {
      kind: 'rush',
      label: '擒抱摔',
      desc: '衝上前抓住對手摔出去，擋不住',
      cost: 30,
      ai: { minX: 0, maxX: 60 },
      vx: 2.8,
      vy: 0,
      move: jab({ damage: 42, startup: 4, active: 12, recovery: 20, reach: 20, low: 0, high: 36, knock: 'down', strong: true, push: 2.4, unblockable: true }),
    },
    up: {
      kind: 'rush',
      label: '升天摔',
      desc: '抓起對手一起跳起再砸下，擋不住',
      cost: 40,
      ai: NEAR,
      vx: 0.6,
      vy: 5,
      move: launcher({ damage: 46, startup: 4, active: 12, recovery: 10, reach: 20, high: 50, unblockable: true }),
    },
    down: {
      kind: 'rush',
      label: '震地踏',
      desc: '重踏地面，前後的人都會倒',
      cost: 25,
      ai: { minX: 0, maxX: 30 },
      vx: 0,
      vy: 0,
      move: jab({ damage: 30, startup: 10, active: 6, recovery: 16, reachMin: -32, reach: 32, low: 0, high: 16, knock: 'down', strong: true }),
    },
  },
};

const tink: CharacterDef = {
  id: 'tink',
  name: '齒輪 叮可',
  style: '陷阱召喚型',
  title: '發條工坊學徒，放機關讓對手自己踩',
  maxHp: 420,
  weight: 0.95,
  walkX: 1.3,
  walkZ: 0.9,
  runX: 2.8,
  combo: [
    jab({ damage: 9, startup: 4, recovery: 8, stun: 18 }),
    jab({ damage: 10, startup: 4, recovery: 8, stun: 18 }),
    jab({ damage: 18, startup: 6, active: 4, recovery: 14, reach: 27, knock: 'down', strong: true, push: 2 }),
  ],
  airAttack: jab({ damage: 15, startup: 3, active: 10, recovery: 4, low: 0, high: 30, reach: 24, stun: 18 }),
  dash: { ...jab({ damage: 20, startup: 3, active: 14, recovery: 14, reach: 20, knock: 'down', strong: true }), speed: 3.4 },
  specials: {
    forward: {
      kind: 'projectile',
      label: '發條鼠',
      desc: '放出貼地慢慢跑的發條老鼠，撞到就炸',
      cost: 20,
      ai: MID,
      startup: 10,
      recovery: 12,
      projectile: shot({ kind: 'mouse', speed: 1.8, damage: 28, ttl: 240, height: 4 }),
    },
    up: { kind: 'rush', label: '彈簧跳', desc: '鞋底彈簧把自己彈上天，順勢頂人', cost: 30, ai: NEAR, vx: 1.4, vy: 6, move: launcher({ damage: 28 }) },
    down: {
      kind: 'projectile',
      label: '齒輪地雷',
      desc: '在腳前埋一顆地雷，半秒後啟動，對手踩到就倒',
      cost: 25,
      ai: { minX: 40, maxX: 140 },
      startup: 12,
      recovery: 12,
      projectile: shot({ kind: 'mine', speed: 0, damage: 38, ttl: 540, height: 2, ahead: 20, arm: 30 }),
    },
  },
};

const pell: CharacterDef = {
  id: 'pell',
  name: '青芽 佩兒',
  style: '治療輔助型',
  title: '溫室藥草師，能替自己和隊友回血',
  maxHp: 400,
  weight: 1,
  walkX: 1.25,
  walkZ: 0.85,
  runX: 2.7,
  combo: [
    jab({ damage: 9, startup: 4, recovery: 8, stun: 18 }),
    jab({ damage: 10, startup: 4, recovery: 8, stun: 18 }),
    jab({ damage: 18, startup: 6, active: 4, recovery: 14, reach: 27, knock: 'down', strong: true, push: 2 }),
  ],
  airAttack: jab({ damage: 15, startup: 3, active: 10, recovery: 4, low: 0, high: 30, reach: 24, stun: 18 }),
  dash: { ...jab({ damage: 20, startup: 3, active: 14, recovery: 14, reach: 20, knock: 'down', strong: true }), speed: 3.4 },
  specials: {
    forward: {
      kind: 'projectile',
      label: '花瓣鏢',
      desc: '射出一片旋轉花瓣',
      cost: 20,
      ai: FAR,
      startup: 10,
      recovery: 14,
      projectile: shot({ kind: 'petal', speed: 3.8, damage: 24, ttl: 100, height: 20 }),
    },
    up: { kind: 'rush', label: '藤鞭旋', desc: '甩藤鞭旋身上揚', cost: 30, ai: NEAR, vx: 1.2, vy: 5, move: launcher({ damage: 30, reach: 26 }) },
    down: {
      kind: 'heal',
      label: '綠芽療癒',
      desc: '原地施法，替自己和附近隊友回血',
      cost: 50,
      ai: { minX: 80, maxX: 9999 },
      startup: 20,
      recovery: 16,
      amount: 50,
      radius: 120,
    },
  },
};

export const CHARACTER_DATA: Readonly<Record<CharId, CharacterDef>> = { bram, suzu, eko, gunda, tink, pell };

/** Every special, for code that walks all of them (tests, move lists). */
export function allSpecials(): readonly { readonly char: CharId; readonly special: SpecialDef }[] {
  return CHARACTER_ORDER.flatMap((char) => Object.values(CHARACTER_DATA[char].specials).map((special) => ({ char, special })));
}
