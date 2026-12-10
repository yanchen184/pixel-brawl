import { describe, expect, it } from 'vitest';
import { CHARACTERS, createGame, isResultReady, NO_INPUT, step, type GameSetup, type GameState, type InputState } from '../src/logic';
import { duel, idle, patch, place, play, press } from './helpers';

const mash = Array.from({ length: 60 }, (_, i) => (i % 6 === 0 && i < 36 ? press({ attack: true }) : NO_INPUT));

const bramWave = CHARACTERS.bram.specials.forward;
if (bramWave.kind !== 'projectile') throw new Error('bram forward special is a projectile');

function teamGame(friendlyFire = false): GameState {
  return createGame({
    seed: 3,
    friendlyFire,
    fighters: [
      { charId: 'bram', team: 0, control: 'human' },
      { charId: 'suzu', team: 0, control: 'human' },
      { charId: 'suzu', team: 1, control: 'human' },
      { charId: 'bram', team: 1, control: 'human' },
    ],
  });
}

describe('no friendly fire', () => {
  it('melee combos pass through a teammate', () => {
    const s0 = place(place(teamGame(), 0, 400, 30, 1), 1, 418, 30, -1);
    const s = play(s0, 0, mash);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp);
  });

  it('with friendly fire on, the same combo hurts the teammate', () => {
    const s0 = place(place(teamGame(true), 0, 400, 30, 1), 1, 418, 30, -1);
    const s = play(s0, 0, mash);
    expect(s.fighters[1].hp).toBeLessThan(CHARACTERS.suzu.maxHp);
  });

  it('a wave passes through a teammate and hits the enemy behind', () => {
    let s = patch(teamGame(), 0, { mp: 80 });
    s = place(place(place(s, 0, 200, 30, 1), 1, 260, 30, 1), 2, 400, 30, -1);
    s = place(s, 3, 900, 0, -1);
    s = play(s, 0, [press({ defend: true }), NO_INPUT, press({ right: true }), NO_INPUT, press({ attack: true })]);
    s = idle(s, 90);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp);
    expect(s.fighters[2].hp).toBe(CHARACTERS.suzu.maxHp - bramWave.projectile.damage);
  });

  it('a thrown item never hurts a teammate', () => {
    let s = place(place(teamGame(), 0, 300, 30, 1), 1, 330, 30, -1);
    s = { ...s, items: [{ id: 99, kind: 'crate', x: 300, z: 30, y: 0, vx: 0, vy: 0, state: 'ground', owner: null, team: null, uses: 0 }] };
    s = play(s, 0, [press({ attack: true }), ...Array<InputState>(12).fill(NO_INPUT), press({ attack: true }), ...Array<InputState>(40).fill(NO_INPUT)]);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp);
  });
});

describe('items', () => {
  it('a picked-up item can be thrown at an enemy', () => {
    let s = place(place(duel(), 0, 300, 30, 1), 1, 380, 30, -1);
    s = { ...s, items: [{ id: 99, kind: 'rock', x: 302, z: 30, y: 0, vx: 0, vy: 0, state: 'ground', owner: null, team: null, uses: 0 }] };
    s = play(s, 0, [press({ attack: true }), ...Array<InputState>(12).fill(NO_INPUT)]);
    expect(s.fighters[0].holding).toBe(99);
    s = play(s, 0, [press({ attack: true }), ...Array<InputState>(40).fill(NO_INPUT)]);
    expect(s.fighters[1].hp).toBe(CHARACTERS.suzu.maxHp - 22);
    expect(s.items).toHaveLength(0);
  });

  it('items drop from the sky on a seeded timer', () => {
    const s = idle(duel(), 600);
    expect(s.items.length).toBeGreaterThan(0);
  });
});

