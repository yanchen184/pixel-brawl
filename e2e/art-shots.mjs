// Screenshots a 2v2 fight on each stage. Usage: node e2e/art-shots.mjs <base-url> <file-prefix>
// e.g. node e2e/art-shots.mjs https://brawl.yanchen.app before  ->  docs/screenshots/art/before-fight-<stage>.png
import { chromium } from '@playwright/test';

const [base = 'https://brawl.yanchen.app', prefix = 'prod'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
try {
  for (const stage of ['pier', 'cliff', 'foundry']) {
    await page.goto(`${base}/?test=1&start=1&mode=2v2&seed=7&stage=${stage}`);
    await page.waitForFunction(() => window.__brawl?.screen() === 'play');
    await page.waitForTimeout(2500);
    const path = `docs/screenshots/art/${prefix}-fight-${stage}.png`;
    await page.screenshot({ path });
    console.log(path);
  }
} finally {
  await browser.close();
}
