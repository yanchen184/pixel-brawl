// Usage: node unity/scripts/online-webgl.mjs <game-url> <out-dir> <scenario> [--viewport 1440|390] [--net <ms>:<loss>]
//   scenario: match | reconnect | takeover | takeback (guest goes offline until the AI takes its seat, then comes back)
//   Local run (fake lobby): FAKE_LOBBY=1 signs both pages in through localStorage key `fake-lobby-user`.
//   Production run: LIVE_ACCOUNTS_FILE points at JSON {"a":{"email","password"},"b":{"email","password"}} or an array of two; pages sign in at
//   LOBBY_ORIGIN (default https://game.yanchen.app) and the host opens the game from the lobby card.
// Two players fight an online 1v1 to KO. The script compares winner, HP and every published sim hash between the two
// pages, records the relay's desync count, and writes <out-dir>/<scenario>-<viewport>.json plus screenshots.
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [gameUrl, outDir, scenario = "match", ...rest] = process.argv.slice(2);
const flag = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : fallback; };
if (!gameUrl || !outDir || !["match", "reconnect", "takeover", "takeback"].includes(scenario)) {
  console.error("usage: node online-webgl.mjs <game-url> <out-dir> match|reconnect|takeover|takeback [--viewport 1440|390] [--net ms:loss]");
  process.exit(2);
}
const VIEW = flag("viewport", "1440");
const NET = flag("net", "");
const TRACE = rest.includes("--trace");
const LOBBY = process.env.LOBBY_ORIGIN ?? "https://game.yanchen.app";
const FAKE = process.env.FAKE_LOBBY === "1";
const GAME_ID = "pixel-brawl-unity";
mkdirSync(outDir, { recursive: true });

const READY_TIMEOUT_MS = 180_000;
const MATCH_TIMEOUT_MS = 180_000;
const AI_GRACE_MS = 15_000;
const POLL_MS = 40;
const CLOSE_RANGE = 26;
const ATTACK_RANGE = 34;
const MASK = ["#account", "input[name=email]", "input[name=password]"];
const MASK_COLOR = "#1d1b2e";

