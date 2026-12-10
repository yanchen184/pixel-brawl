// Plays one single-player 1v1 on production at real speed (both sides AI) and reports how long the match took.
// Usage: node e2e/prod-solo.mjs   (BASE_URL, OUT_DIR, STAGE and CHAR override https://brawl.yanchen.app, docs/screenshots/feel, the default stage and character)
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'https://brawl.yanchen.app';
const OUT = process.env.OUT_DIR ?? 'docs/screenshots/feel';
const STAGE = process.env.STAGE;
const CHAR = process.env.CHAR;
const query = new URLSearchParams({ test: '1', auto: '1', ...(STAGE && { stage: STAGE }), ...(CHAR && { char: CHAR }) });

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, locale: 'zh-TW' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
try {
  await page.goto(`${BASE}/?${query}`);
  await page.getByTestId('mode-1v1').click();
  await page.getByTestId('start').click();
  await page.getByTestId('hud-1').waitFor({ state: 'visible' });
  const picked = await page.evaluate(() => {
    const st = window.__brawl.state();
    return { stage: st.stage, char: st.fighters[0].charId };
  });
  if (STAGE && picked.stage !== STAGE) throw new Error(`stage ${picked.stage}, expected ${STAGE}`);
  if (CHAR && picked.char !== CHAR) throw new Error(`P1 is ${picked.char}, expected ${CHAR}`);
  console.log(`stage ${picked.stage}, P1 ${picked.char}`);
  const start = Date.now();
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${OUT}/prod-solo-fight.png` });
  const result = page.getByTestId('result');
  await result.waitFor({ state: 'visible', timeout: 300_000 });
  const seconds = (Date.now() - start) / 1000;
  const winner = await result.getAttribute('data-winner');
  await page.screenshot({ path: `${OUT}/prod-solo-result.png` });
  console.log(`1v1 match: ${seconds.toFixed(1)} s, winner team ${winner}`);
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  console.log('PASS');
} finally {
  await browser.close();
}
