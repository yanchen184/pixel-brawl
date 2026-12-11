import { DEPTH, STAGES, ferryX, hazardPhase, type StageId } from '../logic';
import type { PropName, PropsAtlas, StageLayer } from './art';
import { FLOOR_TOP, VIEW_H } from './view';

/** Palette colours used for the code-drawn details on top of the art. */
const ROPE = '#322514';
const LEDGE_MARK = '#f7c389';
const VENT_WARN = '#f7ac5d';
const CHASM = ['rgba(12, 3, 22, 0.35)', 'rgba(8, 2, 10, 0.92)'] as const;

/** Small deterministic hash so particle positions repeat across clients. */
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** One stage's scenery: image parallax layers plus the moving lift and vent states. */
export class Stage {
  constructor(
    readonly id: StageId,
    private readonly layers: readonly StageLayer[],
    private readonly props: PropsAtlas,
  ) {}

  /**
   * Draws in world coordinates; a layer with factor f trails the camera by (1 − f) for parallax.
   * A view wider or taller than a layer scales that layer up from its bottom edge so it still fills the screen.
   */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, tick: number): void {
    const shiftY = Math.max(camY, 0);
    for (const l of this.layers) {
      const bottom = l.y + l.h + Math.round(shiftY * (1 - l.factor));
      const k = Math.max(1, viewW / l.w, l.y === 0 ? (bottom - camY) / l.h : 1);
      const w = Math.ceil(l.w * k);
      const h = Math.ceil(l.h * k);
      const x = Math.min(camX, Math.max(camX + viewW - w, Math.round(camX * (1 - l.factor))));
      ctx.drawImage(l.image, Math.floor(x), bottom - h, w, h);
    }
    this.drawChasms(ctx);
    this.drawLift(ctx, tick);
    this.drawVents(ctx, tick);
  }

  /** Width-fitted prop drawn with its bottom edge at `bottom`. */
  private prop(ctx: CanvasRenderingContext2D, name: PropName, x: number, bottom: number, w: number, h?: number): void {
    const f = this.props.frames[name];
    const height = h ?? Math.round((f.h * w) / f.w);
    ctx.drawImage(this.props.image, f.x, f.y, f.w, f.h, Math.round(x), Math.round(bottom - height), w, height);
  }

  /** Darkens the gaps between floor spans and marks the ledge edges so the drop reads clearly. */
  private drawChasms(ctx: CanvasRenderingContext2D): void {
    const spans = STAGES[this.id].floor;
    if (spans.length < 2) return;
    const top = FLOOR_TOP - 4;
    const fade = ctx.createLinearGradient(0, top, 0, top + DEPTH + 40);
    fade.addColorStop(0, CHASM[0]);
    fade.addColorStop(1, CHASM[1]);
    ctx.fillStyle = fade;
    for (let i = 1; i < spans.length; i += 1) {
      const a = spans[i - 1][1];
      ctx.fillRect(a, top, spans[i][0] - a, VIEW_H - top);
    }
    ctx.fillStyle = LEDGE_MARK;
    for (const [a, b] of spans) {
      ctx.fillRect(a, top, 1, DEPTH + 4);
      ctx.fillRect(b - 1, top, 1, DEPTH + 4);
    }
  }

  private drawLift(ctx: CanvasRenderingContext2D, tick: number): void {
    const f = STAGES[this.id].ferry;
    if (!f) return;
    const x = Math.round(ferryX(f, tick));
    const top = FLOOR_TOP - 4;
    const cable = top - 44;
    ctx.fillStyle = ROPE;
    ctx.fillRect(f.x0, cable, f.x1 - f.x0, 2);
    ctx.fillRect(x + 8, cable, 1, 44);
    ctx.fillRect(x + f.width - 9, cable, 1, 44);
    this.prop(ctx, 'coil', f.x0 - 10, cable + 10, 20);
    this.prop(ctx, 'coil', f.x1 - 10, cable + 10, 20);
    this.prop(ctx, 'lift', x, top + DEPTH + 8, f.width, DEPTH + 12);
  }

  private drawVents(ctx: CanvasRenderingContext2D, tick: number): void {
    const top = FLOOR_TOP - 4;
    for (const h of STAGES[this.id].hazards) {
      const w = h.x1 - h.x0;
      const phase = hazardPhase(h, tick);
      const blink = Math.floor(tick / 8) % 2 === 0;
      const hot = phase === 'active' || (phase === 'warn' && blink);
      this.prop(ctx, hot ? 'ventHot' : 'ventCold', h.x0, top + DEPTH, w, DEPTH - 4);
      if (phase === 'warn' && blink) {
        ctx.fillStyle = VENT_WARN;
        ctx.fillRect(h.x0, top + 4, w, 2);
        ctx.fillRect(h.x0, top + DEPTH - 2, w, 2);
      }
      if (phase === 'active') this.drawSteam(ctx, h.x0, w, top, tick);
    }
  }

  private drawSteam(ctx: CanvasRenderingContext2D, x0: number, w: number, top: number, tick: number): void {
    for (let i = 0; i < 3; i += 1) {
      const sway = Math.round(Math.sin((tick + i * 20) / 6) * 2);
      this.prop(ctx, 'steamColumn', x0 + 4 + i * ((w - 30) / 2) + sway, top + DEPTH - 6 - i * 6, 22);
    }
    for (let i = 0; i < 6; i += 1) {
      const rise = (tick * 2 + i * 23) % 70;
      const px = x0 + Math.round(hash(i * 7) * (w - 16));
      ctx.globalAlpha = 1 - rise / 70;
      this.prop(ctx, 'steamPuff', px, top + DEPTH / 2 - rise, 16);
    }
    ctx.globalAlpha = 1;
  }
}
