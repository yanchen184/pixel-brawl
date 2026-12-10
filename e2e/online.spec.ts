import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';

/** Online rooms against `wrangler dev` with the fake lobby from e2e/fake-lobby.mjs. */
const SHOTS = 'docs/screenshots/step2';

interface Player {
  readonly page: Page;
  readonly errors: string[];
  readonly close: () => Promise<void>;
}

async function signedIn(browser: Browser, testInfo: TestInfo, id: string, name: string): Promise<Player> {
  const context = await browser.newContext(testInfo.project.use);
  await context.addInitScript((user) => localStorage.setItem('fake-lobby-user', JSON.stringify(user)), { id, name });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return { page, errors, close: () => context.close() };
}

const info = (page: Page) => page.evaluate(() => window.__brawl?.online());
const screen = (page: Page) => page.evaluate(() => window.__brawl?.screen());

test('online needs a lobby login and single-player does not', async ({ page }, testInfo) => {
  await page.goto('/?test=1&online=1');
  await expect(page.getByTestId('online-panel')).toBeVisible();
  const login = page.getByTestId('login');
  await expect(login).toBeVisible();
  await expect(login).toHaveAttribute('href', /^http:\/\/localhost:4319\/login\?returnTo=.*online%3D1/);
  await page.screenshot({ path: `${SHOTS}/${testInfo.project.name}-login.png` });
  await page.getByTestId('online-back').click();
  await expect(page.getByTestId('start')).toBeVisible();
});

test('two signed-in players play a 2v2 with two AI, survive a disconnect and reach the result', async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const shot = (p: Page, name: string) => p.screenshot({ path: `${SHOTS}/${testInfo.project.name}-${name}.png` });
  const host = await signedIn(browser, testInfo, 'e2e-host', '房主阿明');
  const guest = await signedIn(browser, testInfo, 'e2e-guest', '訪客小美');
  try {
    await host.page.goto('/?test=1&online=1');
    await host.page.getByTestId('create-room').click();
    await expect(host.page.getByTestId('room-code')).toHaveText(/^[0-9A-Z]{10}$/);
    const code = (await info(host.page))?.code;
    expect(code).toMatch(/^[0-9A-Z]{10}$/);
    await expect(host.page).toHaveURL(new RegExp(`room=${code}`));

    await guest.page.goto(`/?test=1&room=${code}`);
    await expect(guest.page.getByTestId('room-code')).toHaveText(code!);
    await host.page.getByTestId('room-mode-2v2').click();
    await guest.page.getByTestId('room-char-suzu').click();
    await guest.page.getByTestId('room-team-1').click();
    await expect(host.page.getByTestId('room-player')).toHaveCount(2);
    await expect(host.page.locator('#room-teams')).toContainText('訪客小美');
    await expect(guest.page.getByTestId('room-start')).toBeHidden();
    await shot(host.page, 'room');

    await host.page.getByTestId('room-start').click();
    for (const p of [host.page, guest.page]) {
      await expect.poll(() => screen(p), { timeout: 15_000 }).toBe('online-play');
      await expect(p.getByTestId('hud-3')).toBeVisible();
    }
    await expect(host.page.getByTestId('hud-0')).toContainText('房主阿明');
    const fighter = (await info(guest.page))?.fighterId;
    expect(fighter).not.toBeNull();
    await host.page.waitForTimeout(1500);
    await shot(guest.page, 'play');

    await guest.page.evaluate(() => window.__brawl?.drop());
    await expect.poll(async () => (await info(guest.page))?.status, { timeout: 5_000 }).not.toBe('open');
    await expect.poll(async () => (await info(guest.page))?.status, { timeout: 20_000 }).toBe('open');
    const after = await info(guest.page);
    expect(after?.fighterId).toBe(fighter);
    expect(after?.phase).toMatch(/^(playing|result)$/);

    for (const p of [host.page, guest.page]) {
      await expect(p.getByTestId('online-result')).toBeVisible({ timeout: 200_000 });
    }
    await expect(host.page.getByTestId('online-rematch')).toBeVisible();
    await expect(guest.page.getByTestId('online-rematch')).toBeHidden();
    await shot(host.page, 'result');

    await host.page.getByTestId('online-rematch').click();
    for (const p of [host.page, guest.page]) {
      await expect.poll(async () => (await info(p))?.phase, { timeout: 10_000 }).toBe('lobby');
    }
    await expect(host.page.getByTestId('room-player')).toHaveCount(2);
    expect([...host.errors, ...guest.errors]).toEqual([]);
  } finally {
    await host.close();
    await guest.close();
  }
});

test('the host picks survival on the foundry; the guest sees the rules and both play it out', async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/content/${testInfo.project.name}-online-${name}.png` });
  const host = await signedIn(browser, testInfo, 'e2e-host2', '房主阿明');
  const guest = await signedIn(browser, testInfo, 'e2e-guest2', '訪客小美');
  try {
    await host.page.goto('/?test=1&online=1');
    await host.page.getByTestId('create-room').click();
    await expect(host.page.getByTestId('room-code')).toHaveText(/^[0-9A-Z]{10}$/);
    const code = (await info(host.page))?.code;
    await guest.page.goto(`/?test=1&room=${code}`);
    await expect(guest.page.getByTestId('room-code')).toHaveText(code!);

    await host.page.getByTestId('room-mode-2v2').click();
    await host.page.getByTestId('room-ff-on').click();
    await expect(guest.page.getByTestId('room-ff-on')).toBeChecked();
    await host.page.getByTestId('room-mode-survival').click();
    await expect(guest.page.locator('#room-ff-field')).toBeHidden();
    await host.page.getByTestId('room-stage-foundry').click();
    await expect(guest.page.getByTestId('room-stage-foundry')).toBeChecked();
    await expect(guest.page.getByTestId('room-stage-cliff')).toBeDisabled();
    await guest.page.getByTestId('room-char-tink').click();
    await host.page.getByTestId('room-char-pell').click();
    await expect(host.page.locator('#room-teams .room-team')).toHaveCount(4);
    await expect(host.page.locator('#room-teams')).toContainText('訪客小美');
    const teamTops = await host.page.locator('#room-team button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(teamTops).toHaveLength(4);
    expect(new Set(teamTops).size).toBe(1);
    const teamHeights = await host.page.locator('#room-team button').evaluateAll((els) => els.map((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1));
    expect(teamHeights).toEqual([true, true, true, true]);
    await shot(host.page, 'room');

    await host.page.getByTestId('room-start').click();
    for (const p of [host.page, guest.page]) {
      await expect.poll(() => screen(p), { timeout: 15_000 }).toBe('online-play');
      await expect.poll(async () => (await info(p))?.stage).toBe('foundry');
      expect(await info(p)).toMatchObject({ mode: 'survival', friendlyFire: false });
      await expect(p.getByTestId('hud-3')).toBeVisible();
    }
    await guest.page.waitForTimeout(2000);
    await shot(guest.page, 'play');
    for (const p of [host.page, guest.page]) {
      await expect(p.getByTestId('online-result')).toBeVisible({ timeout: 240_000 });
    }
    await shot(host.page, 'result');
    expect([...host.errors, ...guest.errors]).toEqual([]);
  } finally {
    await host.close();
    await guest.close();
  }
});
