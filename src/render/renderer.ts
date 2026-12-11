import { EffectLayer, type EffectName } from '../effects';
import { ITEM_DEFS, type Fighter, type GameEvent, type GameState, type Item, type Projectile, type ProjectileKind, type StageId, type Team } from '../logic';
import { frameFor } from './anim';
import { easeCamera, frameFighters, type CameraView } from './camera';
import { drawPixelText } from './pixelText';
import { Popups } from './popups';
import type { Art, PropName } from './art';
import type { AtlasFrame, SpriteSheet } from './sprites';
import { Stage } from './stage';
import { RES, VIEW_H, VIEW_W, screenY } from './view';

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
const POPUP = { light: '#fff3b0', strong: '#ffb347', special: '#ff5ad1', guard: '#7ae6ff', ko: '#ff4d4d', heal: '#7ee081', hazard: '#ff7a3d' } as const;
/** Projectile kinds that leave a PixelFX trail behind the sprite. */
const TRAILS: ReadonlySet<ProjectileKind> = new Set(['shock', 'disc', 'orb', 'petal']);
/** Projectile kinds that spin while flying. */
const SPINS: ReadonlySet<ProjectileKind> = new Set(['disc', 'petal']);

/** Draws a game state: stage, shadows, items, fighters, projectiles and effects. */
export class Renderer {
  private stage: Stage | null = null;
  private readonly effects: EffectLayer;
  private readonly popups = new Popups();
  private readonly tint: HTMLCanvasElement = document.createElement('canvas');
  private cam: CameraView | null = null;
  private shake = 0;
  private shakeTick = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly art: Art,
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
        if (p && TRAILS.has(p.kind)) this.spawnAt(p.kind === 'shock' ? 'waveShock' : 'waveDisc', p.x, p.z, p.y, p.vx < 0, `p${p.id}`);
        break;
      }
      case 'projectileEnd':
        this.effects.end(`p${e.id}`);
        this.spawnAt('waveEnd', e.x, e.z, e.y);
        break;
      case 'heal':
        this.spawnAt('pickup', e.x, e.z, e.y + 10);
        this.popups.add({ text: `+${e.amount}`, x: e.x, y: screenY(e.z, e.y) - 34, color: POPUP.heal, px: 2 });
        break;
      case 'swing':
        break;
      case 'hazard':
        this.spawnAt('hitStrong', e.x, e.z, e.y);
        this.popups.add({ text: 'HOT!', x: e.x, y: screenY(e.z, e.y) - 36, color: POPUP.hazard, px: 1 });
        this.kick(SHAKE.strong);
        break;
      case 'ringout':
        this.popups.add({ text: 'FALL!', x: e.x, y: screenY(e.z, 0) - 40, color: POPUP.ko, px: 2 });
        this.kick(SHAKE.strong);
        break;
      case 'weaponBreak':
        this.spawnAt('itemHit', e.x, e.z, e.y);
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
    ctx.fillRect(0, 0, VIEW_W * RES, VIEW_H * RES);
    const world = (): void => ctx.setTransform(z * RES, 0, 0, z * RES, ox * RES, oy * RES);
    world();
    this.stageFor(s.stage).draw(ctx, cam.x, cam.y, VIEW_W / z, s.tick);
    this.drawShadows(s);
    this.drawSorted(s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.effects.draw(ctx, cam.x, cam.y, z * RES, sx * RES, sy * RES);
    world();
    this.popups.draw(ctx);
    ctx.restore();
  }

  private stageFor(id: StageId): Stage {
    if (this.stage?.id !== id) this.stage = new Stage(id, this.art.stages[id], this.art.props);
    return this.stage;
  }

  private drawShadows(s: GameState): void {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(20, 10, 20, 0.35)';
    for (const f of s.fighters) {
      if (f.y < 0) continue;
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
    const sheet = tag ? this.art.sheets.get(tag.sheetKey) : undefined;
    if (!sheet) return;
    const held = f.holding === null ? undefined : s.items.find((i) => i.id === f.holding);
    const carrying = held !== undefined && ITEM_DEFS[held.kind].use === 'throw';
    const won = s.phase === 'over' && s.winner === f.team;
    const { anim, frame } = frameFor(f, sheet, { carrying, won });
    const list = sheet.anims[anim];
    const fr = sheet.frames[list[Math.min(frame, list.length - 1)]];
    const k = sheet.scale;
    const gx = Math.round(f.x);
    const gy = Math.round(screenY(f.z, f.y));
    const top = gy - fr.ay * k;
    const blink = f.invuln > 0 && Math.floor(f.invuln / 3) % 2 === 0;
    const { ctx } = this;
    ctx.save();
    if (blink || f.action === 'ko') ctx.globalAlpha = f.action === 'ko' ? 0.6 : 0.45;
    ctx.translate(gx, gy);
    ctx.scale(f.facing * k, k);
    if (f.freeze > 0 && HURT_FLASH.has(f.action)) {
      ctx.drawImage(this.whiteFrame(sheet, fr), 0, 0, fr.w, fr.h, -fr.ax, -fr.ay, fr.w, fr.h);
    } else {
      ctx.drawImage(sheet.image, fr.x, fr.y, fr.w, fr.h, -fr.ax, -fr.ay, fr.w, fr.h);
    }
    ctx.restore();
    if (held) this.drawHeld(held, f, gx, top, carrying);
    if (tag && f.hp > 0) this.drawLabel(tag.label, gx, Math.round(top) - 3, f.team);
  }

  /** A carried throwable sits on the raised hands; a weapon sits at the front hand. */
  private drawHeld(item: Item, f: Fighter, gx: number, top: number, carrying: boolean): void {
    const at = carrying
      ? { ...item, x: gx, y: 0, z: 0 }
      : { ...item, x: gx + f.facing * 10, y: 0, z: 0 };
    const y = carrying ? top + 4 : top + 22;
    this.drawItemAt(at, y, f.facing < 0);
  }

  /** One sprite frame painted solid white, used for the hit flash. */
  private whiteFrame(sheet: SpriteSheet, fr: AtlasFrame): HTMLCanvasElement {
    const c = this.tint;
    if (c.width !== fr.w || c.height !== fr.h) {
      c.width = fr.w;
      c.height = fr.h;
    }
    const t = c.getContext('2d');
    if (!t) return c;
    t.globalCompositeOperation = 'copy';
    t.drawImage(sheet.image, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
    t.globalCompositeOperation = 'source-atop';
    t.fillStyle = '#ffffff';
    t.fillRect(0, 0, fr.w, fr.h);
    t.globalCompositeOperation = 'source-over';
    return c;
  }

  private drawLabel(text: string, x: number, y: number, team: Team): void {
    drawPixelText(this.ctx, text, x, y, TEAM_COLORS[team]);
  }

  private drawItem(i: Item): void {
    this.drawItemAt(i, screenY(i.z, i.y));
  }

  /** Draws a props-atlas frame at world size with its centre at x and its bottom at `bottom`. */
  private drawProp(name: PropName, x: number, bottom: number, flip: boolean, angle = 0): void {
    const { ctx } = this;
    const { image, scale, frames } = this.art.props;
    const f = frames[name];
    const w = f.w * scale;
    const h = f.h * scale;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(bottom - h / 2));
    if (angle) ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, f.x, f.y, f.w, f.h, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  /** Draws an item with its bottom centre at (i.x, screen y). */
  private drawItemAt(i: Item, screenBottom: number, flip = false): void {
    this.drawProp(i.kind, i.x, screenBottom, flip);
  }

  private drawProjectileCore(p: Projectile): void {
    const { ctx } = this;
    const h = this.art.props.frames[p.kind].h * this.art.props.scale;
    const unarmed = p.kind === 'mine' && p.arm > 0 && Math.floor(p.arm / 6) % 2 === 1;
    const angle = SPINS.has(p.kind) ? (p.x / 6) % (Math.PI * 2) : 0;
    if (unarmed) ctx.globalAlpha = 0.45;
    this.drawProp(p.kind, p.x, screenY(p.z, p.y) + h / 2, p.vx < 0, angle);
    ctx.globalAlpha = 1;
  }
}
