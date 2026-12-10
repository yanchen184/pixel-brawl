import { EffectLayer, type EffectName } from '../effects';
import type { Fighter, GameEvent, GameState, Item, Projectile, Team } from '../logic';
import { frameFor } from './anim';
import { easeCamera, frameFighters, type CameraView } from './camera';
import { drawPixelText } from './pixelText';
import { Popups } from './popups';
import type { SpriteSheet } from './sprites';
import { Stage } from './stage';
import { VIEW_H, VIEW_W, screenY } from './view';

export interface FighterTag {
  readonly label: string;
  readonly sheetKey: string;
}

const TEAM_COLORS = ['#ffd166', '#5ec8ff', '#ff6b6b', '#7ee081'] as const;
const SHAKE_DECAY = 0.85;
/** Shake strength, in screen pixels, per event. Light hits do not shake. */
const SHAKE = { strong: 4, item: 3, land: 3, special: 6, ko: 8 } as const;
/** Shake is scaled by this under reduced motion instead of switched off. */
const REDUCED_SHAKE = 0.3;
const HURT_FLASH: ReadonlySet<Fighter['action']> = new Set(['hurt', 'fall', 'guardStun']);
const POPUP = { light: '#fff3b0', strong: '#ffb347', special: '#ff5ad1', guard: '#7ae6ff', ko: '#ff4d4d' } as const;

