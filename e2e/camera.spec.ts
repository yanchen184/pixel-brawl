import { expect, test, type Page } from '@playwright/test';
import { checkFraming } from './frame-check.mjs';

const DIR = 'docs/screenshots/fix-camera';
/** `before` captures the old build for comparison without failing; the default run asserts. */
const LABEL = process.env.SHOT_LABEL ?? 'after';
const STRICT = LABEL === 'after';
const STAGE = process.env.STAGE ?? 'pier';
const SUFFIX = STAGE === 'pier' ? '' : `-${STAGE}`;
const SAMPLE_MS = 100;
const RUN_MS = 30_000;
const MARGIN = 4;

/** Samples the framing while the AI fights; screenshots the moment the fighters are spread widest. */
async function watch(
  page: Page,
  shot: string,
): Promise<{ checks: number; misses: number; maxSpread: number; minZoom: number; missed: unknown[] }> {
  const missed: unknown[] = [];
  let checks = 0;
  let misses = 0;
  let maxSpread = -1;
  let minZoom = Infinity;
  const end = Date.now() + RUN_MS;
  while (Date.now() < end) {
    const r = await page.evaluate(checkFraming, MARGIN);
    if (r) {
      if (r.phase !== 'fight') break;
      checks += 1;
      if (r.outside.length > 0) {
        misses += 1;
        if (missed.length < 5) missed.push(r);
      }
      minZoom = Math.min(minZoom, r.zoom);
      if (r.spread > maxSpread) {
        maxSpread = r.spread;
        await page.screenshot({ path: shot });
      }
    }
    await page.waitForTimeout(SAMPLE_MS);
  }
  return { checks, misses, maxSpread, minZoom, missed };
}

for (const mode of ['2v2', 'survival'] as const) {
  test(`camera keeps every fighter on screen: ${mode}`, async ({ page }, info) => {
    await page.goto(`/?test=1&auto=1&start=1&mode=${mode}&stage=${STAGE}&seed=11&speed=2`);
    await page.waitForFunction(() => window.__brawl?.state()?.phase === 'fight');
    const r = await watch(page, `${DIR}/${LABEL}-${info.project.name}-${mode}-spread${SUFFIX}.png`);
    info.annotations.push({ type: 'framing', description: JSON.stringify(r) });
    console.log(`[framing] ${info.project.name} ${mode} ${STAGE} ${JSON.stringify(r)}`);
    expect(r.checks).toBeGreaterThan(50);
    if (STRICT) expect(r.misses).toBe(0);
  });
}

/** Phones show a rotate prompt in portrait, so the portrait menu is measured with a fine pointer at phone width. */
const PHONES = [
  { tag: 'landscape', width: 844, height: 390, touch: true },
  { tag: 'landscape-small', width: 640, height: 360, touch: true },
  { tag: 'portrait', width: 390, height: 844, touch: false },
  { tag: 'portrait-small', width: 360, height: 780, touch: false },
  { tag: 'portrait-phone', width: 390, height: 844, touch: true },
] as const;

test('character names stay on one line on phones', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobile', 'phone layouts only');
  for (const vp of PHONES) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.touch, hasTouch: vp.touch, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('/?test=1');
    if (vp.tag === 'portrait-phone') {
      await expect(page.locator('#rotate')).toBeVisible();
      await page.screenshot({ path: `${DIR}/${LABEL}-phone-${vp.tag}.png` });
      await ctx.close();
      continue;
    }
    await page.getByTestId('title-start').click();
    await page.getByTestId('mode-2v2').click();
    await page.locator('[data-testid="p2-slot"] [data-p2="teammate"]').click();
    await page.locator('.char-pick:visible').first().waitFor();
    await page.screenshot({ path: `${DIR}/${LABEL}-phone-${vp.tag}-menu.png`, fullPage: true });
    const names = await page.locator('.char-pick span').evaluateAll((els) =>
      els
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => {
          const e = el as HTMLElement;
          const button = e.closest('button') as HTMLElement;
          const b = button.getBoundingClientRect();
          const r = e.getBoundingClientRect();
          const pad = parseFloat(getComputedStyle(button).paddingRight);
          const range = document.createRange();
          range.selectNodeContents(e);
          return { text: e.textContent, lines: range.getClientRects().length, clipped: r.right > b.right - pad + 0.5 || e.scrollWidth > e.clientWidth + 0.5 };
        }),
    );
    info.annotations.push({ type: vp.tag, description: JSON.stringify(names) });
    console.log(`[names] ${vp.tag} ${JSON.stringify(names)}`);
    if (STRICT) {
      expect(names.length).toBe(12);
      for (const n of names) {
        expect(n.lines, `${n.text} wraps`).toBe(1);
        expect(n.clipped, `${n.text} is cut off`).toBe(false);
      }
    }
    await ctx.close();
  }
});
