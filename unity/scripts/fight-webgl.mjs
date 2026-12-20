// Usage: node unity/scripts/fight-webgl.mjs <url> <out-dir> [easy|normal]
// Plays one full match against the AI at 1440 px (keyboard) and 390 px (multi-touch through CDP),
// saves opening / hit / KO screenshots and a video per viewport, then presses 再來一場 and checks a new round starts.
import { chromium } from "playwright";
import { mkdirSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [url, outDir, difficulty = "easy"] = process.argv.slice(2);
if (!url || !outDir) {
  console.error("usage: node fight-webgl.mjs <url> <out-dir> [easy|normal]");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const READY_TIMEOUT_MS = 180_000;
const MATCH_TIMEOUT_MS = 150_000;
const POLL_MS = 40;
const CLOSE_RANGE = 26;
const ATTACK_RANGE = 34;

const VIEWPORTS = [
  { name: "1440", mode: "keyboard", viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  { name: "390", mode: "touch", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
];

const pb = (page) => page.evaluate(() => window.__pb);

// Keyboard: arrows move, J attacks, Space jumps.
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
    release: async function () { await this.dir(0); },
  };
}

// Touch: finger 1 drags the left-half joystick, finger 2 taps the buttons while finger 1 stays down.
async function touchPad(page, cdp) {
  const rect = (sel) => page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });
  const attackBtn = await rect("#btn-attack");
  const jumpBtn = await rect("#btn-jump");
  const stickOrigin = { x: 90, y: page.viewportSize().height - 160 };
  const active = new Map();
  let held = 0;
  let maxFingers = 0;

  const send = async (type) => {
    const touchPoints = [...active.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 8, radiusY: 8, force: 1 }));
    maxFingers = Math.max(maxFingers, touchPoints.length);
    await cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  };
  const tap = async (btn) => {
    active.set(2, { x: btn.x, y: btn.y });
    await send("touchStart");
    await page.waitForTimeout(50);
    active.delete(2);
    await send("touchEnd");
  };

  return {
    buttons: { attack: attackBtn, jump: jumpBtn },
    get maxFingers() { return maxFingers; },
    async dir(d) {
      if (d === held) return;
      if (d === 0) {
        active.delete(1);
        await send("touchEnd");
      } else {
        if (!active.has(1)) {
          active.set(1, { ...stickOrigin });
          await send("touchStart");
        }
        active.set(1, { x: stickOrigin.x + d * 56, y: stickOrigin.y });
        await send("touchMove");
      }
      held = d;
    },
    attack: () => tap(attackBtn),
    jump: () => tap(jumpBtn),
    release: async function () { await this.dir(0); },
  };
}

// Simple player bot: walk in, mash attack in range, jump-attack now and then.
async function fight(page, pad, onHit) {
  const t0 = Date.now();
  let lastAttack = 0;
  let lastJump = Date.now();
  let hitsSeen = 0;
  while (Date.now() - t0 < MATCH_TIMEOUT_MS) {
    const s = await pb(page);
    if (s.phase === "over") break;
    if (s.hits > hitsSeen) {
      hitsSeen = s.hits;
      await onHit(s);
    }
    if (s.phase !== "fight") {
      await pad.release();
      await page.waitForTimeout(POLL_MS);
      continue;
    }
    const dx = s.p[1].x - s.p[0].x;
    const dist = Math.abs(dx);
    await pad.dir(dist > CLOSE_RANGE ? Math.sign(dx) : 0);
    const now = Date.now();
    if (dist > 40 && dist < 70 && now - lastJump > 3000) {
      lastJump = now;
      await pad.jump();
      await page.waitForTimeout(180);
      await pad.attack();
    } else if (dist < ATTACK_RANGE && now - lastAttack > 110) {
      lastAttack = now;
      await pad.attack();
    }
    await page.waitForTimeout(POLL_MS);
  }
  await pad.release();
  return Date.now() - t0;
}

async function run(browser, vp) {
  const videoDir = join(outDir, `video-${vp.name}`);
  const context = await browser.newContext({
    viewport: vp.viewport,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: vp.deviceScaleFactor ?? 1,
    recordVideo: { dir: videoDir, size: vp.viewport },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  const shot = (label) => page.screenshot({ path: join(outDir, `${vp.name}-${label}.png`) });

  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.__unityReadyAt === "number", null, { timeout: READY_TIMEOUT_MS });
  await page.waitForSelector("#menu:not(.hidden)");
  await shot("menu");
  await page.click(`[data-group="diff"][data-value="${difficulty}"]`);
  await page.click("#start");
  await page.waitForFunction(() => window.__pb.phase === "fight", null, { timeout: 30_000 });
  await page.waitForTimeout(200);
  await shot("opening");

  await page.evaluate(() => {
    window.__bodySamples = [];
    setInterval(() => { if (window.__pb.phase === "fight") window.__bodySamples.push(window.__pb.bodyScreen); }, 100);
  });
  const pad = vp.mode === "touch" ? await touchPad(page, cdp) : keyboardPad(page);
  let hitShots = 0;
  const fightMs = await fight(page, pad, async (s) => {
    if (hitShots >= 2) return;
    hitShots++;
    await shot(`hit-${hitShots}`);
  });
  const end = await pb(page);
  await page.waitForSelector("#result:not(.hidden)", { timeout: 10_000 });
  await page.waitForTimeout(300);
  await shot("ko");
  const resultText = await page.textContent("#result-title");
  const bodyScreen = await page.evaluate(() => {
    const v = [...window.__bodySamples].sort((a, b) => a - b);
    const at = (q) => Math.round(v[Math.min(v.length - 1, Math.floor(q * v.length))] * 1000) / 1000;
    return { samples: v.length, min: at(0), median: at(0.5), max: at(1) };
  });

  await page.click("#again");
  await page.waitForFunction(() => window.__pb.phase === "countdown", null, { timeout: 10_000 });
  const rematch = await pb(page);
  await page.waitForTimeout(1000);
  await shot("rematch");

  const touchInfo = vp.mode === "touch"
    ? { maxFingers: pad.maxFingers, attackButton: pad.buttons.attack, jumpButton: pad.buttons.jump }
    : null;
  await context.close();
  const video = readdirSync(videoDir).find((f) => f.endsWith(".webm"));
  if (video) renameSync(join(videoDir, video), join(outDir, `fight-${vp.name}.webm`));

  return {
    name: vp.name,
    mode: vp.mode,
    difficulty,
    fightSeconds: Math.round(fightMs / 100) / 10,
    winner: end.winner,
    resultText,
    hits: end.hits,
    bodyScreen,
    hp: end.p.map((p) => `${p.id} ${p.hp}/${p.maxHp}`),
    rematchPhase: rematch.phase,
    rematchHp: rematch.p.map((p) => p.hp),
    touchInfo,
    errors,
  };
}

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [];
for (const vp of VIEWPORTS) results.push(await run(browser, vp));
await browser.close();
writeFileSync(join(outDir, "fight.json"), JSON.stringify(results, null, 2));
for (const r of results) console.log(JSON.stringify(r));
