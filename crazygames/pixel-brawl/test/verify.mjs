// Plays the CrazyGames package of Pixel Brawl with the SDK in local mode.
// Run A: player 1 on autopilot (?auto=1) wins arcade fight 1, then "Next fight" plays a
//        midgame ad; the run continues until the ladder is cleared (happytime) or lost.
// Run B: player 1 idle loses fight 1, "Continue (watch ad)" plays a rewarded ad and
//        restarts the fight; losing again offers only a retry (one continue per run).
// Run C: ?muteAudio=true keeps the game silent. Run D: 800x450 layout and text size.
// ?speed=16 runs 16 simulation ticks per frame; ?test=1 exposes window.__brawl.
// Run from the repo root: node crazygames/pixel-brawl/test/verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import { unzipToTemp, serve, makeChecker, writeResult } from '../../shared/harness.mjs';
import { openCrazy, initialDownload, checkAdCycle, waitEvent, silent, formatEvents, shot } from '../../shared/cg-harness.mjs';

const SLUG = 'pixel-brawl';
const OUT = path.resolve('crazygames', SLUG, 'test');
const CJK = /[\u4e00-\u9fff]/;
const MB = 1024 * 1024;
const LADDER = 6;
const { check, results } = makeChecker(SLUG);

const zip = unzipToTemp(path.resolve('crazygames', SLUG, `${SLUG}-crazygames.zip`));
check('zip has index.html at its root', zip.hasRootIndex);
check('zip within CrazyGames limits (<=1500 files, <=250 MB)', zip.fileCount <= 1500 && zip.bytes <= 250 * MB, `${zip.fileCount} files, ${(zip.bytes / MB).toFixed(1)} MB`);
const server = await serve(zip.dir);
const url = (q) => `${server.url}?test=1&speed=16${q}`;

const screenOf = (page) => page.evaluate(() => window.__brawl.screen());
const adPaused = (page) => page.evaluate(() => window.__brawl.adPaused());
const waitScreen = (page, name, timeout = 60000) =>
  page.waitForFunction((n) => window.__brawl?.screen() === n, name, { timeout });
const bodyText = (page) => page.evaluate(() => document.body.innerText);
const testId = (page, id) => page.getByTestId(id);

// Run A: win path, midgame, ladder clear.
const a = await openCrazy(url('&auto=1'), { viewport: { width: 1280, height: 720 } });
await testId(a.page, 'cg-arcade').waitFor({ timeout: 60000 });
check('SDK runs in local mode', (await a.page.evaluate(() => window.CGBridge.environment)) === 'local');
await a.page.waitForTimeout(800);
const title = await bodyText(a.page);
check('title screen in English', title.includes('Play Arcade') && !CJK.test(title), title.split('\n').slice(0, 4).join(' / '));
check('online play is hidden', !(await a.page.locator('#btn-title-online').isVisible()));
await shot(a.page, path.join(OUT, '01-title.png'));

await testId(a.page, 'cg-arcade').click();
await waitEvent(a.events, 'gameplay start');
await a.page.waitForTimeout(300);
const dl = initialDownload(a.events, a.net);
check('initial download before gameplay start <= 20 MB', !!dl && dl.gameBytes + dl.sdkBytes <= 20 * MB, dl ? JSON.stringify(dl) : 'no gameplay start');
// The tutorial is checked at normal speed: at speed=16 fight 1 can end before the skip click.
const tut = await openCrazy(`${server.url}?test=1`, { viewport: { width: 1280, height: 720 } });
await testId(tut.page, 'cg-arcade').click({ timeout: 60000 });
await waitScreen(tut.page, 'play', 10000);
check('tutorial shown in fight 1', await testId(tut.page, 'cg-tutorial-skip').isVisible());
await shot(tut.page, path.join(OUT, '02-fight1-tutorial.png'));
await testId(tut.page, 'cg-tutorial-skip').click();
check('tutorial can be skipped', !(await testId(tut.page, 'cg-tutorial-skip').isVisible()));
await tut.browser.close();

