import { defineConfig, devices } from '@playwright/test';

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
  // Desktop runs every spec; mobile (#101) runs the routes spec on a phone with touch (Pixel 7: 360px portrait and landscape).
  projects: [
    { name: 'desktop' },
    { name: 'mobile', testMatch: 'routes.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node tests/smoke/server.mjs',
    port,
    env: { PORT: String(port), SITE_DIR: process.env.SITE_DIR || 'dist' },
    reuseExistingServer: !process.env.CI,
  },
});
