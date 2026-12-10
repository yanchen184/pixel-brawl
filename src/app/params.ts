import { ROOM_CODE_PATTERN } from '../net/protocol';
import type { Mode } from './roster';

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
    mode: mode === '1v1' || mode === '2v2' ? mode : null,
    seed: int(q.get('seed')),
    room: roomCode(q.get('room')),
    online: q.get('online') === '1',
  };
}
