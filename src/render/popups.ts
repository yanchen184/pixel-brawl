import { drawCallout } from './pixelText';

/** Seconds a popup stays on screen. */
const LIFE = 0.7;
/** World pixels a popup rises over its life. */
const RISE = 14;
const MAX_LIVE = 12;

export interface PopupSpec {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  /** Glyph pixel size in world pixels. */
  readonly px: number;
}

interface Popup extends PopupSpec {
  readonly age: number;
}

/** Short rising words and numbers ("SMASH!", damage) drawn in world space above the effects. */
export class Popups {
  private live: readonly Popup[] = [];

  add(spec: PopupSpec): void {
    this.live = [...this.live, { ...spec, age: 0 }].slice(-MAX_LIVE);
  }

  update(dt: number): void {
    this.live = this.live.map((p) => ({ ...p, age: p.age + dt })).filter((p) => p.age < LIFE);
  }

  clear(): void {
    this.live = [];
  }

  /** Draws with the world transform already applied to `ctx`. */
  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.live) {
      const t = p.age / LIFE;
      const pop = t < 0.12 ? 1 + (0.12 - t) * 4 : 1;
      ctx.save();
      ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      drawCallout(ctx, p.text, Math.round(p.x), Math.round(p.y - RISE * Math.sqrt(t)), p.color, Math.max(1, Math.round(p.px * pop)));
      ctx.restore();
    }
  }
}