describe('win condition', () => {
  it('a 1v1 ends when the last enemy is knocked out', () => {
    const s0 = patch(place(place(duel(), 0, 400, 30, 1), 1, 418, 30, -1), 1, { hp: 5 });
    let s = play(s0, 0, [press({ attack: true }), ...Array<InputState>(10).fill(NO_INPUT)]);
    expect(s.phase).toBe('over');
    expect(s.winner).toBe(0);
    s = idle(s, 80);
    expect(isResultReady(s)).toBe(true);
    expect(s.fighters[1].action).toBe('ko');
  });

  it('a 2v2 keeps going while one member of each team stands', () => {
    let s = patch(teamGame(), 2, { hp: 0, action: 'ko' });
    s = idle(s, 5);
    expect(s.phase).toBe('fight');
    s = patch(s, 3, { hp: 0, action: 'ko' });
    s = idle(s, 1);
    expect(s.phase).toBe('over');
    expect(s.winner).toBe(0);
  });

  it('inputs are ignored after the match is over', () => {
    const over = patch(patch(duel(), 1, { hp: 0, action: 'ko' }), 0, {});
    const s = play(idle(over, 1), 0, [press({ attack: true }), NO_INPUT]);
    expect(s.fighters[0].action).toBe('idle');
  });
});

describe('determinism', () => {
  const setup: GameSetup = {
    seed: 12345,
    fighters: [
      { charId: 'bram', team: 0, control: 'ai' },
      { charId: 'suzu', team: 0, control: 'ai' },
      { charId: 'suzu', team: 1, control: 'ai' },
      { charId: 'bram', team: 1, control: 'ai' },
    ],
  };
  const run = (seed: number, ticks: number): GameState => {
    let s = createGame({ ...setup, seed });
    for (let i = 0; i < ticks; i += 1) s = step(s, {});
    return s;
  };

  it('same seed and same inputs give the identical state', () => {
    expect(JSON.stringify(run(12345, 1500))).toBe(JSON.stringify(run(12345, 1500)));
  });

  it('a different seed gives a different match', () => {
    expect(JSON.stringify(run(1, 1500))).not.toBe(JSON.stringify(run(2, 1500)));
  });

  it('step never mutates the input state', () => {
    const s = createGame(setup);
    const before = JSON.stringify(s);
    step(s, {});
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('AI', () => {
  const finish = (setup: GameSetup, limit: number): GameState => {
    let s = createGame(setup);
    while (s.phase === 'fight' && s.tick < limit) s = step(s, {});
    return s;
  };

  it.each([1, 2, 3])('an AI 1v1 reaches a result (seed %i)', (seed) => {
    const s = finish({ seed, fighters: [{ charId: 'bram', team: 0, control: 'ai' }, { charId: 'suzu', team: 1, control: 'ai' }] }, 60 * 180);
    expect(s.phase).toBe('over');
  });

  it('an AI 2v2 reaches a result', () => {
    const s = finish(
      {
        seed: 9,
        fighters: [
          { charId: 'bram', team: 0, control: 'ai' },
          { charId: 'suzu', team: 0, control: 'ai' },
          { charId: 'suzu', team: 1, control: 'ai' },
          { charId: 'bram', team: 1, control: 'ai' },
        ],
      },
      60 * 240,
    );
    expect(s.phase).toBe('over');
  });

  it('the AI keeps moving instead of standing still', () => {
    let s = createGame({ seed: 4, fighters: [{ charId: 'bram', team: 0, control: 'human' }, { charId: 'suzu', team: 1, control: 'ai' }] });
    let idleTicks = 0;
    for (let i = 0; i < 600; i += 1) {
      s = step(s, {});
      if (s.fighters[1].action === 'idle') idleTicks += 1;
    }
    expect(idleTicks / 600).toBeLessThan(0.3);
  });

  it('the AI spends MP on specials during a match', () => {
    let s = createGame({ seed: 5, fighters: [{ charId: 'bram', team: 0, control: 'ai' }, { charId: 'suzu', team: 1, control: 'ai' }] });
    let casts = 0;
    while (s.phase === 'fight' && s.tick < 60 * 180) {
      s = step(s, {});
      casts += s.events.filter((e) => e.type === 'cast').length;
    }
    expect(casts).toBeGreaterThan(0);
  });
});
