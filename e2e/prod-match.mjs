// Two real lobby accounts play one online 2v2 on production (two AI fill the empty seats), including a disconnect and reconnect.
// Usage: node e2e/prod-match.mjs   (BASE_URL, LOBBY_URL and OUT_DIR override https://brawl.yanchen.app, https://game.yanchen.app and docs/screenshots/step2;
// MODE, STAGE, HOST_CHAR and GUEST_CHAR override 2v2, the room's default stage, the host's default character and suzu)
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'https://brawl.yanchen.app';
const LOBBY = process.env.LOBBY_URL ?? 'https://game.yanchen.app';
const OUT = process.env.OUT_DIR ?? 'docs/screenshots/step2';
const password = process.env.LOBBY_TEST_PASSWORD ?? `Test-${randomUUID()}`;
const MODE = process.env.MODE ?? '2v2';
const STAGE = process.env.STAGE;
const HOST_CHAR = process.env.HOST_CHAR;
const GUEST_CHAR = process.env.GUEST_CHAR ?? 'suzu';
const stamp = Date.now();

const log = (msg) => console.log(`${new Date().toISOString()}  ${msg}`);
const info = (page) => page.evaluate(() => window.__brawl?.online());
const mask = (page) => [page.locator('#online-user'), page.locator('#account'), page.locator('input[name=email]'), page.locator('input[name=password]')];
const shot = (page, name) => page.screenshot({ path: `${OUT}/prod-${name}.png`, mask: mask(page) });

async function until(fn, ok, timeoutMs, label) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (ok(value)) return value;
    if (Date.now() > end) throw new Error(`timeout: ${label} (last ${JSON.stringify(value)})`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function player(browser, tag, name, viewport) {
  const context = await browser.newContext({ viewport, locale: 'zh-TW' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${LOBBY}/login.html?mode=register`);
  const form = page.locator('#form-register');
  await form.locator('[name=name]').fill(name);
  await form.locator('[name=email]').fill(`brawl-${tag}-${stamp}@example.com`);
  await form.locator('[name=password]').fill(password);
  await form.locator('button[type=submit]').click();
  await page.waitForURL(`${LOBBY}/`);
  log(`${tag}: registered and signed in to the lobby`);
  return { page, errors, close: () => context.close() };
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const host = await player(browser, 'host', '正式測試房主', { width: 1280, height: 720 });
const guest = await player(browser, 'guest', '正式測試訪客', { width: 844, height: 390 });
try {
  await host.page.goto(`${LOBBY}/`);
  const play = host.page.locator('a.btn-play[data-game="pixel-brawl"]').first();
  await play.scrollIntoViewIfNeeded();
  const art = host.page.locator('img[src="assets/pixel-brawl.webp"]').first();
  await until(() => art.evaluate((img) => img.complete && img.naturalWidth), (w) => w === 960, 15_000, 'lobby card image');
  await host.page.waitForTimeout(500);
  await shot(host.page, 'lobby-card');
  const [tab] = await Promise.all([host.page.context().waitForEvent('page'), play.click()]);
  await tab.waitForLoadState('load');
  if (tab.url() !== `${BASE}/`) throw new Error(`lobby card opened ${tab.url()}`);
  log(`lobby card opened ${tab.url()} (status of / checked separately by curl)`);
  await tab.close();

  await host.page.goto(`${BASE}/?test=1&online=1`);
  await host.page.getByTestId('create-room').click();
  const code = (await until(() => info(host.page), (v) => /^[0-9A-Z]{10}$/.test(v?.code ?? ''), 15_000, 'room code')).code;
  log(`room ${code} created`);

  await guest.page.goto(`${BASE}/?test=1&room=${code}`);
  await until(() => guest.page.getByTestId('room-code').textContent(), (t) => t === code, 15_000, 'guest joined');
  await host.page.getByTestId(`room-mode-${MODE}`).click();
  if (STAGE) await host.page.getByTestId(`room-stage-${STAGE}`).click();
  if (HOST_CHAR) await host.page.getByTestId(`room-char-${HOST_CHAR}`).click();
  await guest.page.getByTestId(`room-char-${GUEST_CHAR}`).click();
  await guest.page.getByTestId('room-team-1').click();
  await until(() => host.page.locator('#room-teams').textContent(), (t) => t?.includes('正式測試訪客'), 10_000, 'guest nickname on host');
  await shot(host.page, 'room');
  await shot(guest.page, 'room-guest');

  await host.page.getByTestId('room-start').click();
  for (const p of [host.page, guest.page]) {
    await until(() => p.evaluate(() => window.__brawl?.screen()), (s) => s === 'online-play', 20_000, 'online-play');
  }
  const started = await info(host.page);
  if (started.mode !== MODE || (STAGE && started.stage !== STAGE)) throw new Error(`room started as ${started.mode} on ${started.stage}`);
  log(`match started on both clients: ${started.mode} on ${started.stage}`);
  await host.page.waitForTimeout(2000);
  await shot(host.page, 'play');
  await shot(guest.page, 'play-guest');

  const fighter = (await info(guest.page))?.fighterId;
  await guest.page.evaluate(() => window.__brawl?.drop());
  await until(() => info(guest.page), (v) => v?.status !== 'open', 5_000, 'guest dropped');
  const back = await until(() => info(guest.page), (v) => v?.status === 'open', 20_000, 'guest reconnected');
  if (back.fighterId !== fighter) throw new Error(`reconnected as fighter ${back.fighterId}, expected ${fighter}`);
  log(`guest reconnected as fighter ${fighter}`);

  for (const p of [host.page, guest.page]) {
    await p.getByTestId('online-result').waitFor({ state: 'visible', timeout: 360_000 });
  }
  log(`result on both clients: ${await host.page.locator('#online-result').innerText()}`.replace(/\s+/g, ' '));
  await shot(host.page, 'result');
  await shot(guest.page, 'result-guest');

  const errors = [...host.errors, ...guest.errors];
  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  log('PASS');
} finally {
  await host.close();
  await guest.close();
  await browser.close();
}
