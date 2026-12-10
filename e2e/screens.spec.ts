import { expect, test } from '@playwright/test';

const DIR = 'docs/screenshots/step1';

test('screenshots and layout checks', async ({ page }, info) => {
  const tag = info.project.name;
  await page.goto('/?test=1&seed=21');
  await expect(page.getByTestId('title')).toBeVisible();
  await page.getByTestId('title-start').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${DIR}/${tag}-1-menu.png` });

  await page.getByTestId('help').click();
  await expect(page.getByTestId('help-panel')).toBeVisible();
  await page.screenshot({ path: `${DIR}/${tag}-2-help.png` });
  await page.getByTestId('help-close').click();

  await page.getByTestId('mode-2v2').click();
  await page.getByTestId('start').click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/${tag}-3-fight.png` });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);

  if (tag === 'mobile') {
    await expect(page.locator('#stick')).toBeVisible();
    await expect(page.locator('.pad-attack')).toBeVisible();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, .stick')]
        .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
        .map((el) => ({ el: el.textContent?.trim() || el.id || el.className, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
        .map(({ el, r }) => `${el} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
  }

  await page.goto('/?test=1&auto=1&speed=12&start=1&mode=1v1&seed=4');
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 90_000 });
  await page.screenshot({ path: `${DIR}/${tag}-4-result.png` });
});
