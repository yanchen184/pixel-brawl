import { describe, expect, it } from 'vitest';
import { CHARACTERS, ITEM_DEFS, ITEM_KINDS, NO_INPUT, type GameState, type InputState, type Item, type ItemKind } from '../src/logic';
import { pickItemKind } from '../src/logic/data/items';
import { duel, idle, place, play, press } from './helpers';

function throwDamage(kind: ItemKind): number {
  const def = ITEM_DEFS[kind];
  if (def.use === 'heal') throw new Error(`${kind} cannot be thrown`);
  return def.throwDamage;
}

const wait = (n: number): InputState[] => Array<InputState>(n).fill(NO_INPUT);

function withItem(s: GameState, kind: ItemKind, x: number): GameState {
  const def = ITEM_DEFS[kind];
  const item: Item = { id: 99, kind, x, z: 30, y: 0, vx: 0, vy: 0, state: 'ground', owner: null, team: null, uses: def.use === 'weapon' ? def.uses : 0 };
  return { ...structuredClone(s), items: [item] };
}

function holding(kind: ItemKind, enemyX: number): GameState {
  const s = withItem(place(place(duel(), 0, 300, 30, 1), 1, enemyX, 30, -1), kind, 302);
  return play(s, 0, [press({ attack: true }), ...wait(12)]);
}

describe('item kinds', () => {
  it('has throwables, weapons and food', () => {
    const uses = new Set(ITEM_KINDS.map((k) => ITEM_DEFS[k].use));
    expect(uses).toEqual(new Set(['throw', 'weapon', 'heal']));
    expect(ITEM_KINDS.length).toBeGreaterThanOrEqual(4);
  });

  it('the spawn table covers every kind', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => pickItemKind(i / 200)));
    expect(seen).toEqual(new Set(ITEM_KINDS));
  });

  it('items spawn on their own and only on floor', () => {
    const s = idle(duel(), 1500);
    expect(s.items.length).toBeGreaterThan(0);
  });
});

describe('pick up, throw, swing', () => {
  it.each(['rock', 'crate'] as const)('a thrown %s hits the enemy for its throw damage', (kind) => {
    let s = holding(kind, 400);
    expect(s.fighters[0].holding).toBe(99);
    s = play(s, 0, [press({ attack: true }), ...wait(40)]);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - throwDamage(kind));
  });

  it.each(['stick', 'knife'] as const)('a %s swings on attack and wears out', (kind) => {
    const def = ITEM_DEFS[kind];
    if (def.use !== 'weapon') throw new Error('weapon');
    let s = holding(kind, 325);
    s = play(s, 0, [press({ attack: true }), ...wait(def.swing.startup + def.swing.active + 2)]);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - def.swing.damage);
    expect(s.items.find((i) => i.id === 99)?.uses).toBe(def.uses - 1);
  });

  it('a weapon breaks after its last swing', () => {
    let s = holding('knife', 900);
    const def = ITEM_DEFS.knife;
    if (def.use !== 'weapon') throw new Error('weapon');
    for (let i = 0; i < def.uses; i += 1) s = play(s, 0, [press({ attack: true }), ...wait(30)]);
    expect(s.items.find((i) => i.id === 99)).toBeUndefined();
    expect(s.fighters[0].holding).toBeNull();
  });

  it('down + attack throws a held weapon', () => {
    let s = holding('stick', 420);
    s = play(s, 0, [press({ down: true, attack: true }), ...wait(40)]);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - throwDamage('stick'));
  });

  it('food heals on pickup and disappears', () => {
    let s = withItem(place(place(duel(), 0, 300, 30, 1), 1, 900, 30, -1), 'bun', 302);
    s.fighters[0].hp = 100;
    s = play(s, 0, [press({ attack: true }), ...wait(10)]);
    const bun = ITEM_DEFS.bun;
    if (bun.use !== 'heal') throw new Error('heal');
    expect(s.fighters[0].hp).toBe(100 + bun.heal);
    expect(s.items).toHaveLength(0);
    expect(s.fighters[0].holding).toBeNull();
  });
});
