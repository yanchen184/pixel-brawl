import { clearFrame, composite, createFrame, createFx, type FxFrame, type FxInstance } from 'pixelfx';
import { EFFECTS, type EffectName } from './catalog';

export interface SpawnOptions {
  readonly x: number;
  readonly y: number;
  readonly flip?: boolean;
  readonly seed?: number;
  readonly palette?: readonly string[];
  /** Effects with a key can be moved with `follow` and ended with `end`. */
  readonly key?: string;
}

interface Live {
  readonly fx: FxInstance;
  readonly key: string | null;
}

/**
 * Runs PixelFX effects in world coordinates and draws them onto a 2D canvas.
 * Reusable: it knows nothing about the game, only effect names, positions and a camera offset.
 */
export class EffectLayer {
  private readonly frame: FxFrame;
  private readonly image: ImageData;
  private readonly buffer: HTMLCanvasElement;
  private readonly bufferCtx: CanvasRenderingContext2D;
  private live: Live[] = [];

  constructor(
    width: number,
    height: number,
    private readonly reducedMotion: () => boolean,
  ) {
    this.frame = createFrame(width, height);
    this.image = new ImageData(width, height);
    this.buffer = document.createElement('canvas');
    this.buffer.width = width;
    this.buffer.height = height;
    const ctx = this.buffer.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not available');
    this.bufferCtx = ctx;
  }

  spawn(name: EffectName, o: SpawnOptions): void {
    const def = EFFECTS[name];
    if (def.heavy && this.reducedMotion()) {
      if (def.fallback) this.spawn(def.fallback, o);
      return;
    }
    const fx = createFx(def.mod, {
      ...def.options,
      ...(o.palette ? { palette: o.palette } : {}),
      x: Math.round(o.x),
      y: Math.round(o.y),
      flip: o.flip ?? false,
      seed: o.seed ?? 1,
    });
    this.live = [...this.live, { fx, key: o.key ?? null }];
  }

  follow(key: string, x: number, y: number): void {
    for (const l of this.live) {
      if (l.key !== key) continue;
      l.fx.options.x = Math.round(x);
      l.fx.options.y = Math.round(y);
    }
  }

  end(key: string): void {
    for (const l of this.live) if (l.key === key) l.fx.stop();
  }

  clear(): void {
    this.live = [];
  }

  get count(): number {
    return this.live.length;
  }

  update(dt: number): void {
    for (const l of this.live) l.fx.update(dt);
    this.live = this.live.filter((l) => !l.fx.done());
  }

  /**
   * Draws every live effect with the camera's top-left at world (camX, camY), scaled by `zoom`.
   * (offX, offY) is an extra screen offset such as camera shake.
   */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, zoom = 1, offX = 0, offY = 0): void {
    if (this.live.length === 0) return;
    clearFrame(this.frame);
    const ox = Math.floor(camX);
    const oy = Math.floor(camY);
    this.frame.ox = ox;
    this.frame.oy = oy;
    for (const l of this.live) l.fx.draw(this.frame);
    composite(this.frame, this.image.data, null);
    this.bufferCtx.putImageData(this.image, 0, 0);
    const { width: w, height: h } = this.buffer;
    const dx = Math.round(offX - (camX - ox) * zoom);
    const dy = Math.round(offY - (camY - oy) * zoom);
    ctx.drawImage(this.buffer, 0, 0, w, h, dx, dy, Math.round(w * zoom), Math.round(h * zoom));
  }
}
