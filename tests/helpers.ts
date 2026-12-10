import { createGame, step, NO_INPUT, type GameState, type InputState, type FighterSetup } from '../src/logic';

export const press = (keys: Partial<InputState>): InputState => ({ ...NO_INPUT, ...keys });

export function duel(overrides: Partial<FighterSetup>[] = []): GameState {
  const base: FighterSetup[] = [
    { charId: 'bram', team: 0, control: 'human' },
    { charId: 'suzu', team: 1, control: 'human' },
  ];
  return createGame({ seed: 7, fighters: base.map((f, i) => ({ ...f, ...overrides[i] })) });
}

/** Places fighter `id` at (x, z). Returns a new state. */
export function place(s: GameState, id: number, x: number, z: number, facing: 1 | -1 = 1): GameState {
  const next = structuredClone(s);
  const f = next.fighters[id];
  f.x = x;
  f.z = z;
  f.facing = facing;
  return next;
}

export function patch(s: GameState, id: number, fields: Partial<GameState['fighters'][number]>): GameState {
  const next = structuredClone(s);
  Object.assign(next.fighters[id], fields);
  return next;
}

/** Feeds a sequence of per-tick inputs to fighter `id`, others idle. */
export function play(s: GameState, id: number, seq: readonly InputState[]): GameState {
  return seq.reduce((acc, input) => step(acc, { [id]: input }), s);
}

export function idle(s: GameState, ticks: number): GameState {
  return play(s, 0, Array.from({ length: ticks }, () => NO_INPUT));
}