await waitScreen(a.page, 'cg-result', 120000);
const stopIdx = await waitEvent(a.events, 'gameplay stop');
check('gameplay stop when the fight ends', stopIdx >= 0);
// The autopilot plays at the CPU's level, so fight 1 is retried until it is won.
let tries = 1;
while (!(await testId(a.page, 'cg-next').isVisible()) && tries < 8) {
  const again = (await testId(a.page, 'cg-continue').isVisible()) ? 'cg-continue' : 'cg-retry';
  await testId(a.page, again).click();
  await a.page.waitForFunction(() => { const b = document.getElementById('cg-ad-blocker'); return !b || getComputedStyle(b).display === 'none'; }, null, { timeout: 30000 });
  await waitScreen(a.page, 'cg-result', 120000);
  tries++;
}
const result1 = await testId(a.page, 'cg-result-title').innerText();
check('fight 1 won on autopilot', await testId(a.page, 'cg-next').isVisible(), `${result1} after ${tries} tries`);
await shot(a.page, path.join(OUT, '03-result-win.png'));

let bridgeIdx = a.log.bridge.length;
let eventIdx = a.events.length;
await testId(a.page, 'cg-next').click();
await checkAdCycle(a.page, a.log.bridge, { type: 'midgame', isPaused: adPaused, check, startIdx: bridgeIdx, shotDuring: path.join(OUT, '04-midgame-ad.png') });
// At speed=16 a fight can end within seconds, so fight starts are read from the SDK events, not polled from the screen.
check('fight 2 starts after the midgame ad', (await waitEvent(a.events, 'gameplay start', eventIdx, 30000)) >= 0);

// Fights 2-6 are ended as wins through the test hook to reach the ladder clear.
// A fight the autopilot loses before the hook runs is continued, or the ladder restarts from fight 1.
let cleared = false;
let midgames = 1;
for (let fight = 2, retries = 0; fight <= LADDER && retries < 8; ) {
  await a.page.evaluate(() => window.__brawl.arcadeWin());
  await waitScreen(a.page, 'cg-result', 30000);
  if (await testId(a.page, 'cg-again').isVisible()) {
    cleared = true;
    break;
  }
  eventIdx = a.events.length;
  if (await testId(a.page, 'cg-next').isVisible()) {
    bridgeIdx = a.log.bridge.length;
    await testId(a.page, 'cg-next').click();
    await a.page.waitForTimeout(1500);
    if (a.log.bridge.slice(bridgeIdx).some((l) => l.includes('midgame ad started'))) midgames++;
    fight++;
  } else if (await testId(a.page, 'cg-continue').isVisible()) {
    await testId(a.page, 'cg-continue').click();
    retries++;
  } else {
    await testId(a.page, 'cg-retry').click();
    fight = 1;
    retries++;
  }
  await a.page.waitForFunction(() => { const b = document.getElementById('cg-ad-blocker'); return !b || getComputedStyle(b).display === 'none'; }, null, { timeout: 30000 });
  await waitEvent(a.events, 'gameplay start', eventIdx, 30000);
}
check('arcade ladder can be cleared (6 fights)', cleared);
if (cleared) {
  await shot(a.page, path.join(OUT, '05-ladder-clear.png'));
  check('happytime on ladder clear', a.events.some((e) => e.name === 'happytime'));
}
check('midgame at most once within 3 minutes', midgames === 1, `${midgames} midgame ads`);
check('no 404s (run A)', a.log.notFound.length === 0, a.log.notFound.join(' | '));
check('no page errors (run A)', a.log.pageErrors.length === 0, a.log.pageErrors.join(' | '));
const eventsA = formatEvents(a.events);
const aLog = a.log;
await a.browser.close();

