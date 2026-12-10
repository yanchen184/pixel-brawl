import { describe, expect, it } from 'vitest';
import { CHARACTERS, createGame, ferryX, hasFloor, hazardPhase, NO_INPUT, STAGE_IDS, STAGES, step, type GameState, type StageId } from '../src/logic';
import { RESPAWN_INVULN, RINGOUT_DAMAGE } from '../src/logic/data/stages';
import { idle, place, play, press } from './helpers';

function game(stage: StageId): GameState {
  return createGame({ seed: 3, stage, fighters: [{ charId: 'bram', team: 0, control: 'human' }, { charId: 'suzu', team: 1, control: 'human' }] });
}

describe('stages', () => {
  it('three stages, each with something different', () => {
    expect(STAGE_IDS).toEqual(['pier', 'cliff', 'foundry']);
    expect(STAGES.cliff.walls).toBe(false);
    expect(STAGES.cliff.ferry).not.toBeNull();
    expect(STAGES.foundry.hazards.length).toBeGreaterThan(0);
  });

  it('fighters start on solid floor on every stage', () => {
    for (const id of STAGE_IDS) {
      const s = game(id);
      for (const f of s.fighters) expect(hasFloor(id, 0, f.x)).toBe(true);
    }
  });
});

describe('cliff: ledge fall and ferry', () => {
  it('walking off the cliff edge costs HP and respawns with invulnerability', () => {
    let s = place(game('cliff'), 0, 60, 30, -1);
    s = play(s, 0, Array.from({ length: 120 }, () => press({ left: true })));
    const f = s.fighters[0];
    expect(f.hp).toBe(CHARACTERS.bram.maxHp - RINGOUT_DAMAGE);
    expect(f.x).toBeGreaterThan(40);
    expect(f.invuln).toBeGreaterThan(0);
    expect(f.invuln).toBeLessThanOrEqual(RESPAWN_INVULN);
  });

  it('the gap has floor only where the ferry is', () => {
    const ferry = STAGES.cliff.ferry!;
    const left = ferryX(ferry, 0);
    expect(hasFloor('cliff', 0, left + ferry.width / 2)).toBe(true);
    expect(hasFloor('cliff', 0, left + ferry.width + 20)).toBe(false);
  });

  it('the ferry moves back and forth over one period', () => {
    const ferry = STAGES.cliff.ferry!;
    const xs = Array.from({ length: ferry.period }, (_, t) => ferryX(ferry, t));
    expect(Math.min(...xs)).toBeCloseTo(ferry.x0);
    expect(Math.max(...xs)).toBeCloseTo(ferry.x1 - ferry.width);
    expect(ferryX(ferry, ferry.period)).toBeCloseTo(ferryX(ferry, 0));
  });

  it('a fighter standing on the ferry rides it', () => {
    const ferry = STAGES.cliff.ferry!;
    const quarter = ferry.period / 4;
    let s = game('cliff');
    s = { ...s, tick: Math.floor(quarter) - 1 };
    s = place(s, 0, ferryX(ferry, s.tick) + ferry.width / 2, 30, 1);
    const x0 = s.fighters[0].x;
    s = idle(s, 40);
    expect(s.fighters[0].x).toBeGreaterThan(x0 + 20);
    expect(s.fighters[0].y).toBe(0);
  });
});

describe('foundry: timed vents', () => {
  const vent = STAGES.foundry.hazards[0];

  it('a vent cycles idle → warn → active', () => {
    const phases = Array.from({ length: vent.period }, (_, t) => hazardPhase(vent, t));
    expect(phases.filter((p) => p === 'warn')).toHaveLength(vent.warn);
    expect(phases.filter((p) => p === 'active')).toHaveLength(vent.active);
  });

  it('standing in an active vent hurts and knocks down, even while guarding', () => {
    const start = vent.period - vent.active - vent.offset;
    let s = game('foundry');
    s = { ...s, tick: start - 2 };
    s = place(s, 0, (vent.x0 + vent.x1) / 2, 30, 1);
    s = play(s, 0, Array.from({ length: 4 }, () => press({ defend: true })));
    expect(s.fighters[0].hp).toBe(CHARACTERS.bram.maxHp - vent.damage);
    expect(['fall', 'down']).toContain(s.fighters[0].action);
  });

  it('a vent in warning does not hurt', () => {
    let s = game('foundry');
    s = { ...s, tick: vent.period - vent.active - vent.warn + 2 - vent.offset };
    s = place(s, 0, (vent.x0 + vent.x1) / 2, 30, 1);
    s = step(s, { 0: NO_INPUT });
    expect(s.fighters[0].hp).toBe(CHARACTERS.bram.maxHp);
  });
});
