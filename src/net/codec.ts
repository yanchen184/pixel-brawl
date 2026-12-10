import { NO_INPUT, type InputKey, type InputState } from '../logic';

/** Bit order of the packed input byte. */
const INPUT_BITS: readonly InputKey[] = ['up', 'down', 'left', 'right', 'attack', 'jump', 'defend'];
export const MAX_INPUT_MASK = (1 << INPUT_BITS.length) - 1;

export function packInput(input: InputState): number {
  return INPUT_BITS.reduce((mask, key, bit) => (input[key] ? mask | (1 << bit) : mask), 0);
}

export function unpackInput(mask: number): InputState {
  if (mask === 0) return NO_INPUT;
  const out: Record<InputKey, boolean> = { ...NO_INPUT };
  INPUT_BITS.forEach((key, bit) => {
    out[key] = (mask & (1 << bit)) !== 0;
  });
  return out;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * Patch of `next` against `prev`. `undefined` means equal.
 * Objects become `{ o: { key: patch } }` plus `d: [removed keys]`; arrays of equal length become
 * `{ a: { index: patch } }`; anything else is sent whole as `{ v: value }`.
 */
export type Patch = { v: Json } | { o: Record<string, Patch>; d?: string[] } | { a: Record<string, Patch> };

const isObject = (x: unknown): x is Record<string, Json> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function diff(prev: unknown, next: unknown): Patch | undefined {
  if (Object.is(prev, next)) return undefined;
  if (Array.isArray(prev) && Array.isArray(next) && prev.length === next.length) {
    const a: Record<string, Patch> = {};
    next.forEach((value, i) => {
      const p = diff(prev[i], value);
      if (p) a[i] = p;
    });
    return Object.keys(a).length > 0 ? { a } : undefined;
  }
  if (isObject(prev) && isObject(next)) {
    const o: Record<string, Patch> = {};
    for (const key of Object.keys(next)) {
      const p = key in prev ? diff(prev[key], next[key]) : { v: next[key] };
      if (p) o[key] = p;
    }
    const d = Object.keys(prev).filter((key) => !(key in next));
    if (Object.keys(o).length === 0 && d.length === 0) return undefined;
    return d.length > 0 ? { o, d } : { o };
  }
  return { v: (next ?? null) as Json };
}

/** Returns a new value; `base` is left untouched. */
export function applyPatch<T>(base: T, patch: Patch | undefined): T {
  if (!patch) return base;
  if ('v' in patch) return structuredClone(patch.v) as T;
  if ('a' in patch) {
    if (!Array.isArray(base)) throw new Error('Array patch on non-array');
    return base.map((item: unknown, i) => applyPatch(item, patch.a[i])) as T;
  }
  if (!isObject(base)) throw new Error('Object patch on non-object');
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(base)) {
    if (!patch.d?.includes(key)) out[key] = applyPatch(value, patch.o[key]);
  }
  for (const [key, p] of Object.entries(patch.o)) {
    if (!(key in base)) out[key] = applyPatch(undefined, p);
  }
  return out as T;
}