// Run B: loss path, one rewarded continue.
const b = await openCrazy(url(''), { viewport: { width: 1280, height: 720 } });
await testId(b.page, 'cg-arcade').click();
await waitScreen(b.page, 'cg-result', 120000);
check('fight 1 lost with an idle player', await testId(b.page, 'cg-continue').isVisible(), await testId(b.page, 'cg-result-title').innerText());
await shot(b.page, path.join(OUT, '06-result-loss.png'));
bridgeIdx = b.log.bridge.length;
await testId(b.page, 'cg-continue').click();
await checkAdCycle(b.page, b.log.bridge, { type: 'rewarded', isPaused: adPaused, check, startIdx: bridgeIdx, shotDuring: path.join(OUT, '07-rewarded-ad.png') });
await waitScreen(b.page, 'play', 10000);
check('rewarded continue restarts the fight', (await screenOf(b.page)) === 'play');
await waitScreen(b.page, 'cg-result', 120000);
check('second loss offers no second rewarded ad', !(await testId(b.page, 'cg-continue').isVisible()) && (await testId(b.page, 'cg-retry').isVisible()));
check('no 404s (run B)', b.log.notFound.length === 0, b.log.notFound.join(' | '));
check('no page errors (run B)', b.log.pageErrors.length === 0, b.log.pageErrors.join(' | '));
const eventsB = formatEvents(b.events);
const bLog = b.log;
await b.browser.close();

const order = ['game loading start', 'game loading stop', 'gameplay start', 'gameplay stop'];
const names = eventsA.map((e) => e.replace(/^\S+ /, ''));
let k = 0;
for (const n of names) if (n === order[k]) k++;
check('SDK event order: loading start, loading stop, gameplay start, gameplay stop', k === order.length, names.join(', '));

// Run C: SDK mute setting wins over the game's own sound.
const c = await openCrazy(url('&muteAudio=true'), { viewport: { width: 1280, height: 720 } });
await testId(c.page, 'cg-arcade').click();
await waitEvent(c.events, 'gameplay start');
await c.page.mouse.click(640, 360);
await c.page.waitForTimeout(1500);
check('muteAudio=true: game stays silent', (await c.page.evaluate(() => window.CGBridge.isMuted)) && (await silent(c.page)));
await c.browser.close();

// Run D: 800x450 iframe size.
const d = await openCrazy(url(''), { viewport: { width: 800, height: 450 } });
await testId(d.page, 'cg-arcade').waitFor({ timeout: 20000 });
await d.page.waitForTimeout(800);
const inView = async (id) => {
  const box = await testId(d.page, id).boundingBox();
  return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 800 && box.y + box.height <= 450;
};
const smallest = () =>
  d.page.evaluate(() => {
    let min = Infinity;
    let where = '';
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own || r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < min) {
        min = size;
        where = `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 20)}"`;
      }
    }
    return { min, where };
  });
check('800x450: Play Arcade and Free Battle inside the frame', (await inView('cg-arcade')) && (await inView('cg-free')));
let font = await smallest();
check('800x450 title: all text >= 11px', font.min >= 11, `${font.min}px ${font.where}`);
await shot(d.page, path.join(OUT, '08-800x450-title.png'));
await testId(d.page, 'cg-arcade').click();
await d.page.waitForTimeout(800);
font = await smallest();
check('800x450 fight: all text >= 11px', font.min >= 11, `${font.min}px ${font.where}`);
await shot(d.page, path.join(OUT, '09-800x450-fight.png'));
await waitScreen(d.page, 'cg-result', 120000);
await d.page.waitForTimeout(500);
check('800x450 result: buttons inside the frame', (await inView('cg-continue')) && (await inView('cg-giveup')));
font = await smallest();
check('800x450 result: all text >= 11px', font.min >= 11, `${font.min}px ${font.where}`);
await shot(d.page, path.join(OUT, '10-800x450-result.png'));
await d.browser.close();
server.close();

fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ initialDownload: dl, eventsA, eventsB }, null, 2));
const { passed, total } = writeResult(OUT, SLUG, results, { blocked: [], pageErrors: [...aLog.pageErrors, ...bLog.pageErrors], consoleErrors: [...aLog.consoleErrors, ...bLog.consoleErrors] });
fs.appendFileSync(path.join(OUT, 'result.md'), `\n## Initial download\n\n\`${JSON.stringify(dl)}\`\n\n## SDK events (run A)\n\n${eventsA.map((e) => `- ${e}`).join('\n')}\n`);
console.log(`${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
