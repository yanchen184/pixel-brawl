import type { CharId } from '../logic';
import { ANIMS, type AnimName } from './poses';
import { FRAME_H, FRAME_W, rasterizePose, toRgba, type BodyShape } from './raster';

export interface AnimRow {
  readonly row: number;
  readonly frames: number;
  /** Frames per second for looping rows; 0 means the renderer picks the frame from game state. */
  readonly fps: number;
}

/** Describes a sprite sheet. Any PNG laid out the same way can replace a generated sheet. */
export interface SheetManifest {
  readonly frameW: number;
  readonly frameH: number;
  /** Pixel inside a frame that sits on the fighter's ground position. */
  readonly anchorX: number;
  readonly anchorY: number;
  readonly anims: Readonly<Record<AnimName, AnimRow>>;
}

export interface SpriteSheet {
  readonly image: CanvasImageSource;
  readonly manifest: SheetManifest;
}

interface Look {
  readonly shape: BodyShape;
  /** Palettes indexed by Slot; the second palette is used when a team has a duplicate character. */
  readonly palettes: readonly (readonly string[])[];
}

const OUTLINE = '#1a1220';

const LOOKS: Readonly<Record<CharId, Look>> = {
  bram: {
    shape: { headR: 4, torso: 10, arm: 4, leg: 4, ponytail: false, band: true },
    palettes: [
      ['', OUTLINE, '#c98a5a', '#a06a44', '#3a2a22', '#d9682b', '#a94a1c', '#3d4a6b', '#2c3550', '#2a1e18', '#f2c14e', '#1a1220'],
      ['', OUTLINE, '#c98a5a', '#a06a44', '#3a2a22', '#4f8a3a', '#356428', '#5b4636', '#423226', '#2a1e18', '#e8e0c8', '#1a1220'],
    ],
  },
  suzu: {
    shape: { headR: 4, torso: 8, arm: 3, leg: 3, ponytail: true, band: false },
    palettes: [
      ['', OUTLINE, '#f1c9a5', '#d1a27e', '#2b2440', '#2fa8a0', '#1f7a75', '#f4ede1', '#c9bfae', '#463a5c', '#ef5d7a', '#1a1220'],
      ['', OUTLINE, '#f1c9a5', '#d1a27e', '#7a3b2a', '#8a5cc7', '#643f99', '#2e2b3a', '#1f1d29', '#463a5c', '#f2c14e', '#1a1220'],
    ],
  },
  eko: {
    shape: { headR: 4, torso: 7, arm: 3, leg: 3, ponytail: true, band: true },
    palettes: [
      ['', OUTLINE, '#e8c09a', '#c49a74', '#5a3a1e', '#5f8f3e', '#43692b', '#7a5a3a', '#5a4028', '#3a2a1a', '#e3d27a', '#1a1220'],
      ['', OUTLINE, '#e8c09a', '#c49a74', '#d9d3c4', '#3a6f9c', '#2a5276', '#4a4a58', '#34343f', '#2a2430', '#ef8a5d', '#1a1220'],
    ],
  },
  gunda: {
    shape: { headR: 5, torso: 12, arm: 5, leg: 5, ponytail: false, band: false },
    palettes: [
      ['', OUTLINE, '#8d5a3b', '#6c4029', '#1f1a18', '#8a2f2f', '#621f20', '#3b3b46', '#2a2a33', '#1f1a18', '#c7c7cf', '#1a1220'],
      ['', OUTLINE, '#8d5a3b', '#6c4029', '#1f1a18', '#2f6b8a', '#1f4d62', '#5b4a36', '#42352a', '#1f1a18', '#e0b84a', '#1a1220'],
    ],
  },
  tink: {
    shape: { headR: 4, torso: 7, arm: 3, leg: 3, ponytail: false, band: true },
    palettes: [
      ['', OUTLINE, '#f3d0ad', '#d4ad88', '#c4572b', '#c98a2a', '#9c661a', '#4b5563', '#353d49', '#2a2430', '#7fd1c7', '#1a1220'],
      ['', OUTLINE, '#f3d0ad', '#d4ad88', '#3d3550', '#6aa84f', '#4b7f36', '#6b5040', '#4d392e', '#2a2430', '#f2c14e', '#1a1220'],
    ],
  },
  pell: {
    shape: { headR: 4, torso: 8, arm: 3, leg: 3, ponytail: true, band: false },
    palettes: [
      ['', OUTLINE, '#f6d4bb', '#d8b097', '#7cbf5a', '#f0a3b8', '#c97a93', '#f4efe2', '#d3cbb8', '#5a7a3a', '#9be07a', '#1a1220'],
      ['', OUTLINE, '#f6d4bb', '#d8b097', '#e9d26a', '#9ad1e6', '#6aa9c2', '#4a5f3a', '#36462a', '#5a7a3a', '#f48fb1', '#1a1220'],
    ],
  },
};

/** Optional PNG overrides per character and palette variant. Leave empty to use the generated sheets. */
export const SPRITE_SOURCES: Partial<Record<`${CharId}-${number}`, string>> = {};

const ANIM_NAMES = Object.keys(ANIMS) as AnimName[];
const COLUMNS = Math.max(...ANIM_NAMES.map((n) => ANIMS[n].frames.length));

export const MANIFEST: SheetManifest = {
  frameW: FRAME_W,
  frameH: FRAME_H,
  anchorX: 16,
  anchorY: 38,
  anims: Object.fromEntries(
    ANIM_NAMES.map((name, row) => [name, { row, frames: ANIMS[name].frames.length, fps: ANIMS[name].fps }]),
  ) as Record<AnimName, AnimRow>,
};

/** Number of palette variants available for a character. */
export function variantCount(id: CharId): number {
  return LOOKS[id].palettes.length;
}

/** Draws the full sheet for one character and palette into a canvas. */
export function generateSheet(id: CharId, variant: number): HTMLCanvasElement {
  const look = LOOKS[id];
  const palette = look.palettes[variant % look.palettes.length] ?? look.palettes[0] ?? [];
  const width = COLUMNS * FRAME_W;
  const height = ANIM_NAMES.length * FRAME_H;
  const data = new Uint8ClampedArray(width * height * 4);
  const stride = width * 4;
  ANIM_NAMES.forEach((name, row) => {
    ANIMS[name].frames.forEach((pose, col) => {
      const px = rasterizePose(pose, look.shape);
      toRgba(px, palette, data, row * FRAME_H * stride + col * FRAME_W * 4, stride);
    });
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Sprite sheet failed to load: ${url}`));
    img.src = url;
  });
}

/** Loads every sheet: a PNG from SPRITE_SOURCES when listed, otherwise the generated one. */
export async function loadSheets(ids: readonly CharId[]): Promise<Map<string, SpriteSheet>> {
  const sheets = new Map<string, SpriteSheet>();
  for (const id of ids) {
    for (let v = 0; v < variantCount(id); v++) {
      const key = `${id}-${v}` as const;
      const url = SPRITE_SOURCES[key];
      const image = url ? await loadImage(url) : generateSheet(id, v);
      sheets.set(key, { image, manifest: MANIFEST });
    }
  }
  return sheets;
}