const VIEWPORTS = {
  "1440": { mode: "keyboard", viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  "390": { mode: "touch", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
const vp = VIEWPORTS[VIEW];
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(fn, ok, timeoutMs, label) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (ok(v)) return v;
    if (Date.now() > end) throw new Error(`timeout: ${label} (last ${JSON.stringify(v)})`);
    await sleep(200);
  }
}

// Delays every WebSocket message by `ms` in both directions. With probability `loss` a message waits an extra 3*ms,
// which is how a lost TCP segment shows up after retransmission. Each direction is one FIFO queue, so order is kept
// the way TCP keeps it, and a delayed message also holds back the ones behind it.
function impairSockets({ ms, loss }) {
  const Native = window.WebSocket;
  const delay = () => ms + (Math.random() < loss ? ms * 3 : 0);
  function fifo() {
    const items = [];
    let timer = 0;
    let last = 0;
    const pump = () => {
      timer = 0;
      const now = performance.now();
      while (items.length && items[0].due <= now) items.shift().run();
      if (items.length) timer = setTimeout(pump, Math.max(0, items[0].due - now));
    };
    return (run) => {
      last = Math.max(last, performance.now() + delay());
      items.push({ due: last, run });
      if (!timer) timer = setTimeout(pump, Math.max(0, items[0].due - performance.now()));
    };
  }
  function Wrapped(url, protocols) {
    const ws = new Native(url, protocols);
    const out = fifo();
    const inbound = fifo();
    const send = ws.send.bind(ws);
    ws.send = (data) => out(() => { if (ws.readyState === 1) send(data); });
    let handler = null;
    Object.defineProperty(ws, "onmessage", { get: () => handler, set: (f) => { handler = f; } });
    ws.addEventListener("message", (e) => { const data = e.data; inbound(() => { if (handler) handler.call(ws, { data }); }); });
    return ws;
  }
  Wrapped.prototype = Native.prototype;
  for (const k of ["CONNECTING", "OPEN", "CLOSING", "CLOSED"]) Wrapped[k] = Native[k];
  window.WebSocket = Wrapped;
}

function keyboardPad(page) {
  let held = 0;
  return {
    async dir(d) {
      if (d === held) return;
      if (held) await page.keyboard.up(held < 0 ? "ArrowLeft" : "ArrowRight");
      if (d) await page.keyboard.down(d < 0 ? "ArrowLeft" : "ArrowRight");
      held = d;
    },
    attack: () => page.keyboard.press("j"),
    jump: () => page.keyboard.press("Space"),
    async release() { await this.dir(0); },
  };
}

const aiTagShown = (page) => page.evaluate(() => [...document.querySelectorAll(".ai-tag")].some((el) => !el.classList.contains("hidden")));

async function touchPad(page, cdp) {
  const rect = (sel) => page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const attackBtn = await rect("#btn-attack");
  const jumpBtn = await rect("#btn-jump");
  const stick = await rect("#stick");
  const active = new Map();
  let held = 0;
  const send = (type) => cdp.send("Input.dispatchTouchEvent", {
    type, touchPoints: [...active.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 8, radiusY: 8, force: 1 })),
  });
  const tap = async (btn) => {
    active.set(2, { x: btn.x, y: btn.y });
    await send("touchStart");
    await page.waitForTimeout(50);
    active.delete(2);
    await send("touchEnd");
    // CDP touchEnd lifts every finger, so a held stick is pressed again at its origin and pushed back out.
    if (active.has(1)) {
      const out = active.get(1);
      active.set(1, { ...stick });
      await send("touchStart");
      active.set(1, out);
      await send("touchMove");
    }
  };
  return {
    stick,
    async dir(d) {
      if (d === held) return;
      if (d === 0) { active.delete(1); await send("touchEnd"); }
      else {
        if (!active.has(1)) { active.set(1, { ...stick }); await send("touchStart"); }
        active.set(1, { x: stick.x + d * 56, y: stick.y });
        await send("touchMove");
      }
      held = d;
    },
    attack: () => tap(attackBtn),
    jump: () => tap(jumpBtn),
    async release() { await this.dir(0); },
  };
}

