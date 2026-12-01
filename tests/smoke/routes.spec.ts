import { readFileSync } from 'node:fs';
import { test, expect, chromium, devices } from '@playwright/test';

const BASE = `http://localhost:${process.env.SMOKE_PORT || 4173}`;
const SKIP_EXT = /\.(css|js|mjs|json|svg|png|jpe?g|ico|woff2?|txt|xml|pdf|zip|csv)$/i;

function normalize(href: string, from: string): string | null {
  let u: URL;
  try { u = new URL(href, from); } catch { return null; }
  if (u.origin !== BASE || SKIP_EXT.test(u.pathname)) return null;
  return u.pathname;
}

async function collectLinks(page: import('@playwright/test').Page, url: string): Promise<string[]> {
  await page.goto(url, { waitUntil: 'networkidle' });
  const hrefs = await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href') || ''));
  return hrefs.filter(h => h && !h.startsWith('#')).map(h => normalize(h, url)).filter((p): p is string => !!p);
}

// Crawl same-origin links from "/" (two levels) so the test list is the route list. A visit with no sign-in starts as the
// default person (#145), so the crawl signs in as the super administrator (every module plus Administration in the
// sidebar); the tests below then open each route with no sign-in, the way a deep link arrives.
const ADMIN_SIGNIN = JSON.stringify({ who: { side: 'admin', name: 'Bojan Lazić' } });
async function discoverRoutes(): Promise<string[]> {
  const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
  const context = await browser.newContext();
  await context.addInitScript(s => { try { localStorage.setItem('demo-signin', s); } catch {} }, ADMIN_SIGNIN);
  const page = await context.newPage();
  const seen = new Set<string>(['/', '/start/', '/client-view/company/']);
  let frontier = ['/'];
  for (let depth = 0; depth < 2; depth++) {
    const next: string[] = [];
    for (const route of frontier) {
      for (const p of await collectLinks(page, BASE + route)) {
        if (!seen.has(p)) { seen.add(p); next.push(p); }
      }
    }
    frontier = next;
  }
  await browser.close();
  return [...seen].sort();
}

const routes = await discoverRoutes();

// Desktop checks the laptop width; the mobile project (Pixel 7, touch) checks the narrowest phone (360px) and phone landscape.
const pixel = devices['Pixel 7'], pixelLand = devices['Pixel 7 landscape'];
const strip = ({ defaultBrowserType: _, ...o }: (typeof devices)[string]) => o;
const VIEWS = {
  desktop: [{ viewport: { width: 1280, height: 800 } }],
  mobile: [{ ...strip(pixel), viewport: { width: 360, height: 800 } }, strip(pixelLand)],
};
const themes = ['light', 'dark'] as const;
// Same list the language switch offers (src/i18n/index.ts), read as text because importing that module needs Vite and React.
const langs = [...readFileSync('src/i18n/index.ts', 'utf8').match(/LANGS: Lang\[\] = \[([^\]]+)\]/)![1].matchAll(/"(\w+)"/g)].map((m) => m[1]);

for (const route of routes) {
  test(`smoke ${route}`, async ({ browser }, info) => {
    const mobile = info.project.name === 'mobile';
    for (const view of VIEWS[mobile ? 'mobile' : 'desktop'])
      for (const theme of themes)
        for (const lang of langs) {
          const label = `${route} ${view.viewport.width}px ${theme} ${lang}`;
          const context = await browser.newContext({ ...view, colorScheme: theme });
          await context.addInitScript(([l, th]) => { try { localStorage.removeItem('finance-demo:v2'); localStorage.setItem('demo-lang', l); localStorage.setItem('demo-theme', th); } catch {} }, [lang, theme] as const);
          const page = await context.newPage();
          const errors: string[] = [];
          page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
          page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
          await page.goto(route, { waitUntil: 'networkidle' });
          expect(errors, label).toEqual([]);
          // Against the device width: on a phone (isMobile) the browser widens the layout viewport to fit wide content.
          const sw = await page.evaluate(() => document.documentElement.scrollWidth);
          expect(sw, `${label} horizontal overflow`).toBeLessThanOrEqual(view.viewport.width);
          await context.close();
        }
  });
}

// #122: light is the default even on a dark OS; the top-bar toggle turns dark on and the choice survives a reload.
test('theme: light by default, dark via the toggle', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  await page.goto('/', { waitUntil: 'networkidle' });
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'light');
  expect(await theme()).toBe('light');
  await page.locator('[data-user-menu]').click(); // theme is in the user menu (#142)
  await page.getByRole('button', { name: 'Dark theme' }).click();
  expect(await theme()).toBe('dark');
  await page.reload({ waitUntil: 'networkidle' });
  expect(await theme()).toBe('dark');
  await page.locator('[data-user-menu]').click();
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true');
  await context.close();
});

// #123: Time saved sits next to Overview, outside the area groups, and the home impact card links to it.
test('time saved: beside Overview, not in an area group', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(s => { try { localStorage.setItem('demo-lang', 'en'); localStorage.setItem('demo-signin', s); } catch {} }, ADMIN_SIGNIN);
  const page = await context.newPage();
  await page.goto('/', { waitUntil: 'networkidle' });
  const nav = page.locator('.shell-nav');
  const items = nav.locator(':scope > a.shell-item');
  await expect(items.nth(1)).toHaveText('Time saved calculator');
  await expect(nav.locator(':scope > div a[href="/time-saved/"]')).toHaveCount(0);
  await expect(page.locator('[data-impact-more]')).toHaveAttribute('href', '/time-saved/');
  await context.close();
});
