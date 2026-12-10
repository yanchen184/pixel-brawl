import { describe, expect, it } from 'vitest';
import {
  CHARACTERS,
  FALL_VX,
  FALL_VY,
  GETUP_INVULN,
  HITSTOP_GUARD,
  HITSTOP_LIGHT,
  HITSTOP_SPECIAL,
  HITSTOP_STRONG,
  LAUNCH_KO,
  LAUNCH_SPECIAL,
  NO_INPUT,
  createGame,
  step,
  type AiLevel,
  type GameState,
  type InputState,
} from '../src/logic';
import { applyHit } from '../src/logic/combat';
import { heldInputs, join, createRoom, queueInputs, start, tick, type Outcome, type Room } from '../src/net/room';
import { Predictor } from '../src/net/sync';
import { duel, idle, patch, place, play, press } from './helpers';

const ready = (): GameState => place(place(duel(), 0, 400, 30, 1), 1, 418, 30, -1);
const jabInput = [press({ attack: true })];
const firstHitTick = (s: GameState, seq: readonly InputState[]): { state: GameState; at: number } => {
  let cur = s;
  for (let i = 0; i < seq.length; i += 1) {
    cur = step(cur, { 0: seq[i] });
    if (cur.events.some((e) => e.type === 'hit' || e.type === 'guard')) return { state: cur, at: i };
  }
  throw new Error('no hit');
};

describe('hit-stop', () => {
  it('a light hit freezes attacker and target for HITSTOP_LIGHT ticks', () => {
    const { state } = firstHitTick(ready(), [...jabInput, ...Array<InputState>(12).fill(NO_INPUT)]);
    const ev = state.events.find((e) => e.type === 'hit');
    expect(ev && ev.type === 'hit' && ev.stop).toBe(HITSTOP_LIGHT);
    expect(state.fighters[0].freeze).toBe(HITSTOP_LIGHT);
    expect(state.fighters[1].freeze).toBe(HITSTOP_LIGHT);
  });

  it('frozen fighters do not advance their action or position', () => {
    const { state } = firstHitTick(ready(), [...jabInput, ...Array<InputState>(12).fill(NO_INPUT)]);
    const [a, t] = state.fighters;
    const held = idle(state, HITSTOP_LIGHT - 1);
    expect(held.fighters[0].actionTick).toBe(a.actionTick);
    expect(held.fighters[1].x).toBe(t.x);
    const released = idle(held, 2);
    expect(released.fighters[0].freeze).toBe(0);
    expect(released.fighters[0].actionTick).toBeGreaterThan(a.actionTick);
  });

  it('the combo finisher stops longer than a jab', () => {
    const mash = Array.from({ length: 60 }, (_, i) => (i % 6 === 0 && i < 36 ? press({ attack: true }) : NO_INPUT));
    const stops: number[] = [];
    mash.reduce((acc, input) => {
      const next = step(acc, { 0: input });
      for (const e of next.events) if (e.type === 'hit') stops.push(e.stop);
      return next;
    }, ready());
    expect(stops).toEqual([HITSTOP_LIGHT, HITSTOP_LIGHT, HITSTOP_STRONG]);
  });

  it('a guarded hit stops for HITSTOP_GUARD', () => {
    let s = ready();
    for (const input of [...jabInput, ...Array<InputState>(8).fill(NO_INPUT)]) {
      s = step(s, { 0: input, 1: press({ defend: true }) });
      if (s.events.some((e) => e.type === 'guard')) break;
    }
    expect(s.fighters[1].freeze).toBe(HITSTOP_GUARD);
    expect(s.fighters[0].freeze).toBe(HITSTOP_GUARD);
  });

  it('a special hit stops for HITSTOP_SPECIAL and does not freeze a ranged attacker', () => {
    const s = structuredClone(ready());
    applyHit(s, s.fighters[1], { damage: 10, knock: 'down', stun: 0, push: 2, strong: true, facing: 1, special: true });
    expect(s.fighters[1].freeze).toBe(HITSTOP_SPECIAL);
    expect(s.fighters[0].freeze).toBe(0);
  });
});

describe('knockback and launch', () => {
  it('a light hit pushes the target by the move push', () => {
    const { state } = firstHitTick(ready(), [...jabInput, ...Array<InputState>(12).fill(NO_INPUT)]);
    expect(state.fighters[1].vx).toBeCloseTo(CHARACTERS.bram.combo[0].push / CHARACTERS[state.fighters[1].charId].weight);
    expect(state.fighters[1].action).toBe('hurt');
  });

  it('a special launches harder than a normal knockdown, a KO harder still', () => {
    const launch = (hp: number, special: boolean) => {
      const s = structuredClone(patch(ready(), 1, { hp }));
      applyHit(s, s.fighters[1], { damage: 10, knock: 'down', stun: 0, push: 2, strong: true, facing: 1, special });
      return s.fighters[1];
    };
    const normal = launch(200, false);
    const special = launch(200, true);
    const ko = launch(5, false);
    expect(normal.action).toBe('fall');
    const w = CHARACTERS[normal.charId].weight;
    expect(normal.vx).toBeCloseTo(FALL_VX / w);
    expect(normal.vy).toBeCloseTo(FALL_VY / w);
    expect(special.vx).toBeCloseTo((FALL_VX * LAUNCH_SPECIAL) / w);
    expect(ko.vy).toBeCloseTo((FALL_VY * LAUNCH_KO) / w);
  });
});

