import { expect, test } from '@playwright/test';

const DIR = 'docs/screenshots/art';
const STAGES = ['pier', 'cliff', 'foundry'] as const;

test('every stage renders its Codex layers in a fight', async ({ page }, info) => {
  const tag = info.project.name;
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });

  for (const stage of STAGES) {
    await page.goto(`/?test=1&start=1&mode=2v2&seed=7&stage=${stage}`);
    await expect.poll(() => page.evaluate(() => window.__brawl?.screen())).toBe('play');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${DIR}/${tag}-fight-${stage}.png` });
  }
  expect(failed).toEqual([]);
});