/** Draws a game state: stage, shadows, items, fighters, projectiles and effects. */
export class Renderer {
  private readonly stage = new Stage();
  private readonly effects: EffectLayer;
  private readonly popups = new Popups();
  private readonly tint: HTMLCanvasElement = document.createElement('canvas');
  private cam: CameraView | null = null;
  private shake = 0;
  private shakeTick = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly sheets: ReadonlyMap<string, SpriteSheet>,
    private readonly tags: ReadonlyMap<number, FighterTag>,
    private readonly reducedMotion: () => boolean,
  ) {
    this.effects = new EffectLayer(VIEW_W, VIEW_H, reducedMotion);
  }

  /** Turns one tick's game events into effects. Call after every `step`. */
  handleEvents(events: readonly GameEvent[], s: GameState): void {
    for (const e of events) this.handleEvent(e, s);
  }

  private spawnAt(name: EffectName, x: number, z: number, y: number, flip = false, key?: string): void {
    this.effects.spawn(name, { x, y: screenY(z, y), flip, seed: Math.round(x * 31 + z * 7), key });
  }

  private handleEvent(e: GameEvent, s: GameState): void {
    switch (e.type) {
      case 'hit': {
        const name = e.special ? 'hitSpecial' : e.strong ? 'hitStrong' : 'hit';
        this.spawnAt(name, e.x, e.z, e.y, e.facing < 0);
        const color = e.special ? POPUP.special : e.strong ? POPUP.strong : POPUP.light;
        const top = screenY(e.z, e.y) - 30;
        this.popups.add({ text: String(e.damage), x: e.x, y: top, color, px: e.strong || e.special ? 2 : 1 });
        if (e.strong || e.special) {
          // The cast event already shows "SPECIAL!", so a special hit only adds its damage number.
          if (!e.special) this.popups.add({ text: 'SMASH!', x: e.x, y: top - 14, color, px: 1 });
          this.kick(e.special ? SHAKE.special : SHAKE.strong);
        }
        break;
      }
      case 'guard':
        this.spawnAt('guard', e.x, e.z, e.y, e.facing < 0);
        this.popups.add({ text: 'GUARD', x: e.x, y: screenY(e.z, e.y) - 30, color: POPUP.guard, px: 1 });
        break;
      case 'itemHit':
        this.spawnAt('itemHit', e.x, e.z, e.y);
        this.kick(SHAKE.item);
        break;
      case 'land':
        this.spawnAt('knockdown', e.x, e.z, 0);
        this.kick(SHAKE.land);
        break;
      case 'ko':
        this.spawnAt('knockdown', e.x, e.z, 0);
        this.popups.add({ text: 'KO!', x: e.x, y: screenY(e.z, 0) - 44, color: POPUP.ko, px: 3 });
        this.kick(SHAKE.ko);
        break;
      case 'cast':
        this.spawnAt('pickup', e.x, e.z, e.y + 16);
        this.popups.add({ text: 'SPECIAL!', x: e.x, y: screenY(e.z, e.y) - 46, color: POPUP.special, px: 1 });
        break;
      case 'pickup':
        this.spawnAt('pickup', e.x, e.z, e.y);
        break;
      case 'itemSpawn': {
        const item = s.items.find((i) => i.id === e.id);
        if (item) this.spawnAt('spawn', item.x, item.z, 0);
        break;
      }
      case 'projectile': {
        const p = s.projectiles.find((q) => q.id === e.id);
        if (p) this.spawnAt(p.kind === 'shock' ? 'waveShock' : 'waveDisc', p.x, p.z, p.y, p.vx < 0, `p${p.id}`);
        break;
      }
      case 'projectileEnd':
        this.effects.end(`p${e.id}`);
        this.spawnAt('waveEnd', e.x, e.z, e.y);
        break;
      case 'over':
        break;
    }
  }

  private kick(amount: number): void {
    this.shake = Math.max(this.shake, amount * (this.reducedMotion() ? REDUCED_SHAKE : 1));
  }

  /** Deterministic shake offset; no randomness so replays and screenshots repeat. */
  private shakeOffset(): { sx: number; sy: number } {
    if (this.shake < 0.5) return { sx: 0, sy: 0 };
    this.shakeTick += 1;
    const t = this.shakeTick;
    return { sx: Math.round(Math.sin(t * 2.1) * this.shake), sy: Math.round(Math.cos(t * 2.9) * this.shake * 0.6) };
  }

  /** Clears effects and camera state, used when a new match starts. */
  reset(): void {
    this.effects.clear();
    this.popups.clear();
    this.cam = null;
    this.shake = 0;
  }

  /** The current camera, for tests and screenshots. */
  get camera(): CameraView | null {
    return this.cam;
  }

  render(s: GameState, dtSeconds: number): void {
    const { ctx } = this;
    for (const p of s.projectiles) this.effects.follow(`p${p.id}`, p.x, screenY(p.z, p.y));
    this.effects.update(dtSeconds);
    this.popups.update(dtSeconds);
    const cam = easeCamera(this.cam, frameFighters(s));
    this.cam = cam;
    const { sx, sy } = this.shakeOffset();
    this.shake *= SHAKE_DECAY;
    const z = cam.zoom;
    const ox = -Math.round(cam.x * z) + sx;
    const oy = -Math.round(cam.y * z) + sy;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#120c1c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.setTransform(z, 0, 0, z, ox, oy);
    this.stage.draw(ctx, cam.x, cam.y);
    this.drawShadows(s);
    this.drawSorted(s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.effects.draw(ctx, cam.x, cam.y, z, sx, sy);
    ctx.setTransform(z, 0, 0, z, ox, oy);
    this.popups.draw(ctx);
    ctx.restore();
  }

  private drawShadows(s: GameState): void {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(20, 10, 20, 0.35)';
    for (const f of s.fighters) {
      const w = Math.max(6, 12 - f.y / 8);
      ctx.fillRect(Math.round(f.x - w / 2), Math.round(screenY(f.z, 0)) - 1, Math.round(w), 3);
      ctx.fillStyle = TEAM_COLORS[f.team];
      ctx.fillRect(Math.round(f.x - w / 2), Math.round(screenY(f.z, 0)) + 2, Math.round(w), 1);
      ctx.fillStyle = 'rgba(20, 10, 20, 0.35)';
    }
    for (const i of s.items) {
      if (i.state === 'held') continue;
      ctx.fillRect(Math.round(i.x - 4), Math.round(screenY(i.z, 0)) - 1, 8, 2);
    }
  }

  private drawSorted(s: GameState): void {
    type Entry = { z: number; draw: () => void };
    const entries: Entry[] = [
      ...s.items.filter((i) => i.state !== 'held').map((i) => ({ z: i.z, draw: () => this.drawItem(i) })),
      ...s.fighters.map((f) => ({ z: f.z + 0.1, draw: () => this.drawFighter(f, s) })),
      ...s.projectiles.map((p) => ({ z: p.z + 0.2, draw: () => this.drawProjectileCore(p) })),
    ];
    entries.sort((a, b) => a.z - b.z);
    for (const e of entries) e.draw();
  }

  private drawFighter(f: Fighter, s: GameState): void {
    const tag = this.tags.get(f.id);
    const sheet = tag ? this.sheets.get(tag.sheetKey) : undefined;
    if (!sheet) return;
    const { manifest: m } = sheet;
    const blink = f.invuln > 0 && Math.floor(f.invuln / 3) % 2 === 0;
    const { anim, frame } = frameFor(f, m);
    const row = m.anims[anim];
    const gx = Math.round(f.x);
    const gy = Math.round(screenY(f.z, f.y));
    const { ctx } = this;
    ctx.save();
    if (blink || f.action === 'ko') ctx.globalAlpha = f.action === 'ko' ? 0.6 : 0.45;
    ctx.translate(gx, gy);
    ctx.scale(f.facing, 1);
    const flash = f.freeze > 0 && HURT_FLASH.has(f.action);
    const src = flash ? this.whiteFrame(sheet, frame, row.row) : sheet.image;
    const sxp = flash ? 0 : frame * m.frameW;
    const syp = flash ? 0 : row.row * m.frameH;
    ctx.drawImage(src, sxp, syp, m.frameW, m.frameH, -m.anchorX, -m.anchorY, m.frameW, m.frameH);
    ctx.restore();
    if (f.holding !== null) {
      const item = s.items.find((i) => i.id === f.holding);
      if (item) this.drawItem(item);
    }
    if (tag && f.hp > 0) this.drawLabel(tag.label, gx, gy - m.anchorY - 3, f.team);
  }

  /** One sprite frame painted solid white, used for the hit flash. */
  private whiteFrame(sheet: SpriteSheet, frame: number, row: number): HTMLCanvasElement {
    const { frameW: w, frameH: h } = sheet.manifest;
    const c = this.tint;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const t = c.getContext('2d');
    if (!t) return c;
    t.globalCompositeOperation = 'copy';
    t.drawImage(sheet.image, frame * w, row * h, w, h, 0, 0, w, h);
    t.globalCompositeOperation = 'source-atop';
    t.fillStyle = '#ffffff';
    t.fillRect(0, 0, w, h);
    t.globalCompositeOperation = 'source-over';
    return c;
  }

  private drawLabel(text: string, x: number, y: number, team: Team): void {
    drawPixelText(this.ctx, text, x, y, TEAM_COLORS[team]);
  }

  private drawItem(i: Item): void {
    const { ctx } = this;
    const x = Math.round(i.x);
    const y = Math.round(screenY(i.z, i.y));
    ctx.fillStyle = '#1a1220';
    if (i.kind === 'rock') {
      ctx.fillRect(x - 5, y - 8, 10, 8);
      ctx.fillStyle = '#8d8a96';
      ctx.fillRect(x - 4, y - 7, 8, 6);
      ctx.fillStyle = '#b9b6c2';
      ctx.fillRect(x - 3, y - 7, 3, 2);
      return;
    }
    ctx.fillRect(x - 7, y - 13, 14, 13);
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(x - 6, y - 12, 12, 11);
    ctx.fillStyle = '#7a4f28';
    ctx.fillRect(x - 6, y - 7, 12, 1);
    ctx.fillRect(x - 1, y - 12, 1, 11);
  }

  private drawProjectileCore(p: Projectile): void {
    const { ctx } = this;
    ctx.fillStyle = p.kind === 'shock' ? '#ffd28a' : '#c8fff4';
    ctx.fillRect(Math.round(p.x) - 2, Math.round(screenY(p.z, p.y)) - 2, 4, 4);
  }
}
