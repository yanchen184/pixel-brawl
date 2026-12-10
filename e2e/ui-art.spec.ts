import { expect, test, type Page } from '@playwright/test';

const DIR = 'docs/screenshots/art';

async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
}

async function expectImagesLoaded(page: Page, selector: string): Promise<void> {
  const broken = await page.locator(selector).evaluateAll((imgs) =>
    (imgs as HTMLImageElement[]).filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
  );
  expect(broken).toEqual([]);
}

test('title, select, fight and result use the title art', async ({ page }, info) => {
  const tag = info.project.name;
  const failed: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });

  await page.goto('/?test=1&seed=7');
  const title = page.getByTestId('title');
  await expect(title).toBeVisible();
  await expectImagesLoaded(page, '.title-logo img');
  const bg = await title.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bg).toContain('/art/ui/title.png');
  const start = page.getByTestId('title-start');
  const box = await start.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  await expectNoOverflow(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${DIR}/${tag}-title.png` });

  await start.click();
  await expect(page.getByTestId('menu')).toBeVisible();
  await expect(title).toBeHidden();
  await expectImagesLoaded(page, '.menu-logo, .char-pick img');
  await expect(page.locator('.char-pick img')).toHaveCount(12);
  await expectNoOverflow(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${DIR}/${tag}-select.png` });

  await page.getByTestId('to-title').click();
  await expect(title).toBeVisible();
  await page.getByTestId('title-start').click();

  await page.getByTestId('mode-2v2').click();
  await page.getByTestId('start').click();
  await expect.poll(() => page.evaluate(() => window.__brawl?.screen())).toBe('play');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/${tag}-fight.png` });

  await page.goto('/?test=1&auto=1&speed=12&start=1&mode=1v1&seed=4');
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${DIR}/${tag}-result.png` });

  expect(failed).toEqual([]);
});
