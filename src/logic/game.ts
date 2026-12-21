import { CHARACTERS } from './characters';
import { DEPTH, ITEM_SPAWN_MIN, STAGE_WIDTH } from './constants';
import { seedRng } from './rng';
import { NO_INPUT, type Fighter, type FighterSetup, type GameSetup, type GameState } from './types';

const DUEL_X = [STAGE_WIDTH / 2 - 120, STAGE_WIDTH / 2 + 120] as const;
/** Survival: one fighter per team spread across the floor. */
const SURVIVAL_X = [200, 360, 600, 760] as const;

function startX(team: number, slot: number, teams: number): number {
  if (teams > 2) return SURVIVAL_X[team];
  return DUEL_X[team] + (team === 0 ? -slot * 24 : slot * 24);
}

function createFighter(setup: FighterSetup, id: number, slot: number, teamSize: number, teams: number): Fighter {
  const c = CHARACTERS[setup.charId];
  const z = teamSize === 1 ? DEPTH / 2 : DEPTH * (slot === 0 ? 0.3 : 0.75);
  return {
    id,
    name: setup.name ?? c.name,
    charId: setup.charId,
    team: setup.team,
    control: setup.control,
    x: startX(setup.team, slot, teams),
    z,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    facing: startX(setup.team, slot, teams) < STAGE_WIDTH / 2 ? 1 : -1,
    hp: c.maxHp,
    mp: 50,
    action: 'idle',
    actionTick: 0,
    comboStep: 0,
    comboQueued: false,
    stun: 0,
    invuln: 0,
    freeze: 0,
    running: false,
    lastTap: null,
    prev: NO_INPUT,
    presses: [],
    holding: null,
    special: null,
    hitIds: [],
    aiLevel: setup.level ?? 'normal',
    ai: { plan: [] },
    ...(setup.lockedSpecials?.length ? { lockedSpecials: [...setup.lockedSpecials] } : {}),
  };
}

/** Builds the initial state. Fighter ids are their index in `setup.fighters`. */
export function createGame(setup: GameSetup): GameState {
  if (setup.fighters.length < 2) throw new Error('A match needs at least two fighters');
  const slots = [0, 0, 0, 0];
  const teamSize = [0, 1, 2, 3].map((t) => setup.fighters.filter((f) => f.team === t).length);
  const teams = teamSize.filter((n) => n > 0).length;
  const fighters = setup.fighters.map((f, id) => {
    const slot = slots[f.team]++;
    return createFighter(f, id, slot, teamSize[f.team], teams);
  });
  return {
    tick: 0,
    stage: setup.stage ?? 'pier',
    friendlyFire: setup.friendlyFire ?? false,
    rng: seedRng(setup.seed),
    phase: 'fight',
    winner: null,
    overAt: null,
    fighters,
    items: [],
    projectiles: [],
    nextId: fighters.length,
    itemTimer: ITEM_SPAWN_MIN / 2,
    events: [],
  };
}
