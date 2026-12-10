import { EffectLayer, type EffectName } from '../effects';
import type { Fighter, GameEvent, GameState, Item, Projectile } from '../logic';
import { frameFor } from './anim';
import { drawPixelText } from './pixelText';
import type { SpriteSheet } from './sprites';
import { Stage } from './stage';
import { MAX_CAM_X, VIEW_H, VIEW_W, screenY } from './view';

export interface FighterTag {
  readonly label: string;
  readonly sheetKey: string;
}

const TEAM_COLORS = ['#ffd166', '#5ec8ff'] as const;
const CAM_EASE = 0.12;
const SHAKE_DECAY = 0.85;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Draws a game state: stage, shadows, items, fighters, projectiles and effects. */
export class Renderer {
  private readonly stage = new Stage();
  private readonly effects: EffectLayer;
  private camX: number | null = null;
  private shake = 0;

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
      case 'hit':
        this.spawnAt(e.strong ? 'hitStrong' : 'hit', e.x, e.z, e.y, e.facing < 0);
        if (e.strong) this.kick(3);
        break;
      case 'guard':
        this.spawnAt('guard', e.x, e.z, e.y, e.facing < 0);
        break;
      case 'itemHit':
        this.spawnAt('itemHit', e.x, e.z, e.y);
        this.kick(3);
        break;
      case 'land':
      case 'ko':
        this.spawnAt('knockdown', e.x, e.z, 0);
        this.kick(e.type === 'ko' ? 6 : 4);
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
      case 'cast':
      case 'over':
        break;
    }
  }

  private kick(amount: number): void {
    if (!this.reducedMotion()) this.shake = Math.max(this.shake, amount);
  }

  /** Clears effects and camera state, used when a new match starts. */
  reset(): void {
    this.effects.clear();
    this.camX = null;
    this.shake = 0;
  }

  private updateCamera(s: GameState): number {
    const alive = s.fighters.filter((f) => f.hp > 0);
    const group = alive.length > 0 ? alive : s.fighters;
    const xs = group.map((f) => f.x);
    const center = (Math.min(...xs) + Math.max(...xs)) / 2;
    const target = clamp(center - VIEW_W / 2, 0, MAX_CAM_X);
    this.camX = this.camX === null ? target : this.camX + (target - this.camX) * CAM_EASE;
    return this.camX;
  }

  render(s: GameState, dtSeconds: number): void {
    const { ctx } = this;
    for (const p of s.projectiles) this.effects.follow(`p${p.id}`, p.x, screenY(p.z, p.y));
    this.effects.update(dtSeconds);
    const camX = Math.round(this.updateCamera(s));
    const sx = this.shake > 0.5 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const sy = this.shake > 0.5 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    this.shake *= SHAKE_DECAY;

    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(sx, sy);
    this.stage.draw(ctx, camX);
    ctx.translate(-camX, 0);
    this.drawShadows(s);
    this.drawSorted(s);
    ctx.restore();
    this.effects.draw(ctx, camX - sx, -sy);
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
    ctx.drawImage(sheet.image, frame * m.frameW, row.row * m.frameH, m.frameW, m.frameH, -m.anchorX, -m.anchorY, m.frameW, m.frameH);
    ctx.restore();
    if (f.holding !== null) {
      const item = s.items.find((i) => i.id === f.holding);
      if (item) this.drawItem(item);
    }
    if (tag && f.hp > 0) this.drawLabel(tag.label, gx, gy - m.anchorY - 3, f.team);
  }

  private drawLabel(text: string, x: number, y: number, team: 0 | 1): void {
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
