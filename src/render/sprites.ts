import { assetUrl } from '../platform/target';
import type { CharId } from '../logic';

/** Every animation a fighter sheet must provide. */
export const ANIM_NAMES = [
  'idle',
  'walk',
  'run',
  'jump',
  'guard',
  'hurt',
  'fall',
  'punchA',
  'punchB',
  'kick',
  'dash',
  'airKick',
  'down',
  'getup',
  'pickup',
  'carry',
  'carryWalk',
  'throw',
  'spForward',
  'spUp',
  'spDown',
  'victory',
] as const;

export type AnimName = (typeof ANIM_NAMES)[number];

/** One packed frame in the atlas. (ax, ay) is the pixel that sits on the fighter's ground position. */
export interface AtlasFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly ax: number;
  readonly ay: number;
}

/** The parsed `public/art/fighters.json`. */
export interface AtlasManifest {
  /** World pixels per atlas pixel. */
  readonly scale: number;
  /** Frames per second of looping animations; missing or 0 means the frame comes from game state. */
  readonly fps: Readonly<Partial<Record<AnimName, number>>>;
  readonly frames: readonly AtlasFrame[];
  /** Keyed by `<charId>-<variant>`; each animation lists frame indices. */
  readonly sheets: Readonly<Record<string, Readonly<Record<AnimName, readonly number[]>>>>;
}

export interface SpriteSheet {
  readonly image: CanvasImageSource;
  readonly scale: number;
  readonly fps: AtlasManifest['fps'];
  readonly frames: readonly AtlasFrame[];
  readonly anims: Readonly<Record<AnimName, readonly number[]>>;
}

export const ATLAS_IMAGE = '/art/fighters.png';
export const ATLAS_MANIFEST = '/art/fighters.json';
export const VARIANTS = 2;

/** Number of colour variants available for a character. */
export function variantCount(_id: CharId): number {
  return VARIANTS;
}

const isFrame = (f: unknown): f is AtlasFrame =>
  typeof f === 'object' && f !== null && ['x', 'y', 'w', 'h', 'ax', 'ay'].every((k) => Number.isFinite((f as Record<string, unknown>)[k]));

/** Validates the atlas manifest; throws with the first problem found. */
export function parseAtlas(raw: unknown, ids: readonly CharId[]): AtlasManifest {
  if (typeof raw !== 'object' || raw === null) throw new Error('Atlas manifest is not an object');
  const m = raw as Partial<AtlasManifest>;
  if (typeof m.scale !== 'number' || m.scale <= 0) throw new Error('Atlas scale is missing');
  if (!Array.isArray(m.frames) || !m.frames.every(isFrame)) throw new Error('Atlas frames are malformed');
  const frameCount = m.frames.length;
  for (const id of ids) {
    for (let v = 0; v < VARIANTS; v++) {
      const sheet = m.sheets?.[`${id}-${v}`];
      if (!sheet) throw new Error(`Atlas has no sheet ${id}-${v}`);
      for (const anim of ANIM_NAMES) {
        const list = sheet[anim];
        if (!Array.isArray(list) || list.length === 0) throw new Error(`${id}-${v} has no frames for ${anim}`);
        if (list.some((i) => !Number.isInteger(i) || i < 0 || i >= frameCount)) throw new Error(`${id}-${v} ${anim} points past the atlas`);
      }
    }
  }
  return { scale: m.scale, fps: m.fps ?? {}, frames: m.frames, sheets: m.sheets ?? {} };
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image failed to load: ${url}`));
    img.src = assetUrl(url);
  });
}

/** Loads the fighter atlas and returns one sheet per `<charId>-<variant>`. */
export async function loadSheets(ids: readonly CharId[]): Promise<Map<string, SpriteSheet>> {
  const [image, res] = await Promise.all([loadImage(ATLAS_IMAGE), fetch(assetUrl(ATLAS_MANIFEST))]);
  if (!res.ok) throw new Error(`Fighter atlas manifest failed to load: ${res.status}`);
  const atlas = parseAtlas(await res.json(), ids);
  const sheets = new Map<string, SpriteSheet>();
  for (const [key, anims] of Object.entries(atlas.sheets)) {
    sheets.set(key, { image, scale: atlas.scale, fps: atlas.fps, frames: atlas.frames, anims });
  }
  return sheets;
}
