import { decideAi } from './ai';
import { resolveMelee, updateProjectiles } from './combat';
import { OVER_LINGER } from './constants';
import { updateFighter } from './fighter';
import { spawnItems, updateItems } from './items';
import { updateHazards } from './stage';
import { StepRng } from './rng';
import { NO_INPUT, type GameState, type Team, type TickInputs } from './types';

function aliveTeams(s: GameState): Set<Team> {
  return new Set(s.fighters.filter((f) => f.hp > 0).map((f) => f.team));
}

function checkWinner(s: GameState): void {
  if (s.phase !== 'fight') return;
  const alive = aliveTeams(s);
  if (alive.size > 1) return;
  const winner: Team | -1 = alive.size === 1 ? [...alive][0] : -1;
  s.phase = 'over';
  s.winner = winner;
  s.overAt = s.tick;
  s.events.push({ type: 'over', winner });
}

/**
 * Advances the game by one fixed tick. Pure: returns a new state and leaves `state` untouched.
 * Human fighters read `inputs[fighter.id]`; AI fighters derive their input from the state's seeded RNG.
 */
export function step(state: GameState, inputs: TickInputs): GameState {
  const s: GameState = structuredClone(state);
  s.events = [];
  s.tick += 1;
  const rng = new StepRng(s.rng);
  for (const f of s.fighters) {
    let input = NO_INPUT;
    if (s.phase === 'fight') input = f.control === 'ai' ? decideAi(s, f, rng) : (inputs[f.id] ?? NO_INPUT);
    updateFighter(s, f, input);
  }
  resolveMelee(s);
  updateHazards(s);
  updateProjectiles(s);
  updateItems(s);
  if (s.phase === 'fight') spawnItems(s, rng);
  checkWinner(s);
  s.rng = rng.state;
  return s;
}

/** True once the match is over and the final knockdown has had time to play out. */
export function isResultReady(s: GameState): boolean {
  return s.phase === 'over' && s.overAt !== null && s.tick - s.overAt >= OVER_LINGER;
}
