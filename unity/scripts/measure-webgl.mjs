// Usage: node unity/scripts/measure-webgl.mjs <url> <screenshot-dir>
// Loads the Unity WebGL page at 1440 and 390 widths over a throttled 4G link,
// records transfer size and headers per request, time until Unity is ready,
// and whether player 1 moves and jumps on key input once a match has started.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [url, outDir] = process.argv.slice(2);
if (!url || !outDir) {
  console.error("usage: node measure-webgl.mjs <url> <screenshot-dir>");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

// Lighthouse mobile throttling profile ("Slow 4G"): 150 ms RTT, 1.6 Mbps down, 750 Kbps up.
const NETWORK_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};
const READY_TIMEOUT_MS = 180_000;

const VIEWPORTS = [
  { name: "1440", viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  { name: "390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
];

// Player 1 state as published by the game to window.__pb (sim units: TS world pixels, y up from the ground).
async function playerState(page) {
  return page.evaluate(() => {
    const s = window.__pb;
    if (!s || s.phase === "menu") return null;
    const p = s.p[0];
    return { phase: s.phase, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, action: p.action };
  });
}

async function holdKey(page, key, ms) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

async function measure(browser, vp) {
  const context = await browser.newContext({
    viewport: vp.viewport,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: vp.deviceScaleFactor ?? 1,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", NETWORK_4G);

  const requests = new Map();
  cdp.on("Network.responseReceived", (e) => {
    if (e.response.url.startsWith("data:")) return;
    const h = Object.fromEntries(Object.entries(e.response.headers).map(([k, v]) => [k.toLowerCase(), v]));
    requests.set(e.requestId, {
      url: e.response.url,
      status: e.response.status,
      contentEncoding: h["content-encoding"] ?? "",
      contentType: h["content-type"] ?? "",
      transferred: 0,
    });
  });
  cdp.on("Network.loadingFinished", (e) => {
    const r = requests.get(e.requestId);
    if (r) r.transferred = e.encodedDataLength;
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.__unityReadyAt === "number", null, { timeout: READY_TIMEOUT_MS });
  const readyMs = await page.evaluate(() => window.__unityReadyAt);
  await page.waitForTimeout(500);
  await page.click("#start");
  await page.waitForFunction(() => window.__pb && window.__pb.phase === "fight", null, { timeout: 30_000 });

  const before = await playerState(page);
  await page.screenshot({ path: join(outDir, `${vp.name}-start.png`) });
  await holdKey(page, "ArrowRight", 700);
  await page.waitForTimeout(300);
  const afterMove = await playerState(page);
  await page.screenshot({ path: join(outDir, `${vp.name}-moved.png`) });
  await page.keyboard.down("Space");
  await page.waitForTimeout(250);
  const midJump = await playerState(page);
  await page.screenshot({ path: join(outDir, `${vp.name}-jump.png`) });
  await page.keyboard.up("Space");

  await context.close();
  return { name: vp.name, readyMs, before, afterMove, midJump, requests: [...requests.values()], errors };
}

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [];
for (const vp of VIEWPORTS) results.push(await measure(browser, vp));
await browser.close();

writeFileSync(join(outDir, "measure.json"), JSON.stringify(results, null, 2));
for (const r of results) {
  const total = r.requests.reduce((s, q) => s + q.transferred, 0);
  console.log(`\n== ${r.name}px  ready ${(r.readyMs / 1000).toFixed(1)} s  transferred ${(total / 1024).toFixed(1)} KiB`);
  for (const q of r.requests) {
    console.log(`${q.status} ${(q.transferred / 1024).toFixed(1).padStart(8)} KiB  ${q.contentEncoding.padEnd(4)} ${q.contentType.padEnd(40)} ${new URL(q.url).pathname}`);
  }
  console.log(`player start ${JSON.stringify(r.before)} after-right ${JSON.stringify(r.afterMove)} mid-jump ${JSON.stringify(r.midJump)}`);
  if (r.errors.length) console.log(`errors: ${r.errors.join(" | ")}`);
}
