// Plays fight 1 of the CrazyGames package in installed Chrome, installed Edge and a
// 390x844 phone in portrait, then landscape, with the SDK in local mode. Chrome also
// plays today's daily challenge and checks the result screen's next-unlock line.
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
  const gains = await page.locator('.cg-gains').innerText();
  check(`${channel}: result shows the next unlock goal`, /Next unlock|下一個解鎖/.test(gains), gains.replace(/\n/g, ' / '));
  check(`${channel}: result offers another run`, (await page.locator('[data-testid="cg-retry"], [data-testid="cg-next"]').count()) > 0);
  if (channel === 'chrome') {
    await page.getByTestId('cg-title-btn').or(page.getByTestId('cg-giveup')).first().click();
    const label = await page.getByTestId('cg-challenge').innerText();
    check('chrome: title shows the daily challenge', /Daily challenge|每日挑戰/.test(label), label.replace(/\n/g, ' / '));
    await page.getByTestId('cg-challenge').click();
    await page.waitForFunction(() => window.__brawl.screen() === 'play');
    await page.evaluate(() => window.__brawl.arcadeWin());
    await page.getByTestId('cg-again').waitFor();
    const title = await page.getByTestId('cg-result-title').innerText();
    check('chrome: daily challenge win pays the bonus', /Challenge won|挑戰成功/.test(title) && /\+120 XP/.test(await page.locator('.cg-gains').innerText()), title);
    await page.screenshot({ path: path.join(OUT, 'chrome-1440-challenge.png') });
  }
  await browser.close();
}

const browser = await chromium.launch({ channel: 'chrome' });
const phone = devices['iPhone 13'];
const page = await (await browser.newContext({ ...phone, viewport: { width: 390, height: 844 } })).newPage();
const measure = (p) =>
  p.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    const pads = [...document.querySelectorAll('#touch .pad-btn')].map((b) => b.getBoundingClientRect());
    return { vh: innerHeight, canvasBottom: r('#screen').bottom, stickTop: r('#stick').top, minPad: Math.min(...pads.map((b) => Math.min(b.width, b.height))) };
  });
let layout = null;
let touchVisible = false;
const touch = async (p) => {
  const box = await p.locator('#touch [data-key="attack"]').boundingBox();
  if (box) {
    touchVisible = true;
    layout ??= await measure(p);
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }
  await p.waitForTimeout(100);
};
await playFight(page, 'phone-390-portrait', touch);
check('390 portrait: SDK reports a mobile device', (await page.evaluate(() => document.documentElement.dataset.device)) === 'mobile', await page.evaluate(() => document.documentElement.dataset.device));
check('390 portrait: touch controls shown in play', touchVisible);
check('390 portrait: arena in the top half, controls in the bottom half', layout !== null && layout.canvasBottom <= layout.vh / 2 && layout.stickTop >= layout.vh / 2, JSON.stringify(layout));
check('390 portrait: touch buttons at least 56px', layout !== null && layout.minPad >= 56, `${layout?.minPad}px`);
touchVisible = false;
const landscape = await (await browser.newContext({ ...phone, viewport: { width: 844, height: 390 } })).newPage();
await playFight(landscape, 'phone-844x390', touch);
check('844x390 landscape: touch controls shown in play', touchVisible);
await browser.close();
server.close();

const lines = [`# ${SLUG} browser runs`, '', `Run at: ${new Date().toISOString()}`, '', ...results.map((r) => `- ${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.detail ? ` — ${r.detail}` : ''}`), ''];
fs.writeFileSync(path.join(OUT, 'browsers.md'), lines.join('\n'));
const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
