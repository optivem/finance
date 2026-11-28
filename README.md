# Demos

Static mockups with invented data, showing how processes can be automated. Live at **https://demo.optivem.com**.

Demos are grouped by service line (`/accounting/`, later `/tax/`, `/audit/`, `/advisory/`). Each one is in English with a Serbian (Cyrillic) switch; Serbian strings are kept in Latin script in `data.js` and shown in Cyrillic by `shared/cyrillic.js`.

| Demo | What it shows |
|---|---|
| [Supplier invoices](accounting/supplier-invoices/) | An accounting firm's November invoices for six clients from SEF, email and scans: AI field extraction with per-field confidence, rule checks (tax ID check digit, VAT maths, duplicates, SEF presence, purchase order), AI suggestions for exceptions with human approval, VAT-return readiness per client, the posting an approval creates, time saved, CSV export. |
| [Bank reconciliation](accounting/bank-reconciliation/) | Bank statement vs. ERP open items: rule-based matching, AI suggestions with a reason and confidence, human approval, manual queue, time saved, errors caught, CSV export, and the same flow mapped to Power Automate. |

## Run locally

Plain HTML/CSS/JS, no build step. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Hosting

Cloudflare Pages project `optivem-demo` (`optivem-demo.pages.dev`), connected to this repo (production branch `main`, no build command, output directory `/`). `demo.optivem.com` is a `CNAME` to `optivem-demo.pages.dev`, set in Bluehost **Advanced DNS** (the authoritative store, not cPanel Zone Editor).
