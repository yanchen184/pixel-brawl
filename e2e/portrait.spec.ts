import { expect, test } from '@playwright/test';

const DIR = 'test-results/portrait';
/** Smallest touch target the layout promises, in CSS pixels. */
const MIN_TARGET = 56;

interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly width: number;
  readonly height: number;
}

const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('portrait phone: arena on top, controls below, nothing overlaps', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobile', 'phone layout only');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&auto=1&speed=6&seed=5');
  await expect(page.locator('html')).toHaveClass(/touch-ui/);
  await page.getByTestId('title-start').click();
  await page.getByTestId('mode-1v1').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud-1')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${DIR}/portrait-390-play.png` });

  const m = await page.evaluate(() => {
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      canvas: box(document.querySelector('#screen')),
      stick: box(document.querySelector('#stick')),
      cards: [...document.querySelectorAll('.hud-card')].map(box),
      pads: [...document.querySelectorAll('#touch .pad-btn')].filter((b) => (b as HTMLElement).offsetParent !== null).map(box),
      icons: [...document.querySelectorAll('.icon-btn')].filter((b) => !(b as HTMLElement).hidden).map(box),
    };
  });
  info.annotations.push({ type: 'layout', description: JSON.stringify(m) });

  const canvas = m.canvas as Box;
  expect(m.scrollWidth).toBeLessThanOrEqual(m.vw);
  expect(canvas.width).toBeGreaterThanOrEqual(m.vw - 1);
  expect(canvas.bottom).toBeLessThanOrEqual(m.vh / 2 + 1);
  const stick = m.stick as Box;
  expect(stick.top).toBeGreaterThanOrEqual(m.vh / 2);
  expect(stick.bottom).toBeLessThanOrEqual(m.vh);
  expect(m.pads.length).toBeGreaterThanOrEqual(3);
  for (const p of m.pads as Box[]) {
    expect(Math.min(p.width, p.height)).toBeGreaterThanOrEqual(MIN_TARGET);
    expect(p.top).toBeGreaterThanOrEqual(m.vh / 2);
    expect(p.bottom).toBeLessThanOrEqual(m.vh);
    expect(overlaps(p, stick)).toBe(false);
  }
  const cards = m.cards as Box[];
  expect(cards.length).toBe(2);
  expect(overlaps(cards[0], cards[1])).toBe(false);
  for (const c of cards) expect(overlaps(c, canvas)).toBe(false);
  for (const icon of m.icons as Box[]) {
    expect(overlaps(icon, canvas)).toBe(false);
    for (const p of m.pads as Box[]) expect(overlaps(icon, p)).toBe(false);
    expect(overlaps(icon, stick)).toBe(false);
  }

  const result = page.getByTestId('result');
  await expect(result).toBeVisible({ timeout: 90_000 });
  await page.screenshot({ path: `${DIR}/portrait-390-result.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('landscape phone keeps the full-screen arena', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobile', 'phone layout only');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('/?test=1&auto=1&speed=6&seed=5');
  await page.getByTestId('title-start').click();
  await page.getByTestId('mode-1v1').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud-1')).toBeVisible();
  const canvas = await page.locator('#screen').boundingBox();
  expect(canvas?.height).toBeGreaterThanOrEqual(389);
  await page.screenshot({ path: `${DIR}/landscape-844-play.png` });
  await ctx.close();
});

test('portrait phone: four HUD cards fit side by side in 2v2', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobile', 'phone layout only');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('/?test=1&auto=1&speed=1&seed=5');
  await page.getByTestId('title-start').click();
  await page.getByTestId('mode-2v2').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud-3')).toBeVisible();
  const cards = await page.locator('.hud-card').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    }),
  );
  expect(cards).toHaveLength(4);
  for (let i = 0; i < cards.length; i++) {
    expect(cards[i].left).toBeGreaterThanOrEqual(0);
    expect(cards[i].right).toBeLessThanOrEqual(390);
    for (let j = i + 1; j < cards.length; j++) expect(overlaps(cards[i], cards[j])).toBe(false);
  }
  await page.screenshot({ path: `${DIR}/portrait-390-2v2.png` });
  await ctx.close();
});
