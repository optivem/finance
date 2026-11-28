// Generates docs/screenshots/<screen>-<step>-<width>.png from the built dist/ (run `npm run build` first).
// Usage: node scripts/screenshots.mjs   (locally uses the installed Chrome; CI unset)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'docs', 'screenshots');
const port = 4179;
const base = `http://localhost:${port}`;
const widths = [360, 1280];

const slugs = [...fs.readFileSync(path.join(root, 'src/registry/modules.ts'), 'utf8').matchAll(/slug:\s*"([^"]+)"/g)].map(m => m[1]);

fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.png')) fs.rmSync(path.join(out, f));

const server = spawn(process.execPath, ['tests/smoke/server.mjs'], { env: { ...process.env, PORT: String(port), SITE_DIR: 'dist' }, stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(base); break; } catch { await new Promise(r => setTimeout(r, 100)); } }

const t0 = Date.now();
let shots = 0;
const problems = [];
const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
try {
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light', locale: 'en-US', reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { try { localStorage.setItem('demo-lang', 'en'); } catch {} });
    const page = await ctx.newPage();
    const snap = async name => { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: true }); shots++; };

    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await snap('home');

    for (const slug of slugs) {
      await page.goto(`${base}/${slug}/`, { waitUntil: 'networkidle' });
      const tabs = page.locator('nav#steps button');
      const n = await tabs.count();
      if (n === 0) { problems.push(`${slug}: no step nav, captured as step 1`); await snap(`${slug}-1`); continue; }
      for (let i = 0; i < n; i++) {
        await tabs.nth(i).click();
        await page.locator('nav#steps button').nth(i).and(page.locator('[aria-current="step"]')).waitFor();
        await page.waitForTimeout(150);
        await snap(`${slug}-${i + 1}`);
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(`${shots} screenshots in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (problems.length) console.log('Notes:\n' + problems.join('\n'));
