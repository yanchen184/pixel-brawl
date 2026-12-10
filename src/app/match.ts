import { TICK_RATE, createGame, isResultReady, step, type GameEvent, type GameState, type InputState, type TickInputs } from '../logic';
import { buildRoster, toGameSetup, type MatchConfig, type RosterEntry } from './roster';

const TICK_SECONDS = 1 / TICK_RATE;
/** Longest frame gap that is caught up; longer gaps (tab switch) are dropped. */
const MAX_FRAME_SECONDS = 0.25;

export interface Inputs {
  readonly p1: InputState;
  readonly p2: InputState;
}

/** One match: owns the game state and advances it at a fixed 60 Hz. */
export class Match {
  readonly roster: RosterEntry[];
  private state: GameState;
  private acc = 0;

  constructor(
    readonly config: MatchConfig,
    /** Ticks simulated per real 1/60 s (1 = normal speed). */
    private readonly speed: number,
  ) {
    this.roster = buildRoster(config);
    this.state = createGame(toGameSetup(config, this.roster));
  }

  get current(): GameState {
    return this.state;
  }

  get resultReady(): boolean {
    return isResultReady(this.state);
  }

  private tickInputs(inputs: Inputs): TickInputs {
    const out: Record<number, InputState> = {};
    this.roster.forEach((r, id) => {
      if (r.seat === 'p1') out[id] = inputs.p1;
      if (r.seat === 'p2') out[id] = inputs.p2;
    });
    return out;
  }

  /** Advances by real elapsed time. Calls onEvents with each tick's events. */
  advance(dtSeconds: number, inputs: Inputs, onEvents: (events: readonly GameEvent[], s: GameState) => void): void {
    this.acc += Math.min(dtSeconds, MAX_FRAME_SECONDS);
    const tickInputs = this.tickInputs(inputs);
    while (this.acc >= TICK_SECONDS) {
      this.acc -= TICK_SECONDS;
      for (let i = 0; i < this.speed; i++) {
        this.state = step(this.state, tickInputs);
        if (this.state.events.length > 0) onEvents(this.state.events, this.state);
      }
    }
  }
}
