import { expect, test, type Page } from '@playwright/test';

/** Test mode: both teams AI-controlled, 12 ticks per frame. */
const FAST = '/?test=1&auto=1&speed=12';

async function expectResult(page: Page): Promise<void> {
  const result = page.getByTestId('result');
  await expect(result).toBeVisible({ timeout: 90_000 });
  await expect(result).toHaveAttribute('data-winner', /^(0|1|-1)$/);
  const alive = await page.evaluate(() => {
    const s = window.__brawl?.state();
    if (!s) return null;
    return [0, 1].map((t) => s.fighters.filter((f) => f.team === t && f.hp > 0).length);
  });
  expect(alive).not.toBeNull();
  expect(alive?.some((n) => n === 0)).toBe(true);
}

test('1v1 plays to a result and rematch starts a new match', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${FAST}&seed=3`);
  await page.getByTestId('title-start').click();
  await page.getByTestId('mode-1v1').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud-1')).toBeVisible();
  expect(await page.evaluate(() => window.__brawl?.state()?.fighters.length)).toBe(2);
  await expectResult(page);
  await page.getByTestId('rematch').click();
  await expect(page.getByTestId('result')).toBeHidden();
  expect(await page.evaluate(() => window.__brawl?.screen())).toBe('play');
  expect(errors).toEqual([]);
});

test('2v2 plays to a result', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${FAST}&seed=11`);
  await page.getByTestId('title-start').click();
  await page.getByTestId('mode-2v2').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud-3')).toBeVisible();
  expect(await page.evaluate(() => window.__brawl?.state()?.fighters.length)).toBe(4);
  await expectResult(page);
  await page.getByTestId('back-menu').click();
  await expect(page.getByTestId('menu')).toBeVisible();
  expect(errors).toEqual([]);
});
