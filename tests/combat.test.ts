import { describe, expect, it } from 'vitest';
import { CHARACTERS, GUARD_DAMAGE_RATIO, HIT_DEPTH, NO_INPUT, step, type InputState } from '../src/logic';
import { meleeOverlaps } from '../src/logic/combat';
import { duel, idle, place, play, press } from './helpers';

const jab = CHARACTERS.bram.combo[0];

describe('collision', () => {
  const s = place(place(duel(), 0, 400, 30, 1), 1, 420, 30, -1);
  const [a, t] = s.fighters;

  it('hits a target standing in front within reach', () => {
    expect(meleeOverlaps(a, jab, t)).toBe(true);
  });

  it('misses a target behind the attacker', () => {
    expect(meleeOverlaps({ ...a, facing: -1 }, jab, t)).toBe(false);
  });

  it('misses a target outside the depth band', () => {
    expect(meleeOverlaps(a, jab, { ...t, z: t.z + HIT_DEPTH + 1 })).toBe(false);
    expect(meleeOverlaps(a, jab, { ...t, z: t.z + HIT_DEPTH })).toBe(true);
  });

  it('misses a target out of reach or high in the air', () => {
    expect(meleeOverlaps(a, jab, { ...t, x: a.x + jab.reach + 20 })).toBe(false);
    expect(meleeOverlaps(a, jab, { ...t, y: 60 })).toBe(false);
  });
});

describe('damage', () => {
  const ready = place(place(duel(), 0, 400, 30, 1), 1, 418, 30, -1);

  it('a jab removes exactly its damage from the target', () => {
    const hp = ready.fighters[1].hp;
    const after = play(ready, 0, [press({ attack: true }), ...Array(12).fill(NO_INPUT)]);
    expect(after.fighters[1].hp).toBe(hp - jab.damage);
    expect(after.fighters[1].action).toBe('hurt');
  });

  it('the third combo hit knocks the target down', () => {
    const mash = Array.from({ length: 60 }, (_, i) => (i % 6 === 0 && i < 36 ? press({ attack: true }) : NO_INPUT));
    let s = play(ready, 0, mash);
    const total = CHARACTERS.bram.combo.reduce((sum, m) => sum + m.damage, 0);
    expect(s.fighters[1].hp).toBe(ready.fighters[1].hp - total);
    s = idle(s, 10);
    expect(['fall', 'down']).toContain(s.fighters[1].action);
  });

  it('guarding while facing the attacker takes only chip damage', () => {
    const attack = [press({ attack: true }), ...Array<InputState>(12).fill(NO_INPUT)];
    const s = attack.reduce((acc, input) => step(acc, { 0: input, 1: press({ defend: true }) }), ready);
    expect(s.fighters[1].hp).toBe(ready.fighters[1].hp - Math.round(jab.damage * GUARD_DAMAGE_RATIO));
  });

  it('guarding does not block a hit from behind', () => {
    const behind = place(ready, 1, 418, 30, 1);
    const attack = [press({ attack: true }), ...Array<InputState>(12).fill(NO_INPUT)];
    const s = attack.reduce((acc, input) => step(acc, { 0: input, 1: press({ defend: true, right: true }) }), behind);
    expect(s.fighters[1].hp).toBe(ready.fighters[1].hp - jab.damage);
  });
});