async function newPlayer(browser, tag, index) {
  const context = await browser.newContext({
    viewport: vp.viewport, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: "zh-TW",
  });
  if (FAKE) await context.addInitScript((u) => localStorage.setItem("fake-lobby-user", JSON.stringify(u)), { id: `e2e-${tag}`, name: tag === "host" ? "房主" : "訪客" });
  if (NET) {
    const [ms, loss] = NET.split(":").map(Number);
    await context.addInitScript(impairSockets, { ms, loss });
  }
  if (TRACE) await context.addInitScript(() => {
    window.__trace = { frames: [], hashes: [] };
    const hook = () => {
      const n = window.__pbNet;
      if (!n) return setTimeout(hook, 50);
      const frames = n.frames;
      frames.push = function (...v) { window.__trace.frames.push(...v); return Array.prototype.push.apply(this, v); };
      const hash = n.hash;
      n.hash = (t, h) => { window.__trace.hashes.push([t, h]); return hash(t, h); };
    };
    hook();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  if (!FAKE) {
    const accounts = JSON.parse(readFileSync(process.env.LIVE_ACCOUNTS_FILE, "utf8"));
    const acc = Array.isArray(accounts) ? accounts[index] : accounts[["a", "b"][index]];
    await page.goto(`${LOBBY}/login.html`);
    const form = page.locator("#form-login");
    await form.locator("[name=email]").fill(acc.email);
    await form.locator("[name=password]").fill(acc.password);
    await form.locator("button[type=submit]").click();
    await page.waitForURL(`${LOBBY}/`, { timeout: 30_000 });
    log(`${tag}: signed in to the lobby`);
  }
  const player = { tag, context, page, cdp, errors, hashes: new Map() };
  player.shot = (label) => player.page.screenshot({ path: join(outDir, `${scenario}-${VIEW}-${tag}-${label}.png`), mask: MASK.map((s) => player.page.locator(s)), maskColor: MASK_COLOR });
  player.adopt = async (next) => {
    next.on("pageerror", (e) => errors.push(String(e)));
    next.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    player.page = next;
    player.cdp = await context.newCDPSession(next);
  };
  return player;
}

const net = (page) => page.evaluate(() => {
  const n = window.__pbNet;
  return { status: n.status, seat: n.seat, room: n.room, desyncs: n.desyncs, rtt: n.rtt, delay: n.delay, frames: n.frames.length, error: n.error };
});
const pb = (page) => page.evaluate(() => window.__pb);

async function waitUnity(p) {
  await p.page.waitForFunction(() => typeof window.__unityReadyAt === "number" && window.__pbNet, null, { timeout: READY_TIMEOUT_MS });
}

async function openHost(p) {
  if (FAKE) {
    await p.page.goto(`${gameUrl}?online=1`);
  } else {
    await p.page.goto(`${LOBBY}/`);
    const card = p.page.locator(`a.btn-play[data-game="${GAME_ID}"]`).first();
    await card.scrollIntoViewIfNeeded();
    await p.shot("lobby-card");
    const href = await card.getAttribute("href");
    log(`host: lobby card links to ${href}`);
    const opened = p.context.waitForEvent("page", { timeout: 30_000 });
    await card.click();
    const tab = await opened;
    await tab.waitForURL((u) => u.href.startsWith(gameUrl), { timeout: 30_000 });
    await p.adopt(tab);
  }
  const t0 = Date.now();
  await waitUnity(p);
  const loadSeconds = (Date.now() - t0) / 1000;
  await p.page.evaluate(() => { const b = document.querySelector("#online-open"); if (b && !document.querySelector("#online:not(.hidden)")) b.click(); });
  await until(() => net(p.page), (n) => n.status === "ready", 30_000, "host ready");
  await p.page.click("#online-create");
  const n = await until(() => net(p.page), (v) => v.status === "room" && v.room && v.room.code, 30_000, "room created");
  await p.shot("room");
  return { code: n.room.code, loadSeconds };
}

async function openGuest(p, code) {
  await p.page.goto(`${gameUrl}?room=${code}`);
  await waitUnity(p);
  await until(() => net(p.page), (n) => n.status === "room" && n.seat === 1, 30_000, "guest seated");
}

// Bot from one seat's point of view; also records every published (tick, hash) pair.
function fighter(p, pad) {
  let stop = false;
  let paused = false;
  let lastAttack = 0;
  let lastJump = Date.now();
  let lastLog = Date.now();
  const done = (async () => {
    while (!stop) {
      const s = await pb(p.page).catch(() => null);
      if (!s) break;
      if (s.hash && s.tick) p.hashes.set(s.tick, s.hash);
      if (s.phase === "over") break;
      if (s.phase !== "fight" || s.seat < 0 || paused) { await pad.release(); await sleep(POLL_MS); continue; }
      if (Date.now() - lastLog > 10_000) { lastLog = Date.now(); log(`${p.tag}: tick ${s.tick} x ${s.p.map((f) => Math.round(f.x))} hp ${s.p.map((f) => f.hp)} ${s.p.map((f) => f.action)}`); }
      const me = s.p[s.seat];
      const foe = s.p[1 - s.seat];
      const dx = foe.x - me.x;
      const dist = Math.abs(dx);
      await pad.dir(dist > CLOSE_RANGE ? Math.sign(dx) : 0);
      const now = Date.now();
      if (dist > 40 && dist < 70 && now - lastJump > 3000) { lastJump = now; await pad.jump(); await sleep(180); await pad.attack(); }
      else if (dist < ATTACK_RANGE && now - lastAttack > 110) { lastAttack = now; await pad.attack(); }
      await sleep(POLL_MS);
    }
    await pad.release().catch(() => {});
  })();
  return { stop: () => { stop = true; return done; }, pause: (v) => { paused = v; }, done };
}

function compareHashes(a, b) {
  const common = [...a.hashes.keys()].filter((t) => b.hashes.has(t)).sort((x, y) => x - y);
  const mismatched = common.filter((t) => a.hashes.get(t) !== b.hashes.get(t));
  return { compared: common.length, mismatched };
}

async function summary(p) {
  const s = await pb(p.page);
  const n = await net(p.page);
  return {
    seat: s.seat, phase: s.phase, winner: s.winner, tick: s.tick, hash: s.hash,
    hp: s.p.map((f) => f.hp), resultText: await p.page.textContent("#result-title").catch(() => null),
    desyncs: n.desyncs, rtt: n.rtt, delay: n.delay, status: n.status, errors: p.errors,
  };
}

async function main() {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const result = { scenario, viewport: VIEW, net: NET || null, game: gameUrl, startedAt: new Date().toISOString() };
  try {
    const host = await newPlayer(browser, "host", 0);
    const guest = await newPlayer(browser, "guest", 1);
    const { code, loadSeconds } = await openHost(host);
    result.room = code.slice(0, 3) + "…";
    result.hostLoadSeconds = loadSeconds;
    log(`room created, unity ready in ${loadSeconds}s`);
    await openGuest(guest, code);
    log("guest seated");
    await host.page.click("#online-start");
    await until(() => Promise.all([pb(host.page), pb(guest.page)]), ([a, b]) => a.phase === "fight" && b.phase === "fight", 30_000, "both fighting");
    await host.shot("fight");
    await guest.shot("fight");
    const padOf = async (p) => (vp.mode === "touch" ? touchPad(p.page, p.cdp) : keyboardPad(p.page));
    const hostBot = fighter(host, await padOf(host));
    let guestBot = fighter(guest, await padOf(guest));
    const t0 = Date.now();

    if (scenario === "reconnect") {
      await sleep(6000);
      await guest.page.evaluate(() => window.__pbNet.dropConnection());
      const dropAt = Date.now();
      await until(() => net(guest.page), (n) => n.status === "reconnecting" || n.status === "connecting", 10_000, "guest noticed drop");
      await until(() => net(guest.page), (n) => n.status === "room", 30_000, "guest rejoined");
      result.reconnectSeconds = (Date.now() - dropAt) / 1000;
      await guest.shot("rejoined");
      log(`guest reconnected in ${result.reconnectSeconds}s`);
    }
    if (scenario === "takeover") {
      await sleep(6000);
      hostBot.pause(true);
      await guestBot.stop();
      await guest.context.close();
      const leftAt = Date.now();
      const seen = await until(() => net(host.page), (n) => n.room && n.room.seats[1] && n.room.seats[1].ai, AI_GRACE_MS + 20_000, "AI took the guest seat");
      result.aiTakeoverSeconds = (Date.now() - leftAt) / 1000;
      result.aiSeat = { connected: seen.room.seats[1].connected, ai: seen.room.seats[1].ai };
      await host.shot("ai-takeover");
      result.aiLabelShown = await aiTagShown(host.page);
      result.aiTakeoverHp = (await pb(host.page)).p.map((f) => f.hp);
      hostBot.pause(false);
      log(`AI took over after ${result.aiTakeoverSeconds}s`);
      guestBot = null;
    }

    if (scenario === "takeback") {
      await sleep(6000);
      hostBot.pause(true);
      guestBot.pause(true);
      await guest.context.setOffline(true);
      await guest.page.evaluate(() => window.__pbNet.dropConnection());
      const leftAt = Date.now();
      await until(() => net(host.page), (n) => n.room && n.room.seats[1] && n.room.seats[1].ai, AI_GRACE_MS + 20_000, "AI took the guest seat");
      result.aiTakeoverSeconds = (Date.now() - leftAt) / 1000;
      await until(() => aiTagShown(host.page), (v) => v, 5_000, "AI tag shown");
      result.aiLabelShown = true;
      await host.shot("ai-takeover");
      hostBot.pause(false);
      await sleep(3000);
      await guest.context.setOffline(false);
      const backAt = Date.now();
      await until(() => net(guest.page), (n) => n.status === "room", 30_000, "guest rejoined");
      await until(() => aiTagShown(host.page), (v) => !v, 10_000, "AI tag removed");
      result.aiTagRemovedSeconds = (Date.now() - backAt) / 1000;
      await host.shot("ai-returned");
      guestBot.pause(false);
      log(`AI took over after ${result.aiTakeoverSeconds}s; tag removed ${result.aiTagRemovedSeconds}s after the guest came back`);
    }

    await Promise.race([hostBot.done, sleep(MATCH_TIMEOUT_MS)]);
    await hostBot.stop();
    if (guestBot) await Promise.race([guestBot.done, sleep(10_000)]).then(() => guestBot.stop());
    result.fightSeconds = (Date.now() - t0) / 1000;
    await host.page.waitForSelector("#result:not(.hidden)", { timeout: 15_000 });
    await sleep(1500);
    await host.shot("ko");
    result.host = await summary(host);
    if (scenario !== "takeover") {
      if (TRACE) {
        const [a, b] = await Promise.all([host.page.evaluate(() => window.__trace), guest.page.evaluate(() => window.__trace)]);
        const len = Math.min(a.frames.length, b.frames.length);
        let firstFrameDiff = -1;
        for (let i = 0; i < len; i++) if (a.frames[i] !== b.frames[i]) { firstFrameDiff = i; break; }
        const hb = new Map(b.hashes.map(([t, h]) => [t, h]));
        const firstHashDiff = a.hashes.find(([t, h]) => hb.has(t) && hb.get(t) !== h);
        result.trace = { guestNow: await pb(guest.page).then((g) => ({ phase: g.phase, tick: g.tick, hp: g.p.map((f) => f.hp) })), hostFrames: a.frames.length, guestFrames: b.frames.length, firstFrameDiff, firstHashDiff: firstHashDiff || null, hostHashes: a.hashes.length, guestHashes: b.hashes.length };
        writeFileSync(join(outDir, `${scenario}-${VIEW}-trace.json`), JSON.stringify({ host: a, guest: b }));
      }
      await guest.page.waitForSelector("#result:not(.hidden)", { timeout: 60_000 });
      await guest.shot("ko");
      result.guest = await summary(guest);
      result.hashes = compareHashes(host, guest);
      result.agree = result.host.winner === result.guest.winner && result.host.hp.join() === result.guest.hp.join() && result.hashes.mismatched.length === 0;
      await until(() => host.page.evaluate(() => !document.querySelector("#again").disabled), (v) => v, 20_000, "rematch enabled");
      await host.page.click("#again");
      const r = await until(() => Promise.all([pb(host.page), pb(guest.page)]), ([a, b]) => a.phase !== "over" && b.phase !== "over" && a.phase !== "menu", 20_000, "rematch started");
      result.rematch = { host: r[0].phase, guest: r[1].phase, hostHp: r[0].p.map((f) => f.hp), guestHp: r[1].p.map((f) => f.hp) };
      await sleep(1200);
      await host.shot("rematch");
      await guest.shot("rematch");
    }
    await guest.context.close().catch(() => {});
    await host.context.close();
  } catch (e) {
    result.error = String(e && e.stack || e);
  } finally {
    await browser.close();
  }
  const file = join(outDir, `${scenario}-${VIEW}${NET ? "-net" : ""}.json`);
  writeFileSync(file, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  process.exit(result.error ? 1 : 0);
}

main();
