// Plays fight 1 of the CrazyGames package in installed Chrome, installed Edge and a
// 390-wide phone (portrait, then landscape), with the SDK in local mode.
// Run from the repo root: node crazygames/pixel-brawl/test/browsers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from 'playwright';
import { unzipToTemp, serve, makeChecker } from '../../shared/harness.mjs';

const SLUG = 'pixel-brawl';
const OUT = path.resolve('crazygames', SLUG, 'test');
const { check, results } = makeChecker(`${SLUG} browsers`);
const zip = unzipToTemp(path.resolve('crazygames', SLUG, `${SLUG}-crazygames.zip`));
const server = await serve(zip.dir);
const url = `${server.url}?test=1&speed=4`;

async function playFight(page, name, keys) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.getByTestId('cg-arcade').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, `${name}-title.png`) });
  await page.getByTestId('cg-arcade').click();
  await page.getByTestId('cg-tutorial-skip').click();
  const until = Date.now() + 120000;
  let shot = false;
  while (Date.now() < until && (await page.evaluate(() => window.__brawl.screen())) === 'play') {
    await keys(page);
    if (!shot) {
      await page.screenshot({ path: path.join(OUT, `${name}-fight.png`) });
      shot = true;
    }
  }
  const screen = await page.evaluate(() => window.__brawl.screen());
  check(`${name}: fight 1 reaches the arcade result`, screen === 'cg-result', screen);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${name}-result.png`) });
  check(`${name}: no page errors`, errors.length === 0, errors.join(' | '));
  check(`${name}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

const keyboard = async (page) => {
  await page.keyboard.down('d');
  await page.keyboard.press('j');
  await page.waitForTimeout(120);
  await page.keyboard.up('d');
  await page.keyboard.press('j');
};

for (const channel of ['chrome', 'msedge']) {
  const browser = await chromium.launch({ channel });
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  check(`${channel}: version`, true, browser.version());
  await playFight(page, `${channel}-1440`, keyboard);
  await browser.close();
}

const browser = await chromium.launch({ channel: 'chrome' });
const phone = devices['iPhone 13'];
const ctx = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(url);
await page.getByTestId('cg-arcade').waitFor({ timeout: 20000 });
await page.waitForTimeout(800);
check('390 portrait: SDK reports a mobile device', (await page.evaluate(() => document.documentElement.dataset.device)) === 'mobile', await page.evaluate(() => document.documentElement.dataset.device));
await page.screenshot({ path: path.join(OUT, 'phone-390-portrait.png') });
await page.setViewportSize({ width: 844, height: 390 });
let touchVisible = false;
const touch = async (p) => {
  const attack = p.locator('#touch [data-key="attack"]');
  touchVisible ||= await attack.isVisible();
  if (touchVisible) await attack.tap();
  await p.waitForTimeout(100);
};
await playFight(page, 'phone-844x390', touch);
check('phone: touch controls shown in play', touchVisible);
await browser.close();
server.close();

const lines = [`# ${SLUG} browser runs`, '', `Run at: ${new Date().toISOString()}`, '', ...results.map((r) => `- ${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.detail ? ` — ${r.detail}` : ''}`), ''];
fs.writeFileSync(path.join(OUT, 'browsers.md'), lines.join('\n'));
const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
