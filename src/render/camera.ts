import { STAGE_MARGIN, STAGE_WIDTH, type Fighter, type GameState } from '../logic';
import { VIEW_H, VIEW_W, screenY } from './view';

/** Closest zoom: a fighter sprite (~38 px) fills about a quarter of the screen height. */
export const ZOOM_MAX = 1.8;
/** Widest zoom: the whole stage width fits on screen. */
export const ZOOM_MIN = VIEW_W / STAGE_WIDTH;
/** World pixels kept free left and right of the outermost fighters. */
const PAD_X = 56;
/** Fraction of the screen height kept clear at the top for the HUD. */
export const HUD_CLEAR = 0.22;
/** World pixels shown below the front-most fighter's feet. */
const FOOT_ROOM = 18;
/** World pixels kept above the highest head. */
const HEAD_ROOM = 52;
/** World pixels kept beside each fighter's centre; equal to STAGE_MARGIN, so the box always fits the stage width. */
export const SAFE_X = STAGE_MARGIN;
/** Sprite height plus the name label above it (46), with 6 to spare. */
export const SAFE_TOP = 52;
/** Shadow and team stripe under the feet (3), with 6 to spare. */
export const SAFE_BOTTOM = 9;
const EASE_POS = 0.12;
const EASE_ZOOM = 0.06;

export interface CameraView {
  /** World x at the left edge of the screen. */
  readonly x: number;
  /** World (screen-space) y at the top edge of the screen. */
  readonly y: number;
  readonly zoom: number;
}

/** World-space box that must stay on screen, below the HUD band. */
export interface SafeBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** The camera to ease toward, plus the box the eased camera must still contain. */
export interface CameraTarget {
  readonly view: CameraView;
  readonly safe: SafeBox | null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Height of the screen below the HUD band, in world pixels, at `zoom`. */
const usableH = (zoom: number): number => (VIEW_H * (1 - HUD_CLEAR)) / zoom;

/** Fighters that must be on screen: alive and not dropping through a gap. */
export function inPlay(s: GameState): readonly Fighter[] {
  return s.fighters.filter((f) => f.hp > 0 && f.y >= 0);
}

/** Sprite, name label and shadow of every fighter in play, in world space. */
export function safeBox(fighters: readonly Fighter[]): SafeBox | null {
  if (fighters.length === 0) return null;
  return {
    left: Math.min(...fighters.map((f) => f.x)) - SAFE_X,
    right: Math.max(...fighters.map((f) => f.x)) + SAFE_X,
    top: Math.min(...fighters.map((f) => screenY(f.z, f.y))) - SAFE_TOP,
    bottom: Math.max(...fighters.map((f) => screenY(f.z, 0))) + SAFE_BOTTOM,
  };
}

/** The view that frames every living fighter with room to spare, before easing. */
export function frameFighters(s: GameState): CameraTarget {
  const alive = s.fighters.filter((f) => f.hp > 0);
  const group = alive.length > 0 ? alive : s.fighters;
  const xs = group.map((f) => f.x);
  const left = Math.min(...xs) - PAD_X;
  const right = Math.max(...xs) + PAD_X;
  const feet = Math.max(...group.map((f) => screenY(f.z, 0))) + FOOT_ROOM;
  const heads = Math.min(...group.map((f) => screenY(f.z, f.y))) - HEAD_ROOM;
  const zoom = clamp(Math.min(VIEW_W / (right - left), usableH(1) / (feet - heads)), ZOOM_MIN, ZOOM_MAX);
  return { view: place(zoom, (left + right) / 2, feet), safe: safeBox(inPlay(s)) };
}

/** Camera at `zoom` centred on `cx` with `bottom` at the screen's bottom edge, kept on the stage. */
function place(zoom: number, cx: number, bottom: number): CameraView {
  const w = VIEW_W / zoom;
  const h = VIEW_H / zoom;
  return { x: clamp(cx - w / 2, 0, STAGE_WIDTH - w), y: clamp(bottom - h, 0, VIEW_H - h), zoom };
}

/** Smallest change to `cam` that puts `safe` fully on screen below the HUD band; the box wins over the stage bounds. */
export function keepInView(cam: CameraView, safe: SafeBox): CameraView {
  const fit = Math.min(VIEW_W / (safe.right - safe.left), usableH(1) / (safe.bottom - safe.top));
  const zoom = Math.max(ZOOM_MIN, Math.min(cam.zoom, fit));
  const w = VIEW_W / zoom;
  const h = VIEW_H / zoom;
  const x = clamp(clamp(cam.x, 0, STAGE_WIDTH - w), safe.right - w, safe.left);
  const y = clamp(clamp(cam.y, 0, VIEW_H - h), safe.bottom - h, safe.top - h * HUD_CLEAR);
  return { x, y, zoom };
}

/** Eases a camera toward its target; zoom eases slower so cuts never feel abrupt. Fighters never leave the screen. */
export function easeCamera(cur: CameraView | null, target: CameraTarget): CameraView {
  const t = target.view;
  if (!cur) return t;
  const zoom = cur.zoom + (t.zoom - cur.zoom) * EASE_ZOOM;
  const w = VIEW_W / zoom;
  const h = VIEW_H / zoom;
  const cx = cur.x + VIEW_W / cur.zoom / 2;
  const tx = t.x + VIEW_W / t.zoom / 2;
  const eased = {
    x: clamp(cx + (tx - cx) * EASE_POS - w / 2, 0, STAGE_WIDTH - w),
    y: clamp(cur.y + (t.y - cur.y) * EASE_POS, 0, VIEW_H - h),
    zoom,
  };
  return target.safe ? keepInView(eased, target.safe) : eased;
}
