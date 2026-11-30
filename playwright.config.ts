import { defineConfig } from '@playwright/test';

const port = Number(process.env.SMOKE_PORT || 4173);

export default defineConfig({
  testDir: 'tests/smoke',
  testMatch: '*.spec.ts',
  timeout: 60_000,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    // Locally use installed Chrome; CI uses the browsers baked into the Playwright image.
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  webServer: {
    command: 'node tests/smoke/server.mjs',
    port,
    env: { PORT: String(port), SITE_DIR: process.env.SITE_DIR || 'dist' },
    reuseExistingServer: !process.env.CI,
  },
});
