import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAR_IDS } from '../src/logic';
import { ANIM_NAMES, VARIANTS, parseAtlas } from '../src/render/sprites';

const manifest: unknown = JSON.parse(readFileSync(new URL('../public/art/fighters.json', import.meta.url), 'utf8'));
const atlas = parseAtlas(manifest, CHAR_IDS);

describe('fighter atlas', () => {
  for (const id of CHAR_IDS) {
    for (let v = 0; v < VARIANTS; v++) {
      it(`${id}-${v} has frames for every action`, () => {
        const sheet = atlas.sheets[`${id}-${v}`];
        for (const anim of ANIM_NAMES) {
          expect(sheet[anim]?.length, anim).toBeGreaterThan(0);
          for (const i of sheet[anim]) {
            const f = atlas.frames[i];
            expect(f.w * f.h, `${anim} frame ${i}`).toBeGreaterThan(0);
            expect(f.ay, `${anim} anchor`).toBeLessThanOrEqual(f.h);
          }
        }
      });
    }
  }

  it('every character stands about the same height on screen', () => {
    const heights = CHAR_IDS.map((id) => atlas.frames[atlas.sheets[`${id}-0`].idle[0]].h * atlas.scale);
    for (const h of heights) expect(h).toBeGreaterThan(28);
    for (const h of heights) expect(h).toBeLessThan(48);
  });

  it('rejects a manifest missing an action', () => {
    const broken = structuredClone(manifest) as { sheets: Record<string, Record<string, number[]>> };
    delete broken.sheets[`${CHAR_IDS[0]}-0`].victory;
    expect(() => parseAtlas(broken, CHAR_IDS)).toThrow(/victory/);
  });
});
