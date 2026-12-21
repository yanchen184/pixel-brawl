import { defineConfig } from '@playwright/test';

/** Override with E2E_PORT / E2E_LOBBY_PORT when another checkout already serves the defaults. */
const PORT = Number(process.env.E2E_PORT ?? 4317);
const LOBBY_PORT = Number(process.env.E2E_LOBBY_PORT ?? 4319);

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `node e2e/fake-lobby.mjs`,
      env: { FAKE_LOBBY_PORT: String(LOBBY_PORT) },
      url: `http://localhost:${LOBBY_PORT}`,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && node e2e/dev-worker.mjs ${PORT} http://localhost:${LOBBY_PORT}`,
      url: `http://127.0.0.1:${PORT}`,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 810 } } },
    {
      name: 'mobile',
      use: { browserName: 'chromium', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
  ],
});
