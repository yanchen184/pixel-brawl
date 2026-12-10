import { ROOM_CODE_PATTERN } from '../net/protocol';
import { CHAR_IDS, STAGE_IDS, type CharId } from '../logic';
import type { Mode, StageChoice } from './roster';

export interface Params {
  /** Exposes `window.__brawl` for end-to-end tests. */
  readonly test: boolean;
  /** Ticks simulated per real tick, 1–16. */
  readonly speed: number;
  /** Player 1 is AI-controlled. */
  readonly auto: boolean;
  /** Starts a match immediately with the menu's current choices. */
  readonly start: boolean;
  readonly mode: Mode | null;
  readonly seed: number | null;
  readonly stage: StageChoice | null;
  /** Player 1's character. */
  readonly char: CharId | null;
  /** Room code from a shared room link (`?room=CODE`). */
  readonly room: string | null;
  /** Opens the online screens (`?online=1`), e.g. after returning from the lobby login. */
  readonly online: boolean;
}

const MAX_SPEED = 16;

function int(raw: string | null): number | null {
  if (raw === null || !/^\d{1,9}$/.test(raw)) return null;
  return Number(raw);
}

function roomCode(raw: string | null): string | null {
  const code = raw?.trim().toUpperCase() ?? '';
  return ROOM_CODE_PATTERN.test(code) ? code : null;
}

function oneOf<T extends string>(raw: string | null, allowed: readonly T[]): T | null {
  return allowed.find((v) => v === raw) ?? null;
}

/** Reads URL query parameters, ignoring invalid values. */
export function readParams(search: string): Params {
  const q = new URLSearchParams(search);
  const speed = int(q.get('speed'));
  const mode = q.get('mode');
  return {
    test: q.get('test') === '1',
    speed: speed === null ? 1 : Math.min(MAX_SPEED, Math.max(1, speed)),
    auto: q.get('auto') === '1',
    start: q.get('start') === '1',
    mode: mode === '1v1' || mode === '2v2' || mode === 'survival' ? mode : null,
    seed: int(q.get('seed')),
    stage: oneOf<StageChoice>(q.get('stage'), [...STAGE_IDS, 'random']),
    char: oneOf<CharId>(q.get('char'), CHAR_IDS),
    room: roomCode(q.get('room')),
    online: q.get('online') === '1',
  };
}
