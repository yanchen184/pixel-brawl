// Plays one 2v2 and one survival match on production (all sides AI) and checks once per second that every fighter in play is on screen.
// Usage: node e2e/prod-camera.mjs   (BASE_URL and OUT_DIR override https://brawl.yanchen.app and docs/screenshots/fix-camera)
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { checkFraming } from './frame-check.mjs';

const BASE = process.env.BASE_URL ?? 'https://brawl.yanchen.app';
const OUT = process.env.OUT_DIR ?? 'docs/screenshots/fix-camera';
const MARGIN = 4;
const SAMPLE_MS = 1000;
const MATCH_LIMIT_MS = 420_000;

async function play(browser, mode) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, locale: 'zh-TW' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(`${BASE}/?test=1&auto=1&start=1&mode=${mode}`);
    await page.waitForFunction(() => window.__brawl?.state()?.phase === 'fight');
    const stage = await page.evaluate(() => window.__brawl.state().stage);
    let checks = 0;
    let misses = 0;
    let maxSpread = -1;
    const missed = [];
    const end = Date.now() + MATCH_LIMIT_MS;
    while (Date.now() < end) {
      const r = await page.evaluate(checkFraming, MARGIN);
      if (!r || r.phase !== 'fight') break;
      checks += 1;
      if (r.outside.length > 0) {
        misses += 1;
        if (missed.length < 5) missed.push(r);
      }
      if (r.spread > maxSpread) {
        maxSpread = r.spread;
        await page.screenshot({ path: `${OUT}/prod-${mode}-spread.png` });
      }
      await page.waitForTimeout(SAMPLE_MS);
    }
    const result = page.getByTestId('result');
    await result.waitFor({ state: 'visible', timeout: 60_000 });
    await page.screenshot({ path: `${OUT}/prod-${mode}-result.png` });
    const report = { mode, stage, checks, misses, maxSpread, missed };
    console.log(`[prod-camera] ${JSON.stringify(report)}`);
    if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
    return report;
  } finally {
    await page.close();
  }
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const reports = [];
  for (const mode of ['2v2', 'survival']) reports.push(await play(browser, mode));
  const failed = reports.filter((r) => r.misses > 0 || r.checks === 0);
  if (failed.length) throw new Error(`framing misses in ${failed.map((r) => r.mode).join(', ')}`);
  console.log('PASS');
} finally {
  await browser.close();
}
