import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../src/logic';
import { PROP_NAMES, parseProps, parseStages } from '../src/render/art';

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(`../public${path}`, import.meta.url), 'utf8'));

const stagesRaw = read('/art/stages.json');
const propsRaw = read('/art/props.json');

describe('stage art manifest', () => {
  const stages = parseStages(stagesRaw);

  for (const id of STAGE_IDS) {
    it(`${id} has far-to-near layers whose images exist`, () => {
      const { layers } = stages[id];
      expect(layers.length).toBeGreaterThanOrEqual(3);
      const factors = layers.map((l) => l.factor);
      expect(factors).toEqual([...factors].sort((a, b) => a - b));
      for (const l of layers) expect(existsSync(new URL(`../public${l.src}`, import.meta.url)), l.src).toBe(true);
    });
  }

  it('rejects a manifest whose nearest layer is not at factor 1', () => {
    const broken = structuredClone(stagesRaw) as Record<string, { layers: { factor: number }[] }>;
    const layers = broken[STAGE_IDS[0]].layers;
    layers[layers.length - 1].factor = 0.9;
    expect(() => parseStages(broken)).toThrow();
  });
});

describe('props atlas manifest', () => {
  const props = parseProps(propsRaw);

  it('has a non-empty frame for every prop and item', () => {
    for (const name of PROP_NAMES) {
      const f = props.frames[name];
      expect(f.w * f.h, name).toBeGreaterThan(0);
    }
  });

  it('keeps items small enough to read as held objects', () => {
    for (const name of ['rock', 'knife', 'bun', 'disc', 'arrow'] as const) {
      const f = props.frames[name];
      expect(f.w * props.scale, name).toBeLessThanOrEqual(24);
    }
  });

  it('rejects a manifest missing a prop', () => {
    const broken = structuredClone(propsRaw) as { frames: Record<string, unknown> };
    delete broken.frames.lift;
    expect(() => parseProps(broken)).toThrow(/lift/);
  });
});

describe('effect colours', () => {
  it('every PixelFX ramp colour comes from the Codex palette', async () => {
    const { EFFECT_COLORS } = await import('../src/effects/catalog');
    const palette = new Set((read('/art/palette.json') as string[]).map((c) => c.toLowerCase()));
    const outside = EFFECT_COLORS.filter((c) => !palette.has(c.toLowerCase()));
    expect(outside).toEqual([]);
  });
});
