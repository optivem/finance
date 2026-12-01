import { test, expect } from '@playwright/test';

// Each test gets a fresh context, so storage starts empty. Decisions persist across reloads; "Reset demo data" restores the seed.
test('month-end close decisions persist and can be reset', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.goto('/month-end-close/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Open|Otvori/ }).first().click();
  const blockers = () => page.evaluate(() => JSON.parse(localStorage.getItem('finance-demo:v2') ?? 'null'));
  expect(await blockers()).toBeNull();

  await page.evaluate(async () => {
    await fetch('/api/month-end-close/decisions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'c4-bank_open', action: 'confirmed', meta: { decisions: { 'c4-bank_open': { action: 'confirmed' } }, entries: [{ id: 'c4-bank_open', action: 'confirmed', meta: { before: 9, after: 8 } }] } }) });
  });
  await page.reload({ waitUntil: 'networkidle' });
  expect((await blockers()).data['month-end-close'].decisions['c4-bank_open'].action).toBe('confirmed');

  await page.locator('[data-user-menu]').click(); // reset is in the user menu (#142)


  await page.getByRole('button', { name: /Reset demo data|Vrati početne podatke|Врати почетне податке/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /^(Reset|Vrati|Врати)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect.poll(async () => Object.keys((await blockers())?.data['month-end-close'].decisions ?? {}).length).toBe(0);
  expect(errors).toEqual([]);
});

// One change -> reload -> persists -> reset per module that has a mutation. Every module starts from seed data (nothing stored).
const store = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(localStorage.getItem('finance-demo:v2') ?? 'null'));

/** Opens the steps one by one until `target` is visible (the screen's decision step). */
async function reachStep(page: import('@playwright/test').Page, target: import('@playwright/test').Locator) {
  const steps = page.locator('nav#steps button');
  await steps.first().waitFor();
  const n = await steps.count();
  for (let i = 0; i < n; i++) {
    await steps.nth(i).click();
    try { await target.first().waitFor({ state: 'visible', timeout: 3000 }); return; } catch { /* not on this step, try the next */ }
  }
  throw new Error('decision step not found');
}

// A visit starts as the default person, the accountant (#145). A module whose decision needs another role signs in as that person.
const PARTNER = { who: { side: 'firm', role: 'partner', name: 'Vesna Kostić' }, role: 'owner' };
const REVIEWER = { who: { side: 'firm', role: 'reviewer', name: 'Marko Ilić' }, role: 'approver' };
const modules: { slug: string; key: string; field: string; as?: { who: object; role: string }; change: (page: import('@playwright/test').Page) => Promise<void> }[] = [
  { slug: 'bank-reconciliation', key: 'bank-reconciliation', field: 'decisions', as: PARTNER, change: async (page) => {
    const b = page.getByRole('button', { name: /^(Approve|Odobri|Одобри)$/ }); await reachStep(page, b); await b.first().click(); } },
  { slug: 'supplier-invoices', key: 'supplier-invoices', field: 'decisions', as: PARTNER, change: async (page) => {
    const b = page.getByRole('button', { name: /^(Approve|Odobri|Одобри)$/ }); await reachStep(page, b); await b.first().click(); } },
  { slug: 'payment-reminders', key: 'payment-reminders', field: 'decisions', change: async (page) => {
    const b = page.getByRole('button', { name: /^(Approve and send|Odobri i pošalji|Одобри и пошаљи)$/ }); await reachStep(page, b); await b.first().click(); } },
  { slug: 'vat-readiness', key: 'vat-readiness', field: 'decisions', change: async (page) => {
    const b = page.getByRole('button', { name: /^(Approve|Odobri|Одобри)$/ }); await reachStep(page, b); await b.first().click(); } },
  { slug: 'cfo-dashboard', key: 'cfo-dashboard', field: 'decisions', change: async (page) => {
    const b = page.getByRole('button', { name: /^(Accept|Prihvati|Прихвати)$/ }); await reachStep(page, b); await b.first().click(); } },
  { slug: 'expense-checks', key: 'expense-checks', field: 'decisions', change: async (page) => {
    const b = page.locator('button.ok[data-open]'); await reachStep(page, b); await b.first().click(); // accept with a reason
    await page.getByRole('button', { name: /Save decision|Sačuvaj|Сачувај/ }).first().click(); } },
  { slug: 'journal-entry-testing', key: 'journal-entry-testing', field: 'decisions', change: async (page) => {
    const b = page.locator('[data-open]'); await reachStep(page, b); await b.nth(1).click();
    await page.getByRole('button', { name: /Save decision|Sačuvaj|Сачувај/ }).first().click(); } },
  { slug: 'client-setup', key: 'client-setup', field: 'decisions', change: async (page) => {
    const b = page.locator('[data-save] button'); await reachStep(page, b); await b.first().click(); } },
  { slug: 'client-onboarding', key: 'client-onboarding', field: 'decisions', change: async (page) => {
    const b = page.locator('input[data-tick]'); await reachStep(page, b); await b.first().click(); } },
  { slug: 'sef', key: 'sef', field: 'decisions', change: async (page) => {
    const b = page.locator('button[data-accept]'); await reachStep(page, b); await b.first().click(); } },
  { slug: 'compliance-calendar', key: 'compliance-calendar', field: 'decisions', change: async (page) => {
    await page.locator('[data-list=risk] .cc-open').first().click(); // reassign the first at-risk deadline
    await page.locator('select[data-act=owner]').first().selectOption('Nikola Jovanović'); } },
  { slug: 'financial-statements', key: 'financial-statements', field: 'decisions', change: async (page) => {
    const b = page.locator('button[data-accept]'); await reachStep(page, b); await b.first().click(); } },
  { slug: 'payroll', key: 'payroll', field: 'decisions', change: async (page) => {
    await page.locator('button[data-confirm]').first().click(); } }, // confirm the first open payroll check
  { slug: 'group-reporting', key: 'group-reporting', field: 'decisions', change: async (page) => {
    await page.locator('button[data-review]').first().click(); } }, // mark the first subsidiary package reviewed
  { slug: 'firm-billing', key: 'firm-billing', field: 'decisions', as: PARTNER, change: async (page) => {
    const b = page.locator('button[data-approve]'); await reachStep(page, b); await b.first().click(); } }, // approve the first invoice of the run
  { slug: 'erp-posting', key: 'erp-posting', field: 'decisions', as: REVIEWER, change: async (page) => {
    await page.locator('button[data-approve=p01]').click(); } }, // the reviewer approves an entry prepared by someone else
  { slug: 'code-mapping', key: 'code-mapping', field: 'decisions', change: async (page) => {
    const b = page.locator('button[data-map=u1]'); await reachStep(page, b); await b.click(); } }, // map a code the last import did not know
  { slug: 'bank-account-check', key: 'bank-account-check', field: 'decisions', change: async (page) => {
    await page.locator('nav.steps button').nth(1).click(); await page.locator('[data-id=b03] .bc-open').click();
    await page.locator('[data-id=b03] [data-act=block]').click(); } }, // block the account that belongs to another company
  { slug: 'time-saved', key: 'time-saved', field: 'decisions', change: async (page) => {
    await page.locator('input[data-field="in.clients"]').fill('9'); } }, // change the number of clients
];

for (const m of modules) {
  test(`${m.slug}: a change persists across a reload and is reset to the seed`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') errors.push(c.text()); });
    if (m.as) await page.addInitScript(a => { localStorage.setItem('demo-signin', JSON.stringify({ who: a.who })); localStorage.setItem('demo-role', a.role); }, m.as);
    await page.goto(`/${m.slug}/`, { waitUntil: 'networkidle' });
    expect(await store(page)).toBeNull(); // seed data: nothing stored yet

    await m.change(page);
    const size = async () => Object.keys((await store(page))?.data[m.key]?.[m.field] ?? {}).length;
    await expect.poll(size).toBeGreaterThan(0);

    await page.reload({ waitUntil: 'networkidle' });
    expect(await size()).toBeGreaterThan(0);

    await page.locator('[data-user-menu]').click(); // reset is in the user menu (#142)


    await page.getByRole('button', { name: /Reset demo data|Vrati početne podatke|Врати почетне податке/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /^(Reset|Vrati|Врати)$/ }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect.poll(async () => await store(page)).toBeNull();
    expect(errors).toEqual([]);
  });
}

test('automation map and roles load from the API', async ({ page }) => {
  await page.goto('/roles/', { waitUntil: 'networkidle' });
  const roles = await page.evaluate(async () => (await fetch('/api/roles')).json());
  expect(roles.data.limit).toBe(200000);
  expect(roles.data.perms.owner.approve).toBeNull();
  await expect(page.locator('table.matrix-t')).toBeVisible();
  await page.goto('/automation-map/', { waitUntil: 'networkidle' });
  expect((await page.evaluate(async () => (await fetch('/api/automation-map')).json())).data.processes.length).toBeGreaterThan(5);
  await expect(page.locator('.matrix')).toBeVisible();
  expect(await store(page)).toBeNull();
});

// Client view (#83): an action on the client side shows on the accountant side and in the log, survives a reload and is reset.
test('client view: an upload, approval and answer reach the accountant side and persist', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') errors.push(c.text()); });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/client-view/', { waitUntil: 'networkidle' });
  expect(await store(page)).toBeNull();
  const badge = async (side: string) => Number(await page.locator(`.cv-badge[data-count=${side}]`).innerText());
  const before = await badge('client');
  expect(await badge('firm')).toBe(0);

  await page.locator('input[data-upload]').setInputFiles({ name: 'receipt.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(2048, 1) });
  await page.locator('[data-bill=b1] button').click();
  await page.locator('[data-q=q1] textarea').fill('Pump repair.');
  await page.locator('[data-q=q1] button').click();
  await expect.poll(() => badge('firm')).toBe(3);
  expect(await badge('client')).toBe(before - 3);
  await expect(page.locator('ul.audit li')).toHaveCount(3);

  await page.locator('.cv-seg button[data-side=firm]').click();
  await expect(page.locator('.cv-inbox li')).toHaveCount(3);
  await expect(page.locator('.cv-inbox')).toContainText('receipt.jpg');

  await expect.poll(async () => Object.keys((await store(page))?.data['client-view']?.decisions ?? {}).length).toBe(3);
  await page.reload({ waitUntil: 'networkidle' });
  expect(await badge('firm')).toBe(3);

  await page.locator('[data-user-menu]').click(); // reset is in the user menu (#142)


  await page.getByRole('button', { name: /Reset demo data|Vrati početne podatke|Врати почетне податке/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /^(Reset|Vrati|Врати)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect.poll(() => badge('firm')).toBe(0);
  expect(errors).toEqual([]);
});

// Sign-in (#88, #89, #145): a first visit starts as the default person on her home page; switching person from the user
// menu lands a client on their own company; the switches and the admin's actions reach the system log.
test('sign in: default person, switch to a client and the admin, connector retry and view-as are logged', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') errors.push(c.text()); });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-card]')).toHaveCount(0);
  await expect(page.locator('[data-demo-notice]')).toHaveCount(1);
  await expect(page.locator('[data-user-menu]')).toHaveAttribute('title', /Ana Petrović/);
  expect(await store(page)).toBeNull(); // the default sign-in is not a choice, so nothing is logged

  await page.locator('[data-user-menu]').click();
  await expect(page.locator('[data-switch=firm-accountant]')).toHaveAttribute('aria-current', 'true');
  await page.locator('[data-switch=client-c3-user]').click();
  await expect(page).toHaveURL(/\/client-view\/$/);
  await expect(page.locator('.cv-brand')).toContainText('Hotel Obala');
  await expect(page.locator('[data-sec=numbers]')).toHaveCount(0);
  await expect(page.locator('[data-locked]')).toHaveCount(1);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-user-menu]')).toHaveAttribute('title', /Luka/);

  await page.locator('[data-user-menu]').click();
  await page.locator('[data-switch=admin]').click();
  await expect(page).toHaveURL(/\/admin\/$/);
  await page.locator('nav#steps button').nth(2).click();
  await page.locator('[data-conn=k06] summary').click();
  await page.locator('[data-retry=k06]').click();
  await page.locator('nav#steps button').nth(0).click();
  await page.locator('[data-viewas-user=u-c1-admin]').click();
  await expect(page.locator('[data-viewas]')).toBeVisible();
  await page.locator('[data-return-admin]').click();
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect.poll(async () => ((await store(page))?.data.admin?.log ?? []).map((e: { action: string }) => e.action).sort().join(','))
    .toBe(['retried', 'signedIn', 'signedIn', 'viewAs', 'viewAsEnd'].sort().join(','));
  expect(errors).toEqual([]);
});

