import type { GameEvent } from '../logic';

/** Vibration length in milliseconds for events that involve player 1. */
export const HAPTIC_MS = { strongHit: 25, special: 40, ko: 70 } as const;

/** The longest vibration the events of one tick ask for, or 0. Only player 1 (fighter 0) is felt. */
export function hapticFor(events: readonly GameEvent[]): number {
  let ms = 0;
  for (const e of events) {
    if (e.type === 'hit' && e.target === 0 && (e.strong || e.special)) ms = Math.max(ms, e.special ? HAPTIC_MS.special : HAPTIC_MS.strongHit);
    else if (e.type === 'ko' && e.target === 0) ms = Math.max(ms, HAPTIC_MS.ko);
  }
  return ms;
}

/** Buzzes the device for the given events. Does nothing without the Vibration API or when `off` is true. */
export function buzz(events: readonly GameEvent[], off: boolean): void {
  if (off || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const ms = hapticFor(events);
  if (ms > 0) navigator.vibrate(ms);
}
