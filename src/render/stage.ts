import { DEPTH, STAGE_WIDTH } from '../logic';
import { FLOOR_TOP, VIEW_H, VIEW_W } from './view';

interface Layer {
  readonly canvas: HTMLCanvasElement;
  /** Fraction of the camera movement this layer follows. */
  readonly factor: number;
}

const SKY = ['#2b1d3f', '#57305a', '#a24f5e', '#e9875a', '#f6c376'];

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return [c, ctx];
}

/** Small deterministic hash so the scenery is identical on every load. */
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const layerWidth = (factor: number): number => Math.ceil(VIEW_W + (STAGE_WIDTH - VIEW_W) * factor);

function drawSky(factor: number): Layer {
  const w = layerWidth(factor);
  const [c, ctx] = makeCanvas(w, VIEW_H);
  const band = Math.ceil(FLOOR_TOP / SKY.length);
  SKY.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, i * band, w, band);
  });
  ctx.fillStyle = '#fde5a6';
  ctx.beginPath();
  ctx.arc(Math.round(w * 0.62), 118, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2747';
  for (let x = 0; x < w; x += 6) {
    const h = 20 + Math.round(hash(x) * 26);
    ctx.fillRect(x, 140 - h, 6, h + 10);
  }
  return { canvas: c, factor };
}

function drawCrane(ctx: CanvasRenderingContext2D, x: number): void {
  ctx.fillRect(x, 70, 4, 80);
  ctx.fillRect(x - 26, 70, 56, 3);
  ctx.fillRect(x - 24, 73, 2, 26);
  ctx.fillRect(x + 10, 60, 2, 10);
}

function drawHarbor(factor: number): Layer {
  const w = layerWidth(factor);
  const [c, ctx] = makeCanvas(w, VIEW_H);
  ctx.fillStyle = '#2a1f38';
  for (let x = 60; x < w; x += 230) drawCrane(ctx, x);
  for (let x = 0; x < w; x += 70) {
    const h = 22 + Math.round(hash(x + 9) * 18);
    ctx.fillStyle = '#33263f';
    ctx.fillRect(x, 150 - h, 62, h);
    ctx.fillStyle = '#f2b45c';
    for (let wy = 150 - h + 5; wy < 145; wy += 8) {
      if (hash(x * wy) > 0.55) ctx.fillRect(x + 6 + Math.round(hash(wy + x) * 44), wy, 3, 2);
    }
  }
  ctx.fillStyle = '#243a5a';
  ctx.fillRect(0, 150, w, FLOOR_TOP - 150);
  ctx.fillStyle = '#e9875a';
  for (let x = 0; x < w; x += 9) ctx.fillRect(x + Math.round(hash(x) * 6), 152 + Math.round(hash(x + 3) * 12), 4, 1);
  return { canvas: c, factor };
}

function drawPier(): Layer {
  const [c, ctx] = makeCanvas(STAGE_WIDTH, VIEW_H);
  const bottom = FLOOR_TOP + DEPTH;
  ctx.fillStyle = '#7a4f35';
  ctx.fillRect(0, FLOOR_TOP - 4, STAGE_WIDTH, DEPTH + 4);
  for (let y = FLOOR_TOP - 4; y < bottom; y += 7) {
    ctx.fillStyle = '#5b3826';
    ctx.fillRect(0, y, STAGE_WIDTH, 1);
    for (let x = (y * 13) % 48; x < STAGE_WIDTH; x += 48) ctx.fillRect(x, y, 1, 7);
  }
  ctx.fillStyle = '#8f6243';
  ctx.fillRect(0, FLOOR_TOP - 4, STAGE_WIDTH, 2);
  ctx.fillStyle = '#4a2e20';
  ctx.fillRect(0, bottom, STAGE_WIDTH, 6);
  ctx.fillStyle = '#1d2f4a';
  ctx.fillRect(0, bottom + 6, STAGE_WIDTH, VIEW_H - bottom - 6);
  ctx.fillStyle = '#3a2416';
  for (let x = 20; x < STAGE_WIDTH; x += 80) ctx.fillRect(x, bottom + 6, 6, VIEW_H - bottom);
  ctx.fillStyle = '#6a3f2a';
  for (let x = 0; x < STAGE_WIDTH; x += 120) {
    ctx.fillRect(x + 4, FLOOR_TOP - 16, 5, 13);
    ctx.fillRect(x + 2, FLOOR_TOP - 17, 9, 2);
  }
  return { canvas: c, factor: 1 };
}

/** Dusk harbour pier: two parallax layers behind a plank floor. */
export class Stage {
  private readonly layers: readonly Layer[];

  constructor() {
    this.layers = [drawSky(0.25), drawHarbor(0.55), drawPier()];
  }

  /** Draws in world coordinates; a layer with factor f trails the camera by (1 − f) for parallax. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const l of this.layers) {
      ctx.drawImage(l.canvas, Math.round(camX * (1 - l.factor)), Math.round(camY * (1 - l.factor)));
    }
  }
}
