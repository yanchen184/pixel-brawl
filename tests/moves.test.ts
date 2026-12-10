import { describe, expect, it } from 'vitest';
import { CHAR_IDS, CHARACTERS, SPECIAL_IDS, NO_INPUT, step, type CharId, type GameState, type InputState, type SpecialId } from '../src/logic';
import { duel, idle, patch, place, play, press } from './helpers';

const KEY: Readonly<Record<SpecialId, Partial<InputState>>> = { forward: { right: true }, up: { up: true }, down: { down: true } };
const specialInput = (id: SpecialId): InputState[] => [press({ defend: true }), NO_INPUT, press(KEY[id]), NO_INPUT, press({ attack: true })];

function solo(charId: CharId): GameState {
  return place(place(patch(duel([{ charId }, { charId: 'bram' }]), 0, { mp: 100 }), 0, 300, 30, 1), 1, 900, 0, -1);
}

describe('move data', () => {
  it('six characters with distinct styles', () => {
    expect(CHAR_IDS).toHaveLength(6);
    expect(new Set(CHAR_IDS.map((id) => CHARACTERS[id].style)).size).toBe(6);
  });

  it.each(CHAR_IDS)('%s has a 3-hit combo, run and jump attacks, three specials and its own stats', (id) => {
    const c = CHARACTERS[id];
    expect(c.combo).toHaveLength(3);
    expect(c.combo[2].knock).toBe('down');
    expect(c.dash.damage).toBeGreaterThan(0);
    expect(c.airAttack.damage).toBeGreaterThan(0);
    for (const sid of SPECIAL_IDS) {
      expect(c.specials[sid].label.length).toBeGreaterThan(0);
      expect(c.specials[sid].cost).toBeGreaterThan(0);
    }
    const others = CHAR_IDS.filter((o) => o !== id).map((o) => CHARACTERS[o]);
    expect(others.every((o) => o.maxHp !== c.maxHp || o.weight !== c.weight || o.walkX !== c.walkX)).toBe(true);
  });
});

describe('special inputs', () => {
  for (const id of CHAR_IDS) {
    it.each(SPECIAL_IDS)(`${id}: defend + %s + attack starts that special and spends its MP`, (sid) => {
      const sp = CHARACTERS[id].specials[sid];
      const s = play(solo(id), 0, specialInput(sid));
      const f = s.fighters[0];
      expect(f.special).toBe(sid);
      expect(f.action).toBe(sp.kind === 'rush' ? 'rise' : 'cast');
      expect(f.mp).toBeLessThan(100 - sp.cost + 1);
    });
  }

  it('a projectile special puts its projectile kind on the stage', () => {
    const sp = CHARACTERS.eko.specials.forward;
    if (sp.kind !== 'projectile') throw new Error('eko forward is a projectile');
    const s = idle(play(solo('eko'), 0, specialInput('forward')), sp.startup + 1);
    expect(s.projectiles.map((p) => p.kind)).toContain(sp.projectile.kind);
  });

  it('a heal special restores HP up to the maximum', () => {
    const sp = CHARACTERS.pell.specials.down;
    if (sp.kind !== 'heal') throw new Error('pell down is a heal');
    const start = patch(solo('pell'), 0, { hp: 100 });
    const s = idle(play(start, 0, specialInput('down')), sp.startup + 2);
    expect(s.fighters[0].hp).toBe(100 + sp.amount);
    const full = idle(play(patch(solo('pell'), 0, { hp: CHARACTERS.pell.maxHp - 5 }), 0, specialInput('down')), sp.startup + 2);
    expect(full.fighters[0].hp).toBe(CHARACTERS.pell.maxHp);
  });

  it('an unblockable grab hits through guard', () => {
    const sp = CHARACTERS.gunda.specials.forward;
    if (sp.kind !== 'rush') throw new Error('gunda forward is a rush');
    let s = place(place(patch(duel([{ charId: 'gunda' }, { charId: 'suzu' }]), 0, { mp: 100 }), 0, 300, 30, 1), 1, 330, 30, -1);
    const guard = press({ defend: true });
    s = specialInput('forward').concat(Array<InputState>(30).fill(NO_INPUT)).reduce((acc, input) => step(acc, { 0: input, 1: guard }), s);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - sp.move.damage);
  });

  it('a gear mine is harmless until it arms', () => {
    const sp = CHARACTERS.tink.specials.down;
    if (sp.kind !== 'projectile') throw new Error('tink down is a projectile');
    let s = play(solo('tink'), 0, specialInput('down'));
    s = idle(s, sp.startup + 1);
    const mine = s.projectiles.find((p) => p.kind === 'mine');
    expect(mine).toBeDefined();
    expect(mine?.arm).toBeGreaterThan(0);
  });
});

