# Finance

[![pipeline](https://github.com/optivem/finance/actions/workflows/pipeline.yml/badge.svg)](https://github.com/optivem/finance/actions/workflows/pipeline.yml)

One application for finance teams: bookkeeping, tax, month-end close, review and controlling in a single workspace, with invented data and a Serbian (Cyrillic) switch. Live at **https://finance.optivem.com**.

Part of [Optivem demos](https://demo.optivem.com). This repo follows the [demo-app standard](https://github.com/optivem/demo#the-demo-app-standard).

The workspace opens on a home page for November 2026 (VAT deadline 15 Dec 2026): key facts, the six invented clients and the modules grouped by the accountant's month. A left sidebar (a top bar and drawer on phones) holds the same groups. UI text lives in i18n JSON files; Serbian is stored in Latin script and shown in Cyrillic.

## Structure

The site is **Vite + React + TypeScript + Tailwind + shadcn/ui** (`src/`). `npm run build` writes it to `dist/`, and every URL below is a route of the one React app.

- `src/registry/modules.ts`: the typed module list behind the home page and sidebar.
- `src/screens/<screen>/`: a screen (`index.tsx`, typed `data.ts`, `i18n/en.json` + `sr.json`); routes and translations are picked up automatically.
  - Exceptions to the standard file set (`index.tsx`, `data.ts`, `logic.ts`, `style.css`, `i18n/`): `security` has no `logic.ts` (a static page with no rules); `start` has no `data.ts` or `logic.ts` (its people, roles and brand come from `src/lib/session.ts`, `src/lib/permissions.ts` and `src/lib/brand.ts`).
- `scripts/check-i18n.mjs`: fails the build on a missing English or Serbian key.
- `tests/smoke/` + `.github/workflows/pipeline.yml`: Playwright smoke test of every linked page (360/1280px, light/dark, every language in `LANGS`) on every push to `main`.

| Path | What it is |
|---|---|
| `/` | Home: November 2026 facts, the six invented clients and the modules by area (React). |
| `/supplier-invoices/` | Bookkeeping: an accounting firm's November invoices for six clients from SEF, email and scans: AI field extraction with per-field confidence, rule checks (tax ID check digit, VAT maths, duplicates, SEF presence, purchase order), AI suggestions for exceptions with human approval, the posting an approval creates, audit log, time saved, CSV export. |
| `/expense-checks/` | Obligations: November 2026 travel orders (putni nalog) for the six clients: six rules over every line (daily allowance above the limit, mileage above the rate, receipt outside the trip dates, receipt missing, duplicate line, above the client's policy limit) plus an AI flag for private or unclear purchases; an approver returns each flag with a note or accepts it with a reason, time saved per client, findings by rule, decision log, CSV export. Allowance limit and mileage rate are invented. |
| `/bank-reconciliation/` | Bookkeeping: statements for six clients (with the Excel sheet they replace), then bank statement vs. ERP open items: rule-based matching, AI suggestions with reason and confidence, human approval, manual queue, audit log, CSV export, the same flow mapped to Power Automate. |
| `/vat-readiness/` | Tax: November 2026 ledger vs. SEF for the same six clients: six difference types, AI suggestions with human approval that change readiness and a draft PPPDV summary with key POPDV boxes (never filed), audit log, CSV export. |
| `/month-end-close/` | Close: November 2026 close checklist for the six clients by area (bank, suppliers, customers, accruals, fixed assets, VAT, intercompany, reporting) with owners and due working day; bank, supplier and VAT tasks take their status from those modules. AI summary and suggested next action per blocker with reason and confidence, confirm/reject that moves the forecast close day (target WD+5, WD+9 before), decision log, CSV export. |
| `/journal-entry-testing/` | Review: the finance team's pre-audit check of the November 2026 journal for the six clients: rules flag weekend/holiday postings, round amounts, unusual account pairs, rare manual posters and entries in the last 2 days before close; AI risk score with reason and confidence; keep as finding (note) or clear (reason), coverage and findings by rule, time saved vs. manual sampling, audit log, CSV export. |
| `/cfo-dashboard/` | Controlling: November 2026 management view for the six clients: revenue, gross margin, EBITDA, cash, DSO/DPO with traffic lights vs. budget and October, 12-month trend (inline SVG) and budget vs. actual by P&L line. AI variance comments (above ±10% and ±500,000 RSD) with the accounts behind them and a confidence, accept/edit/reject into the management pack notes, time saved per client, decision log, CSV export. |
| `/roles/` | Controlling: invented roles and a per-payment approval limit, shown as a role-by-action matrix (post, approve, VAT, export); a "Try it as" switch kept in the browser that supplier invoices and bank reconciliation read, greying out buttons the role may not use and logging refused attempts; the AI assistant holds no approval right. |
| `/automation-map/` | Planning: eleven finance processes of an invented firm scored 1-5 (hours, errors, rule clarity, data), an impact vs. effort quadrant matrix, a ranked list linking built demos and planned issues, CSV export. |

## Screenshots

Generated from the built app (light mode, English) by `npm run screenshots`: every step of every screen at 360px and 1280px is in `docs/screenshots/` as `<screen>-<step>-<width>.png`. Below: step 1 at 360px, linked to the 1280px version.

[Home](docs/screenshots/home-1280.png)

![Home](docs/screenshots/home-360.png)

### Supplier invoices

[![Supplier invoices, step 1](docs/screenshots/supplier-invoices-1-360.png)](docs/screenshots/supplier-invoices-1-1280.png)

### Expense checks

[![Expense checks, step 1](docs/screenshots/expense-checks-1-360.png)](docs/screenshots/expense-checks-1-1280.png)

### Bank reconciliation

[![Bank reconciliation, step 1](docs/screenshots/bank-reconciliation-1-360.png)](docs/screenshots/bank-reconciliation-1-1280.png)

### VAT readiness

[![VAT readiness, step 1](docs/screenshots/vat-readiness-1-360.png)](docs/screenshots/vat-readiness-1-1280.png)

### Month-end close

[![Month-end close, step 1](docs/screenshots/month-end-close-1-360.png)](docs/screenshots/month-end-close-1-1280.png)

### Journal entry testing

[![Journal entry testing, step 1](docs/screenshots/journal-entry-testing-1-360.png)](docs/screenshots/journal-entry-testing-1-1280.png)

### CFO dashboard

[![CFO dashboard, step 1](docs/screenshots/cfo-dashboard-1-360.png)](docs/screenshots/cfo-dashboard-1-1280.png)

### Roles

[![Roles, step 1](docs/screenshots/roles-1-360.png)](docs/screenshots/roles-1-1280.png)

### Automation map

[![Automation map, step 1](docs/screenshots/automation-map-1-360.png)](docs/screenshots/automation-map-1-1280.png)

## Run locally

Node 22:

```bash
npm ci              # install
npm run dev         # dev server with hot reload
npm run build       # i18n check + type check + build to dist/
npm run preview     # serve the built dist/
npm run test:smoke  # Playwright smoke tests against dist/ (uses the installed Chrome locally)
```

## Share a link in a language

Add `?lang=de` (or `?language=de`) to any address to open the demo in that language: `en`, `de`, `fr` or `sr` (upper or lower case). The link wins over the language stored in the browser and is stored like a manual switch. Unknown values are ignored. The parameter is removed from the address bar after loading (other parameters and the `#` part stay), so a later manual switch is not overridden on reload. Example: `https://finance.optivem.com/vat-readiness/?lang=fr`.

## Hosting

Cloudflare Pages project `optivem-finance` (`optivem-finance.pages.dev`), connected to this repo (production branch `main`, build command `npm run build`, output directory `dist`, set in `wrangler.toml` so it is versioned with the code). `finance.optivem.com` is a `CNAME` to `optivem-finance.pages.dev`, set in Bluehost **Advanced DNS** (the authoritative store, not cPanel Zone Editor).
