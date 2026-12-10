import { step, TICK_RATE, type GameEvent, type GameState, type InputState } from '../logic';
import { packInput, unpackInput } from '../net/codec';
import { MAX_INPUTS_PER_MESSAGE, type ClientMessage, type ServerMessage } from '../net/protocol';
import { Predictor, SyncDecoder } from '../net/sync';

type SyncMessage = Extract<ServerMessage, { t: 'snap' | 'delta' }>;

const TICK_SECONDS = 1 / TICK_RATE;
const MAX_FRAME_SECONDS = 0.25;
/** Inputs are sent every this many local ticks (30 Hz). */
const SEND_EVERY_TICKS = 2;
/** Per-frame decay of the visual correction offset. */
const OFFSET_DECAY = 0.75;
/** Corrections larger than this (world px) snap instead of blending. */
const SNAP_DISTANCE = 48;

interface Offset {
  readonly x: number;
  readonly z: number;
  readonly y: number;
}

const ZERO: Offset = { x: 0, z: 0, y: 0 };

/**
 * Client view of an online match. With a fighter, it predicts that fighter from local input and
 * reconciles with the server; without one it extrapolates the last server state with the held inputs.
 * Corrections are blended over a few frames.
 */
export class OnlineMatch {
  private readonly decoder = new SyncDecoder();
  private readonly predictor: Predictor;
  private view: GameState | null = null;
  private held: readonly number[] = [];
  private offsets: readonly Offset[] = [];
  private seq = 0;
  private outbox: number[] = [];
  private outboxStart = 1;
  private ticksSinceSend = 0;
  private acc = 0;

  constructor(
    readonly fighterId: number | null,
    private readonly speed: number,
    private readonly send: (msg: ClientMessage) => void,
  ) {
    this.predictor = new Predictor(fighterId);
  }

  /** The state to draw, with visual corrections applied. */
  get current(): GameState | null {
    const s = this.view;
    if (!s) return null;
    if (this.offsets.every((o) => o === ZERO)) return s;
    return {
      ...s,
      fighters: s.fighters.map((f, i) => {
        const o = this.offsets[i];
        return o && o !== ZERO ? { ...f, x: f.x + o.x, z: f.z + o.z, y: Math.max(0, f.y + o.y) } : f;
      }),
    };
  }

  /** Applies a server snapshot or delta. `onEvents` receives the server's events for effects. */
  receive(msg: SyncMessage, onEvents: (events: readonly GameEvent[], s: GameState) => void): void {
    if (!this.decoder.apply(msg)) return;
    const server = this.decoder.current;
    if (!server) return;
    const before = this.current;
    this.held = msg.held;
    this.view = this.fighterId === null ? server : this.predictor.reconcile(server, msg.ack, msg.held);
    this.offsets = before ? this.correction(before, this.view) : [];
    if (msg.ev.length > 0) onEvents(msg.ev, this.view);
  }

  private correction(before: GameState, after: GameState): Offset[] {
    return after.fighters.map((f, i) => {
      const b = before.fighters[i];
      if (!b) return ZERO;
      const o = { x: b.x - f.x, z: b.z - f.z, y: b.y - f.y };
      return Math.hypot(o.x, o.z, o.y) > SNAP_DISTANCE ? ZERO : o;
    });
  }

  /** Advances by real elapsed time with this player's input. */
  advance(dtSeconds: number, input: InputState): void {
    if (!this.view) return;
    this.offsets = this.offsets.map((o) => {
      if (o === ZERO) return o;
      const n = { x: o.x * OFFSET_DECAY, z: o.z * OFFSET_DECAY, y: o.y * OFFSET_DECAY };
      return Math.hypot(n.x, n.z, n.y) < 0.1 ? ZERO : n;
    });
    this.acc += Math.min(dtSeconds, MAX_FRAME_SECONDS);
    const mask = packInput(input);
    while (this.acc >= TICK_SECONDS) {
      this.acc -= TICK_SECONDS;
      for (let i = 0; i < this.speed; i++) this.tickOnce(mask);
      this.ticksSinceSend += 1;
      if (this.ticksSinceSend >= SEND_EVERY_TICKS) this.flush();
    }
  }

  private tickOnce(mask: number): void {
    if (this.fighterId === null) {
      if (this.view?.phase === 'fight') this.view = step(this.view, this.heldInputs());
      return;
    }
    this.seq += 1;
    this.outbox = [...this.outbox, mask];
    const next = this.predictor.advance(this.seq, mask);
    if (next) this.view = next;
  }

  private heldInputs(): Record<number, InputState> {
    return Object.fromEntries(this.held.map((h, id) => [id, unpackInput(h)]));
  }

  private flush(): void {
    this.ticksSinceSend = 0;
    while (this.outbox.length > 0) {
      const k = this.outbox.slice(0, MAX_INPUTS_PER_MESSAGE);
      this.send({ t: 'in', s: this.outboxStart, k });
      this.outboxStart += k.length;
      this.outbox = this.outbox.slice(k.length);
    }
  }
}
