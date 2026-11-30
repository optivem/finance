import { test, expect, chromium } from '@playwright/test';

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

// Crawl same-origin links from "/" (two levels) so the test list is the route list. Without a sign-in "/" is the start
// screen (#88), so the crawl signs in as the super administrator (every module plus Administration in the sidebar);
// the tests below then open each route with no sign-in, the way a deep link arrives.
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

const viewports = [{ width: 360, height: 800 }, { width: 1280, height: 800 }];
const schemes = ['light', 'dark'] as const;
const langs = ['en', 'sr'] as const;

for (const route of routes) {
  test(`smoke ${route}`, async ({ browser }) => {
    for (const viewport of viewports)
      for (const colorScheme of schemes)
        for (const lang of langs) {
          const label = `${route} ${viewport.width}px ${colorScheme} ${lang}`;
          const context = await browser.newContext({ viewport, colorScheme });
          await context.addInitScript(l => { try { localStorage.removeItem('finance-demo:v2'); localStorage.setItem('demo-lang', l); } catch {} }, lang);
          const page = await context.newPage();
          const errors: string[] = [];
          page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
          page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
          await page.goto(route, { waitUntil: 'networkidle' });
          expect(errors, label).toEqual([]);
          if (viewport.width === 360) {
            const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
            expect(o.sw, `${label} horizontal overflow`).toBeLessThanOrEqual(o.iw);
          }
          await context.close();
        }
  });
}
