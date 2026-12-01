import { test, expect } from '@playwright/test';

// The step nav writes #step-N, so a reload (or a shared link) lands on the same step.
test('the current step is kept in the URL hash across a reload', async ({ page }) => {
  await page.goto('/sef/', { waitUntil: 'networkidle' });
  await page.locator('nav#steps button').nth(1).click();
  await expect(page).toHaveURL(/#step-2$/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('nav#steps button').nth(1)).toHaveAttribute('aria-current', 'step');
});
