// Records 20 seconds of an all-AI survival match on 斷崖吊台 with 佩兒 into docs/screenshots/content/.
// Usage: npm run build && npm run preview, then: node e2e/record-match.mjs   (BASE_URL overrides http://127.0.0.1:4317)
import { mkdir, rename, rm } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4317';
const OUT = 'docs/screenshots/content';
const TMP = `${OUT}/.video`;
const SIZE = { width: 1280, height: 720 };

await mkdir(TMP, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: SIZE, locale: 'zh-TW', recordVideo: { dir: TMP, size: SIZE } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
try {
  await page.goto(`${BASE}/?auto=1&start=1&mode=survival&stage=cliff&char=pell&seed=7`);
  await page.getByTestId('hud-3').waitFor({ state: 'visible' });
  await page.waitForTimeout(20_000);
} finally {
  const video = page.video();
  await context.close();
  await browser.close();
  if (video) await rename(await video.path(), `${OUT}/match-20s.webm`);
  await rm(TMP, { recursive: true, force: true });
}
if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
console.log(`saved ${OUT}/match-20s.webm`);
