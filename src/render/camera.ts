import { STAGE_WIDTH, type GameState } from '../logic';
import { VIEW_H, VIEW_W, screenY } from './view';

/** Closest zoom: a fighter sprite (~38 px) fills about a quarter of the screen height. */
export const ZOOM_MAX = 1.8;
/** Widest zoom, used when fighters are far apart. */
export const ZOOM_MIN = 1.2;
/** World pixels kept free left and right of the outermost fighters. */
const PAD_X = 56;
/** Fraction of the screen height kept clear at the top for the HUD. */
export const HUD_CLEAR = 0.22;
/** World pixels shown below the front-most fighter's feet. */
const FOOT_ROOM = 18;
/** World pixels kept above the highest head. */
const HEAD_ROOM = 52;
const EASE_POS = 0.12;
const EASE_ZOOM = 0.06;

export interface CameraView {
  /** World x at the left edge of the screen. */
  readonly x: number;
  /** World (screen-space) y at the top edge of the screen. */
  readonly y: number;
  readonly zoom: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The view that frames every living fighter, before easing. */
export function frameFighters(s: GameState): CameraView {
  const alive = s.fighters.filter((f) => f.hp > 0);
  const group = alive.length > 0 ? alive : s.fighters;
  const xs = group.map((f) => f.x);
  const left = Math.min(...xs) - PAD_X;
  const right = Math.max(...xs) + PAD_X;
  const feet = Math.max(...group.map((f) => screenY(f.z, 0))) + FOOT_ROOM;
  const heads = Math.min(...group.map((f) => screenY(f.z, f.y))) - HEAD_ROOM;
  const usableH = VIEW_H * (1 - HUD_CLEAR);
  const zoom = clamp(Math.min(VIEW_W / (right - left), usableH / (feet - heads)), ZOOM_MIN, ZOOM_MAX);
  const w = VIEW_W / zoom;
  const h = VIEW_H / zoom;
  const x = clamp((left + right) / 2 - w / 2, 0, STAGE_WIDTH - w);
  const y = clamp(feet - h, 0, VIEW_H - h);
  return { x, y, zoom };
}

/** Eases a camera toward its target; zoom eases slower so cuts never feel abrupt. */
export function easeCamera(cur: CameraView | null, target: CameraView): CameraView {
  if (!cur) return target;
  const zoom = cur.zoom + (target.zoom - cur.zoom) * EASE_ZOOM;
  const w = VIEW_W / zoom;
  const h = VIEW_H / zoom;
  const cx = cur.x + VIEW_W / cur.zoom / 2;
  const tx = target.x + VIEW_W / target.zoom / 2;
  const x = clamp(cx + (tx - cx) * EASE_POS - w / 2, 0, STAGE_WIDTH - w);
  const y = clamp(cur.y + (target.y - cur.y) * EASE_POS, 0, VIEW_H - h);
  return { x, y, zoom };
}
