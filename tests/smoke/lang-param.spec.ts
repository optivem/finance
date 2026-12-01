import { test, expect } from '@playwright/test';

// A language given by link (?lang= / ?language=) wins over the stored choice, is stored, and leaves the address bar (other params stay).
test('?lang=de sets German, stores it and leaves the URL', async ({ page }) => {
  await page.goto('/?lang=DE', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(await page.evaluate(() => localStorage.getItem('demo-lang'))).toBe('de');
  expect(new URL(page.url()).search).toBe('');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('?language=fr on a deep route wins over the stored choice and keeps other params', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('demo-lang', 'en'); } });
  await page.goto('/vat-readiness/?language=fr&x=1#top', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  expect(await page.evaluate(() => localStorage.getItem('demo-lang'))).toBe('fr');
  const u = new URL(page.url());
  expect(u.search).toBe('?x=1');
  expect(u.hash).toBe('#top');
});

test('an unknown ?lang value is ignored', async ({ page }) => {
  await page.goto('/?lang=xx', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
