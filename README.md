# Demos

Static mockups with invented data, showing how processes can be automated. Live at **https://demo.optivem.com**.

Demos are grouped by service line (`/accounting/`, `/tax/`, later `/audit/`, `/advisory/`). Each one is in English with a Serbian (Cyrillic) switch; Serbian strings are kept in Latin script in `data.js` and shown in Cyrillic by `shared/cyrillic.js`.

| Demo | What it shows |
|---|---|
| [Supplier invoices](accounting/supplier-invoices/) | An accounting firm's November invoices for six clients from SEF, email and scans: AI field extraction with per-field confidence, rule checks (tax ID check digit, VAT maths, duplicates, SEF presence, purchase order), AI suggestions for exceptions with human approval, VAT-return readiness per client, the posting an approval creates, audit log, time saved, CSV export. |
| [Bank reconciliation](accounting/bank-reconciliation/) | Statements for six clients (with the Excel sheet it replaces), then bank statement vs. ERP open items: rule-based matching, AI suggestions with a reason and confidence, human approval with the posting it creates, manual queue, audit log, time saved, errors caught, CSV export, and the same flow mapped to Power Automate. |
| [VAT readiness](tax/vat-readiness/) | November 2026 purchase and sales ledger vs. SEF for the same six clients: rule-based matching, six difference types (missing in ledger or SEF, duplicate, amount/VAT mismatch, wrong period, reverse charge for an EUR supplier), AI suggestions with reason and confidence (low confidence flagged for checking), human approval that changes readiness and the draft return, a draft PPPDV summary with key POPDV boxes (never filed), audit log, time saved per client, CSV export. |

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

Plain HTML/CSS/JS, no build step. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Hosting

Cloudflare Pages project `optivem-demo` (`optivem-demo.pages.dev`), connected to this repo (production branch `main`, no build command, output directory `/`). `demo.optivem.com` is a `CNAME` to `optivem-demo.pages.dev`, set in Bluehost **Advanced DNS** (the authoritative store, not cPanel Zone Editor).
