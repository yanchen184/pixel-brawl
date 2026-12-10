import { expect, test, type Page } from '@playwright/test';

const DIR = 'docs/screenshots/feel';
const SPRITE_H = 38;
const FLOOR_TOP = 168;
const VIEW_H = 270;

interface Framing {
  readonly heightRatio: number;
  readonly headTop: number;
  readonly hudBottom: number;
}

/** Fighter height as a share of the canvas, and the highest head versus the HUD bottom, in CSS pixels. */
async function framing(page: Page): Promise<Framing> {
  return page.evaluate(
    ({ spriteH, floorTop, viewH }) => {
      const s = window.__brawl?.state();
      const cam = window.__brawl?.camera();
      if (!s || !cam) throw new Error('no match running');
      const canvas = document.querySelector('#screen')!.getBoundingClientRect();
      const scale = canvas.height / viewH;
      const heads = s.fighters.filter((f) => f.hp > 0).map((f) => floorTop + f.z - f.y - spriteH);
      const headTop = canvas.top + (Math.min(...heads) - cam.y) * cam.zoom * scale;
      const hudCards = [...document.querySelectorAll<HTMLElement>('.hud-card')].map((el) => el.getBoundingClientRect().bottom);
      return { heightRatio: (spriteH * cam.zoom) / viewH, headTop, hudBottom: Math.max(0, ...hudCards) };
    },
    { spriteH: SPRITE_H, floorTop: FLOOR_TOP, viewH: VIEW_H },
  );
}

const waitFor = (page: Page, fn: string): Promise<unknown> =>
  page.waitForFunction(fn, null, { timeout: 60_000, polling: 'raf' });

test('feel screenshots: hits, shake, launch, special hint, framing', async ({ page }, info) => {
  const tag = info.project.name;

  await page.goto('/?test=1&seed=7');
  await page.getByTestId('title-start').click();
  await expect(page.getByTestId('special-hint')).toBeVisible();
  await expect(page.getByTestId('special-hint')).toContainText(/防.*攻/);
  await page.screenshot({ path: `${DIR}/after-${tag}-special-hint.png` });

  await page.goto('/?test=1&auto=1&start=1&mode=1v1&seed=7');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${DIR}/after-${tag}-fight.png` });
  if (tag === 'mobile') await expect(page.getByTestId('pad-special')).toBeVisible();

  const f = await framing(page);
  expect(f.heightRatio).toBeGreaterThanOrEqual(0.17);
  expect(f.heightRatio).toBeLessThanOrEqual(0.27);
  expect(f.headTop).toBeGreaterThan(f.hudBottom);
  info.annotations.push({ type: 'framing', description: JSON.stringify(f) });

  await waitFor(page, `window.__brawl?.state()?.fighters.some((f) => f.action === 'hurt' && f.freeze > 0)`);
  await page.screenshot({ path: `${DIR}/after-${tag}-hit.png` });

  await waitFor(page, `window.__brawl?.state()?.fighters.some((f) => f.action === 'fall' && f.actionTick <= 2)`);
  await page.screenshot({ path: `${DIR}/after-${tag}-strong-shake.png` });

  await waitFor(page, `window.__brawl?.state()?.fighters.some((f) => f.action === 'fall' && f.y > 14)`);
  await page.screenshot({ path: `${DIR}/after-${tag}-launch.png` });
  const g = await framing(page);
  expect(g.headTop).toBeGreaterThan(g.hudBottom);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);

  const mute = page.getByTestId('mute');
  await expect(mute).toBeVisible();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('mute').click();
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'false');
});
