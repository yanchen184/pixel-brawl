import { CHARACTERS, THROW_RELEASE, type Fighter, type MoveDef } from '../logic';
import type { AnimName } from './poses';
import type { SheetManifest } from './sprites';

export interface FrameRef {
  readonly anim: AnimName;
  readonly frame: number;
}

/** 0 during startup, 1 while the hitbox is on, 2 in recovery. */
function movePhase(m: MoveDef, t: number): number {
  if (t < m.startup) return 0;
  if (t < m.startup + m.active) return 1;
  return 2;
}

/** Ticks a weapon swing shows the wind-up frame. */
const SWING_WINDUP = 5;

const COMBO_ANIMS: readonly AnimName[] = ['punchA', 'punchB', 'kick'];

function looping(anim: AnimName, f: Fighter, m: SheetManifest): FrameRef {
  const row = m.anims[anim];
  const frame = row.fps > 0 ? Math.floor((f.actionTick * row.fps) / 60) % row.frames : 0;
  return { anim, frame };
}

/** Picks the sprite frame for a fighter from its game state. */
export function frameFor(f: Fighter, m: SheetManifest): FrameRef {
  const c = CHARACTERS[f.charId];
  switch (f.action) {
    case 'idle':
    case 'walk':
    case 'run':
      if (f.holding !== null) return { anim: 'hold', frame: 0 };
      return looping(f.action, f, m);
    case 'attack': {
      const move = c.combo[f.comboStep] ?? c.combo[0];
      return { anim: COMBO_ANIMS[f.comboStep] ?? 'punchA', frame: movePhase(move, f.actionTick) };
    }
    case 'airAttack':
      return { anim: 'airKick', frame: 0 };
    case 'jump':
      return { anim: f.holding !== null ? 'hold' : 'jump', frame: 0 };
    case 'dash':
      return { anim: 'dash', frame: 0 };
    case 'guard':
    case 'guardStun':
      return { anim: 'guard', frame: 0 };
    case 'hurt':
      return looping('hurt', f, m);
    case 'fall':
      return { anim: 'fall', frame: 0 };
    case 'down':
    case 'ko':
      return { anim: 'down', frame: 0 };
    case 'getup':
      return { anim: 'getup', frame: 0 };
    case 'cast':
    {
      const sp = f.special ? c.specials[f.special] : null;
      const startup = sp && sp.kind !== 'rush' ? sp.startup : 0;
      return { anim: 'cast', frame: f.actionTick < startup ? 0 : 1 };
    }
    case 'rise':
      return { anim: 'rise', frame: 0 };
    case 'pickup':
      return { anim: 'pickup', frame: 0 };
    case 'swing':
      return { anim: 'throw', frame: f.actionTick < SWING_WINDUP ? 0 : 1 };
    case 'throw':
      return { anim: 'throw', frame: f.actionTick < THROW_RELEASE ? 0 : 1 };
  }
}
