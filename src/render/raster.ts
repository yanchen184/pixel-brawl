import type { Pose } from './poses';

export const FRAME_W = 32;
export const FRAME_H = 40;

/** Palette slots used by the fighter rasterizer. Slot 0 is transparent, slot 1 is the outline. */
export const Slot = {
  Empty: 0,
  Outline: 1,
  Skin: 2,
  SkinShade: 3,
  Hair: 4,
  Top: 5,
  TopShade: 6,
  Pants: 7,
  PantsShade: 8,
  Shoes: 9,
  Accent: 10,
  Eye: 11,
} as const;

export interface BodyShape {
  readonly headR: number;
  readonly torso: number;
  readonly arm: number;
  readonly leg: number;
  /** Extra hair drawn behind the head (ponytail) when true. */
  readonly ponytail: boolean;
  /** Headband in the accent colour when true. */
  readonly band: boolean;
}

type Pt = readonly [number, number];

class Grid {
  readonly px = new Uint8Array(FRAME_W * FRAME_H);

  set(x: number, y: number, v: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= FRAME_W || iy >= FRAME_H) return;
    this.px[iy * FRAME_W + ix] = v;
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= FRAME_W || y >= FRAME_H) return Slot.Empty;
    return this.px[y * FRAME_W + x] ?? Slot.Empty;
  }

  disc(cx: number, cy: number, r: number, v: number): void {
    const rr = r * r + r * 0.6;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= rr) this.set(x, y, v);
      }
    }
  }

  /** Thick segment from a to b; width w in pixels. */
  line(a: Pt, b: Pt, w: number, v: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const r = (w - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      if (r <= 0) this.set(x, y, v);
      else this.disc(x, y, r, v);
    }
  }
}

const mid = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function drawLeg(g: Grid, p: Pose, knee: Pt, foot: Pt, s: BodyShape, back: boolean): void {
  g.line(p.hip, knee, s.leg, back ? Slot.PantsShade : Slot.Pants);
  g.line(knee, mid(knee, foot, 0.7), s.leg - 1, back ? Slot.PantsShade : Slot.Pants);
  g.line(mid(knee, foot, 0.7), foot, s.leg - 1, Slot.Shoes);
  g.line(foot, [foot[0] + 2, foot[1]], 2, Slot.Shoes);
}

function drawArm(g: Grid, p: Pose, elbow: Pt, hand: Pt, s: BodyShape, back: boolean): void {
  g.line(p.neck, elbow, s.arm, back ? Slot.TopShade : Slot.Top);
  g.line(elbow, hand, s.arm - 1 > 0 ? s.arm - 1 : 1, back ? Slot.SkinShade : Slot.Skin);
  g.disc(hand[0], hand[1], s.arm > 2 ? 1.2 : 0.8, back ? Slot.SkinShade : Slot.Skin);
}

function drawTorso(g: Grid, p: Pose, s: BodyShape): void {
  const chest = mid(p.neck, p.hip, 0.15);
  g.line(chest, mid(p.neck, p.hip, 0.75), s.torso, Slot.Top);
  g.line(mid(p.neck, p.hip, 0.75), p.hip, s.torso - 1, Slot.Pants);
  const beltA = mid(p.neck, p.hip, 0.78);
  g.line([beltA[0] - s.torso / 2 + 1, beltA[1]], [beltA[0] + s.torso / 2 - 1, beltA[1]], 1, Slot.Accent);
  g.line(mid(p.neck, p.hip, 0.2), mid(p.neck, p.hip, 0.6), 2, Slot.TopShade);
}

function drawHead(g: Grid, p: Pose, s: BodyShape): void {
  const [hx, hy] = p.head;
  if (s.ponytail) {
    g.line([hx - 2, hy - 2], [hx - 7, hy + 3], 3, Slot.Hair);
  }
  g.line(p.neck, [hx, hy + s.headR - 1], 3, Slot.Skin);
  g.disc(hx, hy, s.headR, Slot.Skin);
  for (let x = hx - s.headR; x <= hx + s.headR; x++) {
    for (let y = hy - s.headR - 1; y <= hy - 1; y++) {
      if (g.get(Math.round(x), Math.round(y)) === Slot.Skin && (y < hy - 1 || x < hx)) g.set(x, y, Slot.Hair);
    }
  }
  if (s.band) g.line([hx - s.headR, hy - 2], [hx + s.headR, hy - 2], 1, Slot.Accent);
  g.set(hx + s.headR - 2, hy, Slot.Eye);
}

/** Adds a 1px outline around every filled pixel. */
function outline(g: Grid): void {
  const src = g.px.slice();
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      if (src[y * FRAME_W + x] !== Slot.Empty) continue;
      const n = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([nx = 0, ny = 0]) => nx >= 0 && ny >= 0 && nx < FRAME_W && ny < FRAME_H && src[ny * FRAME_W + nx] !== Slot.Empty);
      if (n) g.px[y * FRAME_W + x] = Slot.Outline;
    }
  }
}

/** Rasterizes one pose into palette slot indices (row-major, FRAME_W × FRAME_H). */
export function rasterizePose(p: Pose, s: BodyShape): Uint8Array {
  const g = new Grid();
  drawArm(g, p, p.elbowB, p.handB, s, true);
  drawLeg(g, p, p.kneeB, p.footB, s, true);
  drawTorso(g, p, s);
  drawLeg(g, p, p.kneeF, p.footF, s, false);
  drawHead(g, p, s);
  drawArm(g, p, p.elbowF, p.handF, s, false);
  outline(g);
  return g.px;
}

/** Converts slot indices to RGBA using a palette of `#rrggbb` strings (index = slot). */
export function toRgba(px: Uint8Array, palette: readonly string[], out: Uint8ClampedArray, offset: number, stride: number): void {
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const slot = px[y * FRAME_W + x] ?? 0;
      if (slot === Slot.Empty) continue;
      const hex = palette[slot] ?? '#ff00ff';
      const o = offset + y * stride + x * 4;
      out[o] = parseInt(hex.slice(1, 3), 16);
      out[o + 1] = parseInt(hex.slice(3, 5), 16);
      out[o + 2] = parseInt(hex.slice(5, 7), 16);
      out[o + 3] = 255;
    }
  }
}
