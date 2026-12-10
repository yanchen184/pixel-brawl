import { describe, expect, it } from 'vitest';
import { CHARACTERS, MP_REGEN, NO_INPUT, type InputState } from '../src/logic';
import { detectSpecial } from '../src/logic/input';
import type { KeyPress } from '../src/logic/types';
import { duel, idle, patch, place, play, press } from './helpers';

const kp = (key: KeyPress['key'], tick: number): KeyPress => ({ key, tick });
const waveInput: InputState[] = [press({ defend: true }), NO_INPUT, press({ right: true }), NO_INPUT, press({ attack: true })];
const riseInput: InputState[] = [press({ defend: true }), NO_INPUT, press({ up: true }), NO_INPUT, press({ attack: true })];

describe('special input recognition', () => {
  it('defend → forward → attack is a wave toward the pressed side', () => {
    expect(detectSpecial([kp('defend', 10), kp('right', 12), kp('attack', 14)], 14, -1)).toEqual({ special: 'forward', facing: 1 });
    expect(detectSpecial([kp('defend', 10), kp('left', 12), kp('attack', 14)], 14, 1)).toEqual({ special: 'forward', facing: -1 });
  });

  it('defend → up → attack is a rising attack', () => {
    expect(detectSpecial([kp('defend', 1), kp('up', 2), kp('attack', 3)], 3, 1)?.special).toBe('up');
  });

  it('defend → down → attack is the down special', () => {
    expect(detectSpecial([kp('defend', 1), kp('down', 2), kp('attack', 3)], 3, -1)).toEqual({ special: 'down', facing: -1 });
  });

  it('rejects a sequence that is too slow, out of order or broken by another key', () => {
    expect(detectSpecial([kp('defend', 0), kp('right', 20), kp('attack', 40)], 40, 1)).toBeNull();
    expect(detectSpecial([kp('right', 0), kp('defend', 1), kp('attack', 2)], 2, 1)).toBeNull();
    expect(detectSpecial([kp('defend', 0), kp('right', 1), kp('jump', 2), kp('attack', 3)], 3, 1)).toBeNull();
  });

  it('a chord pressed on one tick still reads as the sequence', () => {
    const s = play(duel(), 0, [press({ defend: true, right: true, attack: true }), ...Array<InputState>(20).fill(NO_INPUT)]);
    expect(s.projectiles).toHaveLength(1);
  });
});

describe('MP cost', () => {
  const special = CHARACTERS.bram.specials.forward;
  if (special.kind !== 'projectile') throw new Error('bram forward special is a projectile');
  const wave = { ...special, damage: special.projectile.damage };

  it('a wave spends its MP and spawns a projectile', () => {
    const start = patch(duel(), 0, { mp: 60 });
    const s = play(start, 0, [...waveInput, ...Array<InputState>(wave.startup + 1).fill(NO_INPUT)]);
    expect(s.projectiles).toHaveLength(1);
    expect(s.projectiles[0].team).toBe(0);
    const ticks = waveInput.length + wave.startup + 1;
    expect(s.fighters[0].mp).toBeCloseTo(60 - wave.cost + ticks * MP_REGEN, 5);
  });

  it('without enough MP the wave does not fire and MP is not spent', () => {
    const start = patch(duel(), 0, { mp: wave.cost - 5 });
    const s = play(start, 0, [...waveInput, ...Array<InputState>(wave.startup + 1).fill(NO_INPUT)]);
    expect(s.projectiles).toHaveLength(0);
    expect(s.fighters[0].mp).toBeGreaterThan(wave.cost - 5);
    expect(s.fighters[0].action).not.toBe('cast');
  });

  it('the rising attack spends its MP and launches the fighter', () => {
    const start = patch(duel(), 0, { mp: 40 });
    const s = play(start, 0, riseInput);
    expect(s.fighters[0].action).toBe('rise');
    expect(s.fighters[0].mp).toBeLessThan(40 - CHARACTERS.bram.specials.up.cost + 1);
    expect(s.fighters[0].y).toBeGreaterThan(0);
  });

  it('a wave hits an enemy across the stage', () => {
    const start = place(place(patch(duel(), 0, { mp: 60 }), 0, 200, 30, 1), 1, 420, 32, -1);
    const s = idle(play(start, 0, waveInput), 120);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - wave.damage);
  });
});
