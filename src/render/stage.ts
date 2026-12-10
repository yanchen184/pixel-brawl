import { DEPTH, STAGE_WIDTH, STAGES, ferryX, hazardPhase, type StageId } from '../logic';
import { FLOOR_TOP, VIEW_H, VIEW_W } from './view';

interface Layer {
  readonly canvas: HTMLCanvasElement;
  /** Fraction of the camera movement this layer follows. */
  readonly factor: number;
}

const DUSK = ['#2b1d3f', '#57305a', '#a24f5e', '#e9875a', '#f6c376'];
const STORM = ['#141a2e', '#1f2a44', '#2f3f5c', '#4d6079', '#7b8ea3'];
const FURNACE = ['#1a0f12', '#2a1418', '#3d1b1c', '#5a2620', '#7a3524'];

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

function drawSky(factor: number, sky: readonly string[], sun: string, ridge: string): Layer {
  const w = layerWidth(factor);
  const [c, ctx] = makeCanvas(w, VIEW_H);
  const band = Math.ceil(FLOOR_TOP / sky.length);
  sky.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, i * band, w, band);
  });
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(Math.round(w * 0.62), 118, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ridge;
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

function drawCliffBack(factor: number): Layer {
  const w = layerWidth(factor);
  const [c, ctx] = makeCanvas(w, VIEW_H);
  for (let x = 0; x < w; x += 40) {
    const h = 40 + Math.round(hash(x + 5) * 50);
    ctx.fillStyle = '#26324a';
    ctx.fillRect(x, 150 - h, 40, h + 20);
    ctx.fillStyle = '#34445f';
    ctx.fillRect(x, 150 - h, 40, 3);
  }
  ctx.fillStyle = '#0d1220';
  ctx.fillRect(0, 150, w, FLOOR_TOP - 150);
  return { canvas: c, factor };
}

/** Rock ledges on the floor spans, a dark chasm everywhere else. */
function drawCliff(): Layer {
  const [c, ctx] = makeCanvas(STAGE_WIDTH, VIEW_H);
  const top = FLOOR_TOP - 4;
  const bottom = FLOOR_TOP + DEPTH;
  const chasm = ctx.createLinearGradient(0, top, 0, VIEW_H);
  chasm.addColorStop(0, '#0b0f1c');
  chasm.addColorStop(1, '#020308');
  ctx.fillStyle = chasm;
  ctx.fillRect(0, top, STAGE_WIDTH, VIEW_H - top);
  for (const [a, b] of STAGES.cliff.floor) {
    ctx.fillStyle = '#5f5a52';
    ctx.fillRect(a, top, b - a, DEPTH + 4);
    for (let y = top; y < bottom; y += 9) {
      ctx.fillStyle = '#4b4741';
      for (let x = a + ((y * 7) % 23); x < b - 6; x += 23) ctx.fillRect(x, y + 3, 6, 2);
    }
    ctx.fillStyle = '#7d776c';
    ctx.fillRect(a, top, b - a, 2);
    ctx.fillStyle = '#3a3631';
    ctx.fillRect(a, bottom, b - a, VIEW_H - bottom);
    for (let x = a; x < b; x += 5) ctx.fillRect(x, bottom + Math.round(hash(x) * 30), 5, 40);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(a, top, 2, DEPTH + 4);
    ctx.fillRect(b - 2, top, 2, DEPTH + 4);
  }
  return { canvas: c, factor: 1 };
}

function drawFoundryBack(factor: number): Layer {
  const w = layerWidth(factor);
  const [c, ctx] = makeCanvas(w, VIEW_H);
  for (let x = 10; x < w; x += 110) {
    ctx.fillStyle = '#2b1a1c';
    ctx.fillRect(x, 40, 14, 120);
    ctx.fillRect(x + 40, 70, 46, 90);
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(x + 50, 110, 26, 6);
  }
  ctx.fillStyle = '#20151a';
  ctx.fillRect(0, 150, w, FLOOR_TOP - 150);
  return { canvas: c, factor };
}

function drawFoundry(): Layer {
  const [c, ctx] = makeCanvas(STAGE_WIDTH, VIEW_H);
  const top = FLOOR_TOP - 4;
  const bottom = FLOOR_TOP + DEPTH;
  ctx.fillStyle = '#4a4650';
  ctx.fillRect(0, top, STAGE_WIDTH, DEPTH + 4);
  ctx.fillStyle = '#3a3640';
  for (let y = top; y < bottom; y += 12) ctx.fillRect(0, y, STAGE_WIDTH, 1);
  for (let x = 0; x < STAGE_WIDTH; x += 32) ctx.fillRect(x, top, 1, DEPTH + 4);
  ctx.fillStyle = '#6a6672';
  ctx.fillRect(0, top, STAGE_WIDTH, 2);
  ctx.fillStyle = '#211c24';
  ctx.fillRect(0, bottom, STAGE_WIDTH, VIEW_H - bottom);
  for (const h of STAGES.foundry.hazards) {
    ctx.fillStyle = '#1b1719';
    ctx.fillRect(h.x0, top + 4, h.x1 - h.x0, DEPTH - 4);
    ctx.fillStyle = '#2d2629';
    for (let y = top + 8; y < bottom - 2; y += 6) ctx.fillRect(h.x0 + 3, y, h.x1 - h.x0 - 6, 2);
  }
  return { canvas: c, factor: 1 };
}

const BUILD: Readonly<Record<StageId, () => readonly Layer[]>> = {
  pier: () => [drawSky(0.25, DUSK, '#fde5a6', '#3a2747'), drawHarbor(0.55), drawPier()],
  cliff: () => [drawSky(0.2, STORM, '#c8d3e6', '#1b2236'), drawCliffBack(0.5), drawCliff()],
  foundry: () => [drawSky(0.2, FURNACE, '#ff9b54', '#1a0d10'), drawFoundryBack(0.5), drawFoundry()],
};

/** Hazard glow per phase: idle shows nothing, warn blinks amber, active shows steam. */
const VENT_WARN = '#ffb000';
const VENT_STEAM = ['#ffffff', '#ffe2c4', '#ffb38a'] as const;

/** One stage's scenery: parallax layers plus the moving ferry and vent states. */
export class Stage {
  private readonly layers: readonly Layer[];

  constructor(readonly id: StageId) {
    this.layers = BUILD[id]();
  }

  /** Draws in world coordinates; a layer with factor f trails the camera by (1 − f) for parallax. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, tick: number): void {
    for (const l of this.layers) {
      ctx.drawImage(l.canvas, Math.round(camX * (1 - l.factor)), Math.round(camY * (1 - l.factor)));
    }
    this.drawFerry(ctx, tick);
    this.drawVents(ctx, tick);
  }

  private drawFerry(ctx: CanvasRenderingContext2D, tick: number): void {
    const f = STAGES[this.id].ferry;
    if (!f) return;
    const x = Math.round(ferryX(f, tick));
    const top = FLOOR_TOP - 4;
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(f.x0, top - 40, f.x1 - f.x0, 2);
    ctx.fillRect(x + 6, top - 40, 1, 40);
    ctx.fillRect(x + f.width - 7, top - 40, 1, 40);
    ctx.fillStyle = '#9a6a3e';
    ctx.fillRect(x, top, f.width, DEPTH + 4);
    ctx.fillStyle = '#6e4826';
    for (let px = x + 10; px < x + f.width; px += 10) ctx.fillRect(px, top, 1, DEPTH + 4);
    ctx.fillStyle = '#c08a52';
    ctx.fillRect(x, top, f.width, 2);
    ctx.fillStyle = '#4a2e1a';
    ctx.fillRect(x, top + DEPTH + 4, f.width, 4);
  }

  private drawVents(ctx: CanvasRenderingContext2D, tick: number): void {
    const top = FLOOR_TOP - 4;
    for (const h of STAGES[this.id].hazards) {
      const phase = hazardPhase(h, tick);
      if (phase === 'warn') {
        if (Math.floor(tick / 8) % 2 === 0) {
          ctx.fillStyle = VENT_WARN;
          ctx.fillRect(h.x0, top + 2, h.x1 - h.x0, 2);
          ctx.fillRect(h.x0, top + DEPTH, h.x1 - h.x0, 2);
          ctx.fillRect(h.x0, top + 2, 2, DEPTH);
          ctx.fillRect(h.x1 - 2, top + 2, 2, DEPTH);
        }
      } else if (phase === 'active') {
        for (let i = 0; i < 18; i += 1) {
          const px = h.x0 + 4 + Math.round(hash(i + tick * 0.01) * (h.x1 - h.x0 - 10));
          const rise = ((tick * 3 + i * 17) % 60) + 4;
          ctx.fillStyle = VENT_STEAM[i % VENT_STEAM.length];
          ctx.fillRect(px, top + 10 + Math.round(hash(i * 3) * (DEPTH - 14)) - rise, 4, 4);
        }
        ctx.fillStyle = 'rgba(255, 90, 40, 0.35)';
        ctx.fillRect(h.x0, top + 4, h.x1 - h.x0, DEPTH - 4);
      }
    }
  }
}
