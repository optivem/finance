import { test, expect } from '@playwright/test';

// #128: the client chosen in the shell bar stays across screens, after a reload and in a shared link (?client=);
// the period chip turns "locked" after the month-end close sign-off. #142: sign out from the user menu.
const SIGNIN = JSON.stringify({ who: { side: 'firm', role: 'accountant', name: 'Ana Petrović' } });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('demo-lang', 'en'); localStorage.setItem('demo-signin', s); } }, SIGNIN);
});

test('client choice: kept across screens, after a reload and in a link', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/bank-reconciliation/', { waitUntil: 'networkidle' });
  const sw = page.locator('[data-client-switch]');
  await expect(sw).toHaveValue('all');
  await sw.selectOption('c3');
  expect(new URL(page.url()).searchParams.get('client')).toBe('c3');

  await page.locator('.shell-nav a[href^="/month-end-close"]').click();
  await expect(page).toHaveURL(/\/month-end-close\/\?client=c3/);
  await expect(sw).toHaveValue('c3');
  await page.locator('nav#steps button').nth(1).click();
  await expect(page.locator('.picker select')).toHaveValue('c3');
  await page.locator('.picker select').selectOption('c5');
  await expect(sw).toHaveValue('c5');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(sw).toHaveValue('c5');
  await expect(page.locator('.picker select')).toHaveValue('c5');

  const shared = await browser.newContext();
  await shared.addInitScript(s => localStorage.setItem('demo-signin', s), SIGNIN);
  const other = await shared.newPage();
  await other.goto('/journal-entry-testing/?client=c2#step-2', { waitUntil: 'networkidle' });
  await expect(other.locator('[data-client-switch]')).toHaveValue('c2');
  await expect(other.locator('.picker select')).toHaveValue('c2');
  await shared.close();
});

test('home client strip opens that client with the switcher set', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('[data-strip-client=c6]').click();
  await expect(page).toHaveURL(/\/month-end-close\/\?client=c6#step-2$/);
  await expect(page.locator('[data-client-switch]')).toHaveValue('c6');
  await expect(page.locator('.picker select')).toHaveValue('c6');
});

test('period chip: open, locked after the month-end sign-off; switch person from the user menu', async ({ page }) => {
  await page.goto('/month-end-close/#step-4', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-period]')).toHaveAttribute('data-period', 'open');
  await page.locator('[data-signoff]').click();
  await expect(page.locator('[data-period]')).toHaveAttribute('data-period', 'locked');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-period]')).toHaveAttribute('data-period', 'locked');
  await page.locator('[data-reopen]').click();
  await expect(page.locator('[data-period]')).toHaveAttribute('data-period', 'open');

  await page.locator('[data-user-menu]').click();
  await expect(page.locator('[data-user-panel]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-user-panel]')).toBeHidden();
  await expect(page.locator('[data-user-menu]')).toBeFocused();
  await page.locator('[data-user-menu]').click();
  await expect(page.locator('[data-signout]')).toHaveCount(0);
  await page.locator('[data-switch=firm-reviewer]').click();
  await expect(page.locator('[data-user-panel]')).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('[data-user-menu]')).toHaveAttribute('title', /Marko Ilić/);
});
