import { CHARACTERS, GETUP_TICKS, THROW_RELEASE, type Fighter, type MoveDef, type SpecialId } from '../logic';
import type { AnimName, SpriteSheet } from './sprites';

export interface FrameRef {
  readonly anim: AnimName;
  /** Index into the animation's frame list. */
  readonly frame: number;
}

/** What the renderer knows about a fighter beyond its own state. */
export interface FrameContext {
  /** Holding a throwable carried overhead (not a weapon). */
  readonly carrying: boolean;
  /** The match is over and this fighter's team won. */
  readonly won: boolean;
}

/** 0 during startup, 1 while the hitbox is on, 2 in recovery. */
function movePhase(m: MoveDef, t: number): number {
  if (t < m.startup) return 0;
  if (t < m.startup + m.active) return 1;
  return 2;
}

/** Ticks a weapon swing shows the wind-up frame. */
const SWING_WINDUP = 5;
/** Ticks a running attack or rush special shows its wind-up frame. */
const LUNGE_WINDUP = 4;

const COMBO_ANIMS: readonly AnimName[] = ['punchA', 'punchB', 'kick'];
const SPECIAL_ANIMS: Readonly<Record<SpecialId, AnimName>> = { forward: 'spForward', up: 'spUp', down: 'spDown' };

function looping(anim: AnimName, f: Fighter, sheet: SpriteSheet): FrameRef {
  const count = sheet.anims[anim].length;
  const fps = sheet.fps[anim] ?? 0;
  const frame = fps > 0 ? Math.floor((f.actionTick * fps) / 60) % count : 0;
  return { anim, frame };
}

const two = (early: boolean): number => (early ? 0 : 1);

/** Picks the sprite frame for a fighter from its game state. */
export function frameFor(f: Fighter, sheet: SpriteSheet, ctx: FrameContext): FrameRef {
  const c = CHARACTERS[f.charId];
  switch (f.action) {
    case 'idle':
      if (ctx.carrying) return { anim: 'carry', frame: 0 };
      return looping(ctx.won ? 'victory' : 'idle', f, sheet);
    case 'walk':
    case 'run':
      if (ctx.carrying) return looping('carryWalk', f, sheet);
      return looping(f.action, f, sheet);
    case 'attack': {
      const move = c.combo[f.comboStep] ?? c.combo[0];
      return { anim: COMBO_ANIMS[f.comboStep] ?? 'punchA', frame: movePhase(move, f.actionTick) };
    }
    case 'airAttack':
      return { anim: 'airKick', frame: 0 };
    case 'jump':
      if (ctx.carrying) return { anim: 'carry', frame: 0 };
      return { anim: 'jump', frame: two(f.vy > 0) };
    case 'dash':
      return { anim: 'dash', frame: two(f.actionTick < LUNGE_WINDUP) };
    case 'guard':
    case 'guardStun':
      return { anim: 'guard', frame: 0 };
    case 'hurt':
      return { anim: 'hurt', frame: f.stun > 12 ? 1 : 0 };
    case 'fall':
      return { anim: 'fall', frame: 0 };
    case 'down':
    case 'ko':
      return { anim: 'down', frame: 0 };
    case 'getup':
      return { anim: 'getup', frame: two(f.actionTick < GETUP_TICKS / 2) };
    case 'cast': {
      const sp = f.special ? c.specials[f.special] : null;
      const startup = sp && sp.kind !== 'rush' ? sp.startup : 0;
      return { anim: SPECIAL_ANIMS[f.special ?? 'forward'], frame: two(f.actionTick < startup) };
    }
    case 'rise':
      return { anim: SPECIAL_ANIMS[f.special ?? 'up'], frame: two(f.actionTick < LUNGE_WINDUP) };
    case 'pickup':
      return { anim: 'pickup', frame: 0 };
    case 'swing':
      return { anim: 'punchB', frame: two(f.actionTick < SWING_WINDUP) };
    case 'throw':
      return { anim: 'throw', frame: two(f.actionTick < THROW_RELEASE) };
  }
}