// Document intake (#111): a duplicate is discarded and a document routed; both persist across a reload and are reset.
test('document intake: a decision persists across a reload and is reset to the seed', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') errors.push(c.text()); });
  await page.goto('/document-intake/', { waitUntil: 'networkidle' });
  expect(await store(page)).toBeNull();
  const b = page.locator('button[data-discard=d1]'); await reachStep(page, b); await b.click();
  const size = async () => Object.keys((await store(page))?.data['document-intake']?.decisions ?? {}).length;
  await expect.poll(size).toBe(1);
  await page.reload({ waitUntil: 'networkidle' });
  expect(await size()).toBe(1);
  await page.locator('[data-user-menu]').click(); // reset is in the user menu (#142)

  await page.getByRole('button', { name: /Reset demo data|Vrati početne podatke|Врати почетне податке/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /^(Reset|Vrati|Врати)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect.poll(async () => await store(page)).toBeNull();
  expect(errors).toEqual([]);
});

// Connector configuration (#93, #110): saving and renewing persist in this screen's state and in the shared connector store (admin).
test('connectors: save and renew persist and update the admin connector store', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') errors.push(c.text()); });
  await page.goto('/connectors/c3/dynamics/', { waitUntil: 'networkidle' });
  await page.locator('#cn-sched').selectOption('hourly');
  await page.locator('[data-save-btn]').click();
  await page.locator('[data-renew]').click();
  await expect.poll(async () => Object.keys((await store(page))?.data.connectors?.decisions ?? {}).length).toBeGreaterThan(0);
  await expect.poll(async () => (await store(page))?.data.admin?.decisions?.['conn:k06']?.access?.expires ?? '').toBe('2027-11-30');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-access]')).toHaveAttribute('data-access', 'valid');
  expect(errors).toEqual([]);
});
