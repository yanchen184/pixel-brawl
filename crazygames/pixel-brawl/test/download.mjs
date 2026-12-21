// Measures the bytes fetched before the first gameplay start of the CrazyGames package
// (SDK local mode) and screenshots the measurement drawn over the running game.
// Run from the repo root: node crazygames/pixel-brawl/test/download.mjs
import path from 'node:path';
import { unzipToTemp, serve } from '../../shared/harness.mjs';
import { openCrazy, initialDownload, waitEvent } from '../../shared/cg-harness.mjs';

const OUT = path.resolve('crazygames', 'pixel-brawl', 'test');
const zip = unzipToTemp(path.resolve('crazygames', 'pixel-brawl', 'pixel-brawl-crazygames.zip'));
const server = await serve(zip.dir);
const { browser, page, events, net } = await openCrazy(`${server.url}?test=1`, { viewport: { width: 1280, height: 720 } });
await page.getByTestId('cg-arcade').click();
await waitEvent(events, 'gameplay start');
await page.waitForTimeout(500);
const dl = initialDownload(events, net);
const first = events.find((e) => e.name === 'gameplay start');
const rows = net
  .filter((n) => n.t <= first.t)
  .sort((a, b) => b.bytes - a.bytes)
  .slice(0, 12)
  .map((n) => `${(n.bytes / 1024).toFixed(1).padStart(8)} KB  ${n.url.replace(server.url, './').slice(0, 70)}`);
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
const lines = [
  'Initial download (bytes fetched before the first "gameplay start", SDK local mode)',
  `game files: ${kb(dl.gameBytes)} in ${dl.gameRequests} requests   SDK/CDN: ${kb(dl.sdkBytes)}`,
  `total: ${((dl.gameBytes + dl.sdkBytes) / 1024 / 1024).toFixed(2)} MB of the 20 MB limit   gameplay start at ${(dl.atMs / 1000).toFixed(1)} s`,
  '',
  'largest requests:',
  ...rows,
];
await page.evaluate((text) => {
  const box = document.createElement('pre');
  box.textContent = text;
  box.style.cssText = 'position:fixed;inset:auto 16px 16px 16px;z-index:99999;margin:0;padding:14px;background:rgba(10,8,16,.9);color:#fff;font:13px/1.45 Consolas,monospace;border-radius:10px;white-space:pre';
  document.body.append(box);
}, lines.join('\n'));
await page.screenshot({ path: path.join(OUT, 'initial-download.png') });
console.log(lines.join('\n'));
await browser.close();
server.close();
