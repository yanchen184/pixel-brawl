/**
 * Seeded PRNG (mulberry32). The whole generator state is one uint32 kept in GameState,
 * so a state snapshot can be serialized and replayed.
 */
export interface RngResult {
  readonly value: number;
  readonly state: number;
}

export function nextRandom(state: number): RngResult {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: s };
}

export function seedRng(seed: number): number {
  return (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
}

/** A tiny stateful wrapper used inside one simulation step. */
export class StepRng {
  constructor(public state: number) {}

  next(): number {
    const r = nextRandom(this.state);
    this.state = r.state;
    return r.value;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }
}
