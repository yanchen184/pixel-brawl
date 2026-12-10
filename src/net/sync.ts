import { step, type GameEvent, type GameState, type InputState } from '../logic';
import { applyPatch, diff, unpackInput, type Patch } from './codec';
import { SNAPSHOT_EVERY, type ServerMessage } from './protocol';

type SyncMessage = Extract<ServerMessage, { t: 'snap' | 'delta' }>;

const withoutEvents = (s: GameState): GameState => ({ ...s, events: [] });

/** Server side: turns the authoritative state into full snapshots or deltas against the previous broadcast. */
export class SyncEncoder {
  private last: GameState | null = null;
  private lastSnapTick = 0;
  private events: GameEvent[] = [];

  collect(events: readonly GameEvent[]): void {
    if (events.length > 0) this.events = [...this.events, ...events];
  }

  reset(): void {
    this.last = null;
    this.events = [];
  }

  /**
   * Builds this broadcast. `snap` is what new or resyncing connections get, `delta` what everyone else gets;
   * `delta` is null when a full snapshot is due anyway.
   */
  encode(game: GameState): { readonly snap: { state: GameState; ev: GameEvent[] }; readonly delta: { base: number; tick: number; patch: Patch | null; ev: GameEvent[] } | null } {
    const state = withoutEvents(game);
    const ev = this.events;
    const due = !this.last || state.tick - this.lastSnapTick >= SNAPSHOT_EVERY;
    const delta = due || !this.last ? null : { base: this.last.tick, tick: state.tick, patch: diff(this.last, state) ?? null, ev };
    if (due) this.lastSnapTick = state.tick;
    this.last = state;
    this.events = [];
    return { snap: { state, ev }, delta };
  }
}

/** Client side: rebuilds the authoritative state from snapshots and deltas. */
export class SyncDecoder {
  private state: GameState | null = null;

  get current(): GameState | null {
    return this.state;
  }

  reset(): void {
    this.state = null;
  }

  /** Returns false when a delta does not fit the state held (it is ignored until the next snapshot). */
  apply(msg: SyncMessage): boolean {
    if (msg.t === 'snap') {
      this.state = msg.state;
      return true;
    }
    if (!this.state || this.state.tick !== msg.base) return false;
    this.state = { ...applyPatch(this.state, msg.patch ?? undefined), tick: msg.tick };
    return true;
  }
}

/** Unacknowledged inputs kept for replay; older ones are dropped. */
const MAX_PENDING = 240;

interface PendingInput {
  readonly seq: number;
  readonly mask: number;
}

/**
 * Client-side prediction. The predicted state is the latest authoritative state with this player's
 * not-yet-acknowledged inputs replayed on top; other humans are assumed to keep holding their last input.
 */
export class Predictor {
  private pending: PendingInput[] = [];
  private base: GameState | null = null;
  private held: readonly number[] = [];
  private predicted: GameState | null = null;

  constructor(private readonly fighterId: number | null) {}

  get current(): GameState | null {
    return this.predicted;
  }

  get pendingCount(): number {
    return this.pending.length;
  }

  private inputsFor(mask: number | null): Record<number, InputState> {
    const out: Record<number, InputState> = {};
    this.held.forEach((h, id) => {
      out[id] = unpackInput(h);
    });
    if (this.fighterId !== null && mask !== null) out[this.fighterId] = unpackInput(mask);
    return out;
  }

  /** New authoritative state: drop acknowledged inputs and replay the rest. */
  reconcile(state: GameState, ack: number, held: readonly number[]): GameState {
    this.base = state;
    this.held = held;
    this.pending = this.pending.filter((p) => p.seq > ack);
    let s = state;
    for (const p of this.pending) s = step(s, this.inputsFor(p.mask));
    this.predicted = s;
    return s;
  }

  /** Applies one local input immediately. Returns the predicted state. */
  advance(seq: number, mask: number): GameState | null {
    if (!this.predicted || !this.base) return null;
    this.pending = [...this.pending.slice(-(MAX_PENDING - 1)), { seq, mask }];
    this.predicted = step(this.predicted, this.inputsFor(mask));
    return this.predicted;
  }
}