describe('getup invulnerability', () => {
  it('a fighter getting up cannot be hit until GETUP_INVULN runs out', () => {
    const s = structuredClone(ready());
    applyHit(s, s.fighters[1], { damage: 10, knock: 'down', stun: 0, push: 2, strong: true, facing: 1 });
    let cur = s;
    for (let i = 0; i < 300 && cur.fighters[1].action !== 'getup'; i += 1) cur = idle(cur, 1);
    while (cur.fighters[1].action === 'getup') cur = idle(cur, 1);
    expect(cur.fighters[1].invuln).toBeGreaterThan(0);
    expect(cur.fighters[1].invuln).toBeLessThanOrEqual(GETUP_INVULN);
    const near = place(place(cur, 0, cur.fighters[1].x - 18, cur.fighters[1].z, 1), 1, cur.fighters[1].x, cur.fighters[1].z, -1);
    const hp = near.fighters[1].hp;
    const hit = play(near, 0, [...jabInput, ...Array<InputState>(8).fill(NO_INPUT)]);
    expect(hit.fighters[1].hp).toBe(hp);
  });
});

const must = (o: Outcome): Room => {
  if (!o.ok) throw new Error(o.error);
  return o.room;
};

describe('online determinism with hit-stop', () => {
  it('client prediction equals the server after hits with hit-stop', () => {
    let room = must(start(must(join(createRoom('ABCDEFGHJK'), { id: 'me', name: 'Me' })), 'me', 3));
    const predictor = new Predictor(0);
    predictor.reconcile(room.game!, 0, heldInputs(room));
    let frozenTicks = 0;
    for (let i = 0; i < 900; i += 1) {
      const mask = i % 9 === 0 ? 16 : i % 9 < 5 ? 8 : 0;
      predictor.advance(i + 1, mask);
      room = must(queueInputs(room, 'me', i + 1, [mask]));
      room = tick(room, 0).room;
      if (room.game!.fighters.some((f) => f.freeze > 0)) frozenTicks += 1;
    }
    expect(frozenTicks).toBeGreaterThan(0);
    expect({ ...predictor.current!, events: [] }).toEqual({ ...room.game!, events: [] });
  });
});

function matchSeconds(seed: number, level: AiLevel): number {
  let s = createGame({
    seed,
    fighters: [
      { charId: 'bram', team: 0, control: 'ai', level },
      { charId: 'suzu', team: 1, control: 'ai', level },
    ],
  });
  while (s.phase === 'fight' && s.tick < 60 * 300) s = step(s, {});
  return s.tick / 60;
}

describe('match pace', () => {
  it('AI vs AI 1v1 lasts 60-90 seconds (median of 21 seeds)', () => {
    const secs = Array.from({ length: 21 }, (_, i) => matchSeconds(i + 1, 'normal')).sort((a, b) => a - b);
    const median = secs[10];
    expect(median).toBeGreaterThanOrEqual(60);
    expect(median).toBeLessThanOrEqual(90);
  }, 60000);

  it('a low-HP AI far from its target still closes in, so 2v2 with idle humans always ends', () => {
    const worst = Array.from({ length: 30 }, (_, i) => {
      let s = createGame({
        seed: i + 1,
        fighters: [
          { charId: 'bram', team: 0, control: 'human' },
          { charId: 'bram', team: 0, control: 'ai', level: 'normal' },
          { charId: 'suzu', team: 1, control: 'human' },
          { charId: 'bram', team: 1, control: 'ai', level: 'normal' },
        ],
      });
      while (s.phase === 'fight' && s.tick < 60 * 300) s = step(s, {});
      return s.tick / 60;
    }).reduce((a, b) => Math.max(a, b), 0);
    expect(worst).toBeLessThan(180);
  }, 120000);
});

describe('touch 必 button input', () => {
  const far = (): GameState => patch(place(place(duel(), 0, 200, 30, 1), 1, 600, 30, -1), 0, { mp: 100 });
  const casts = (s: GameState, seq: readonly InputState[]): string[] => {
    const out: string[] = [];
    seq.reduce((acc, input) => {
      const next = step(acc, { 0: input });
      for (const e of next.events) if (e.type === 'cast' && e.fighter === 0) out.push(e.special);
      return next;
    }, s);
    return out;
  };

  it('defend + right + attack pressed on one tick throws the wave', () => {
    expect(casts(far(), [press({ defend: true, right: true, attack: true }), NO_INPUT, NO_INPUT])).toEqual(['forward']);
  });

  it('defend + up + attack pressed on one tick gives the rising attack', () => {
    expect(casts(far(), [press({ defend: true, up: true, attack: true }), NO_INPUT, NO_INPUT])).toEqual(['up']);
  });

  it('defend + down + attack pressed on one tick gives the down special', () => {
    expect(casts(far(), [press({ defend: true, down: true, attack: true }), NO_INPUT, NO_INPUT])).toEqual(['down']);
  });

  it('the stick picks the direction: sideways first, then down, otherwise up', async () => {
    const { specialDir } = await import('../src/app/touch');
    expect([{ x: -1, y: 1 }, { x: 0.9, y: 0 }, { x: 0.1, y: 0.8 }, { x: 0, y: 0 }, { x: 0, y: -0.9 }].map(specialDir)).toEqual([
      'left',
      'right',
      'down',
      'up',
      'up',
    ]);
  });
});

describe('difficulty selector', () => {
  it('passes the menu level to every CPU seat and none to humans', async () => {
    const { buildRoster } = await import('../src/app/roster');
    const roster = buildRoster({ mode: '2v2', p1Char: 'bram', p2Char: 'suzu', p2: 'off', seed: 1, autoP1: false, level: 'hard' });
    expect(roster.map((r) => r.setup.level)).toEqual([undefined, 'hard', 'hard', 'hard']);
    const game = createGame({ seed: 1, fighters: roster.map((r) => r.setup) });
    expect(game.fighters.map((f) => f.aiLevel)).toEqual(['normal', 'hard', 'hard', 'hard']);
  });
});
