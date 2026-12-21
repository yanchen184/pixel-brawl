import { assetUrl } from '../platform/target';
import { STAGE_IDS, type CharId, type StageId } from '../logic';
import { loadImage, loadSheets, type SpriteSheet } from './sprites';

/** One parallax layer as listed in `public/art/stages.json`. */
export interface StageLayerEntry {
  readonly src: string;
  /** Fraction of the camera movement this layer follows. */
  readonly factor: number;
  /** World y of the image's top row. */
  readonly y: number;
}

export interface StageManifest {
  /** World pixels per image pixel. */
  readonly scale: number;
  readonly layers: readonly StageLayerEntry[];
}

export interface StageLayer extends StageLayerEntry {
  readonly image: CanvasImageSource;
  readonly scale: number;
  /** Size in world pixels. */
  readonly w: number;
  readonly h: number;
}

/** Every object the props atlas must hold. */
export const PROP_NAMES = [
  'lift',
  'coil',
  'ventCold',
  'ventHot',
  'steamPuff',
  'steamColumn',
  'rock',
  'crate',
  'stick',
  'knife',
  'bun',
  'shock',
  'disc',
  'arrow',
  'orb',
  'mouse',
  'mine',
  'petal',
] as const;

export type PropName = (typeof PROP_NAMES)[number];

export interface PropFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface PropsManifest {
  readonly scale: number;
  readonly frames: Readonly<Record<PropName, PropFrame>>;
}

export interface PropsAtlas extends PropsManifest {
  readonly image: CanvasImageSource;
}

/** Everything the renderer draws from image files. */
export interface Art {
  readonly sheets: ReadonlyMap<string, SpriteSheet>;
  readonly stages: Readonly<Record<StageId, readonly StageLayer[]>>;
  readonly props: PropsAtlas;
}

export const STAGES_MANIFEST = '/art/stages.json';
export const PROPS_IMAGE = '/art/props.png';
export const PROPS_MANIFEST = '/art/props.json';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates `stages.json`; every stage needs at least one layer, ending with the floor (factor 1). */
export function parseStages(raw: unknown): Record<StageId, StageManifest> {
  if (!isObject(raw)) throw new Error('Stage manifest is not an object');
  const out = {} as Record<StageId, StageManifest>;
  for (const id of STAGE_IDS) {
    const s = raw[id];
    if (!isObject(s)) throw new Error(`Stage manifest has no ${id}`);
    if (!isNum(s.scale) || s.scale <= 0) throw new Error(`${id} scale is missing`);
    const layers = s.layers;
    if (!Array.isArray(layers) || layers.length === 0) throw new Error(`${id} has no layers`);
    for (const l of layers as unknown[]) {
      if (!isObject(l) || typeof l.src !== 'string' || !isNum(l.factor) || !isNum(l.y)) throw new Error(`${id} has a malformed layer`);
      if (l.factor < 0 || l.factor > 1) throw new Error(`${id} layer ${l.src} factor is out of range`);
    }
    if ((layers[layers.length - 1] as StageLayerEntry).factor !== 1) throw new Error(`${id} must end with the floor layer`);
    out[id] = { scale: s.scale, layers: layers as StageLayerEntry[] };
  }
  return out;
}

/** Validates `props.json`; every name in PROP_NAMES needs a non-empty frame. */
export function parseProps(raw: unknown): PropsManifest {
  if (!isObject(raw)) throw new Error('Props manifest is not an object');
  if (!isNum(raw.scale) || raw.scale <= 0) throw new Error('Props scale is missing');
  const frames = raw.frames;
  if (!isObject(frames)) throw new Error('Props frames are missing');
  for (const name of PROP_NAMES) {
    const f = frames[name];
    if (!isObject(f) || !['x', 'y', 'w', 'h'].every((k) => isNum(f[k]))) throw new Error(`Props atlas has no frame ${name}`);
    if ((f.w as number) <= 0 || (f.h as number) <= 0) throw new Error(`Props frame ${name} is empty`);
  }
  return { scale: raw.scale, frames: frames as unknown as PropsManifest['frames'] };
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(assetUrl(url));
  if (!res.ok) throw new Error(`${url} failed to load: ${res.status}`);
  return res.json();
}

async function loadStages(): Promise<Record<StageId, StageLayer[]>> {
  const manifest = parseStages(await fetchJson(STAGES_MANIFEST));
  const entries = await Promise.all(
    STAGE_IDS.map(async (id) => {
      const { scale, layers } = manifest[id];
      const loaded = await Promise.all(
        layers.map(async (l) => {
          const image = await loadImage(l.src);
          return { ...l, image, scale, w: image.width * scale, h: image.height * scale };
        }),
      );
      return [id, loaded] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<StageId, StageLayer[]>;
}

async function loadProps(): Promise<PropsAtlas> {
  const [image, raw] = await Promise.all([loadImage(PROPS_IMAGE), fetchJson(PROPS_MANIFEST)]);
  return { ...parseProps(raw), image };
}

/** Loads fighters, stage layers and the props atlas in parallel. */
export async function loadArt(ids: readonly CharId[]): Promise<Art> {
  const [sheets, stages, props] = await Promise.all([loadSheets(ids), loadStages(), loadProps()]);
  return { sheets, stages, props };
}
