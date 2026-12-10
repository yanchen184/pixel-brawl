import { expect, test, type Page } from '@playwright/test';
import { CHAR_IDS, STAGE_IDS } from '../src/logic';

const DIR = 'docs/screenshots/content';

const waitFor = (page: Page, fn: string, timeout = 60_000): Promise<unknown> =>
  page.waitForFunction(fn, null, { timeout, polling: 'raf' });

test.describe('content', () => {
  test.beforeEach(({ page: _page }, info) => test.skip(info.project.name !== 'desktop', 'desktop only'));

  for (const stage of STAGE_IDS) {
    for (const [i, char] of CHAR_IDS.entries()) {
      test(`${char} on ${stage}`, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`/?test=1&auto=1&start=1&speed=4&mode=1v1&seed=${11 + i}&stage=${stage}&char=${char}`);
        await waitFor(page, 'window.__brawl?.state()?.tick > 600 || window.__brawl?.state()?.phase === "over"');
        const s = await page.evaluate(() => {
          const st = window.__brawl!.state()!;
          return { stage: st.stage, p1: st.fighters[0].charId };
        });
        expect(s).toEqual({ stage, p1: char });
        if (i === 0) await page.screenshot({ path: `${DIR}/stage-${stage}.png` });
        expect(errors).toEqual([]);
      });
    }
  }

  for (const [i, char] of CHAR_IDS.entries()) {
    test(`${char} special screenshot`, async ({ page }) => {
      const stage = STAGE_IDS[i % STAGE_IDS.length];
      await page.goto(`/?test=1&auto=1&start=1&mode=1v1&seed=${21 + i}&stage=${stage}&char=${char}`);
      await waitFor(
        page,
        `window.__brawl?.state()?.fighters.some((f) => f.charId === '${char}' && (f.action === 'cast' || f.action === 'rise') && f.actionTick > 0)`,
        90_000,
      );
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${DIR}/special-${char}.png` });
    });
  }

  test('select screen and survival mode', async ({ page }) => {
    await page.goto('/?test=1&mode=survival&stage=cliff&char=gunda');
    await page.getByTestId('title-start').click();
    await expect(page.getByTestId('char-card')).toContainText('頓達');
    await expect(page.getByTestId('mode-note')).toContainText('最後一人');
    await page.screenshot({ path: `${DIR}/select.png` });
    await page.goto('/?test=1&auto=1&start=1&mode=survival&stage=foundry&seed=5');
    await waitFor(page, 'window.__brawl?.state()?.tick > 240');
    const teams = await page.evaluate(() => window.__brawl!.state()!.fighters.map((f) => f.team));
    expect(teams).toEqual([0, 1, 2, 3]);
    await expect(page.locator('.hud-card')).toHaveCount(4);
    await page.screenshot({ path: `${DIR}/survival.png` });
  });
});
