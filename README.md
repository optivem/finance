# Finance

One application for finance teams: bookkeeping, tax, month-end close, review and controlling in a single workspace, with invented data and a Serbian (Cyrillic) switch. Live at **https://finance.optivem.com**.

The workspace opens on a dashboard for November 2026 (VAT deadline 15 Dec 2026): six invented clients, one row each, with supplier invoices, bank reconciliation and VAT readiness per client. A left sidebar (a top bar and drawer on phones) groups the modules by the accountant's month. Serbian strings are kept in Latin script in `data.js` and shown in Cyrillic by `shared/cyrillic.js`.

## Structure

The deployable site lives in `app/`; the repo root only holds repo files (`README.md`, `CLAUDE.md`, `wrangler.toml`, `.claude/`, `docs/`). Paths below are site URLs, served from `app/`.

| Path | What it is |
|---|---|
| `/` | Workspace dashboard (client x module grid, today list). Reads the modules' `data.js`, so numbers match. |
| `/supplier-invoices/` | Bookkeeping: an accounting firm's November invoices for six clients from SEF, email and scans: AI field extraction with per-field confidence, rule checks (tax ID check digit, VAT maths, duplicates, SEF presence, purchase order), AI suggestions for exceptions with human approval, the posting an approval creates, audit log, time saved, CSV export. |
| `/expense-checks/` | Obligations: November 2026 travel orders (putni nalog) for the six clients: six rules over every line (daily allowance above the limit, mileage above the rate, receipt outside the trip dates, receipt missing, duplicate line, above the client's policy limit) plus an AI flag for private or unclear purchases; an approver returns each flag with a note or accepts it with a reason, time saved per client, findings by rule, decision log, CSV export. Allowance limit and mileage rate are invented. |
| `/bank-reconciliation/` | Bookkeeping: statements for six clients (with the Excel sheet they replace), then bank statement vs. ERP open items: rule-based matching, AI suggestions with reason and confidence, human approval, manual queue, audit log, CSV export, the same flow mapped to Power Automate. |
| `/vat-readiness/` | Tax: November 2026 ledger vs. SEF for the same six clients: six difference types, AI suggestions with human approval that change readiness and a draft PPPDV summary with key POPDV boxes (never filed), audit log, CSV export. |
| `/month-end-close/` | Close: November 2026 close checklist for the six clients by area (bank, suppliers, customers, accruals, fixed assets, VAT, intercompany, reporting) with owners and due working day; bank, supplier and VAT tasks take their status from those modules. AI summary and suggested next action per blocker with reason and confidence, confirm/reject that moves the forecast close day (target WD+5, WD+9 before), decision log, CSV export. |
| `/journal-entry-testing/` | Review: the finance team's pre-audit check of the November 2026 journal for the six clients: rules flag weekend/holiday postings, round amounts, unusual account pairs, rare manual posters and entries in the last 2 days before close; AI risk score with reason and confidence; keep as finding (note) or clear (reason), coverage and findings by rule, time saved vs. manual sampling, audit log, CSV export. |
| `/cfo-dashboard/` | Controlling: November 2026 management view for the six clients: revenue, gross margin, EBITDA, cash, DSO/DPO with traffic lights vs. budget and October, 12-month trend (inline SVG) and budget vs. actual by P&L line. AI variance comments (above ±10% and ±500,000 RSD) with the accounts behind them and a confidence, accept/edit/reject into the management pack notes, time saved per client, decision log, CSV export. |
| `/roles/` | Controlling: invented roles and a per-payment approval limit, shown as a role-by-action matrix (post, approve, VAT, export); a "Try it as" switch kept in the browser that supplier invoices and bank reconciliation read, greying out buttons the role may not use and logging refused attempts; the AI assistant holds no approval right. |
| `/automation-map/` | Planning: eleven finance processes of an invented firm scored 1-5 (hours, errors, rule clarity, data), an impact vs. effort quadrant matrix, a ranked list linking built demos and planned issues, CSV export. |
| `/shared/` | `shell.js` + `shell.css` (app shell injected on every page, no build step), `theme.css` (tokens), `cyrillic.js`. |

## Screenshots

### Supplier invoices

![Intake: November invoices for six clients arrive from SEF, email and scans.](docs/screenshots/supplier-invoices-1-intake.png)
*1. Intake: November invoices for six clients arrive from SEF, email and scans.*

![AI reading: fields extracted from each invoice with a confidence level per field.](docs/screenshots/supplier-invoices-2-extraction.png)
*2. AI reading: fields extracted from each invoice with a confidence level per field.*

![Checks: tax ID, VAT maths, duplicates, SEF presence and purchase order are verified by rules.](docs/screenshots/supplier-invoices-3-checks.png)
*3. Checks: tax ID, VAT maths, duplicates, SEF presence and purchase order are verified by rules.*

![Exceptions: AI suggests a resolution with a reason, the accountant approves or rejects.](docs/screenshots/supplier-invoices-4-suggestions.png)
*4. Exceptions: AI suggests a resolution with a reason, the accountant approves or rejects.*

![Result: VAT-return readiness per client, time saved, decision log and CSV export.](docs/screenshots/supplier-invoices-5-result.png)
*5. Result: VAT-return readiness per client, time saved, decision log and CSV export.*

### Bank reconciliation

![Clients: per-client overview of the statement, with an Excel view of the before state.](docs/screenshots/bank-reconciliation-1-overview.png)
*1. Clients: per-client overview of the statement, with an Excel view of the before state.*

![Import: the bank statement loaded next to the ERP open items.](docs/screenshots/bank-reconciliation-2-statement.png)
*2. Import: the bank statement loaded next to the ERP open items.*

![Automatic matches: rule-based matching clears most transactions.](docs/screenshots/bank-reconciliation-3-matching.png)
*3. Automatic matches: rule-based matching clears most transactions.*

![AI suggestions: unclear cases with a reason, confidence and the posting an approval creates.](docs/screenshots/bank-reconciliation-4-suggestions.png)
*4. AI suggestions: unclear cases with a reason, confidence and the posting an approval creates.*

![Manual handling: cases neither rules nor AI can resolve go to a person.](docs/screenshots/bank-reconciliation-5-manual.png)
*5. Manual handling: cases neither rules nor AI can resolve go to a person.*

![Result: share automated, time saved, errors caught, decision log and CSV export.](docs/screenshots/bank-reconciliation-6-result.png)
*6. Result: share automated, time saved, errors caught, decision log and CSV export.*

### VAT readiness

![Clients: VAT period, deadline, differences and readiness per client.](docs/screenshots/vat-readiness-1-overview.png)
*1. Clients: VAT period, deadline, differences and readiness per client.*

![SEF vs. ledger: rule-based matching and the six difference types.](docs/screenshots/vat-readiness-2-matching.png)
*2. SEF vs. ledger: rule-based matching and the six difference types.*

![AI suggestions: reason, confidence and effect on the draft; low confidence flagged for checking.](docs/screenshots/vat-readiness-3-suggestions.png)
*3. AI suggestions: reason, confidence and effect on the draft; low confidence flagged for checking.*

![Draft return: simplified PPPDV summary and key POPDV boxes, marked draft for review, never filed.](docs/screenshots/vat-readiness-4-draft.png)
*4. Draft return: simplified PPPDV summary and key POPDV boxes, marked draft for review, never filed.*

![Result: readiness per client, time saved, decision log and CSV export.](docs/screenshots/vat-readiness-5-result.png)
*5. Result: readiness per client, time saved, decision log and CSV export.*

## Run locally

Plain HTML/CSS/JS, no build step. Serve the `app/` folder (the dashboard reads the modules' `data.js` with `fetch`, so opening the file directly will not show its numbers):

```bash
npx serve app
```

## Hosting

Cloudflare Pages project `optivem-finance` (`optivem-finance.pages.dev`), connected to this repo (production branch `main`, no build command, output directory `app`, set in `wrangler.toml` so it is versioned with the code). `finance.optivem.com` is a `CNAME` to `optivem-finance.pages.dev`, set in Bluehost **Advanced DNS** (the authoritative store, not cPanel Zone Editor).
