import { test, expect } from '@playwright/test';

// Each test gets a fresh context, so storage starts empty. Decisions persist across reloads; "Reset demo data" restores the seed.
test('month-end close decisions persist and can be reset', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.goto('/month-end-close/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Open|Otvori/ }).first().click();
  const blockers = () => page.evaluate(() => JSON.parse(localStorage.getItem('finance-demo:v1') ?? 'null'));
  expect(await blockers()).toBeNull();

  await page.evaluate(async () => {
    await fetch('/api/month-end-close/decisions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'c4-bank_open', action: 'confirmed', meta: { before: 9, after: 8 } }) });
  });
  await page.reload({ waitUntil: 'networkidle' });
  expect((await blockers()).data['month-end-close'].decisions['c4-bank_open'].action).toBe('confirmed');

  await page.getByRole('button', { name: /Reset demo data|Vrati početne podatke|Врати почетне податке/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /^(Reset|Vrati|Врати)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect.poll(async () => Object.keys((await blockers())?.data['month-end-close'].decisions ?? {}).length).toBe(0);
  expect(errors).toEqual([]);
});
