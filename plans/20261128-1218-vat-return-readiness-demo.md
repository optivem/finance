# 2026-11-28 12:18:26 UTC — VAT return readiness demo (tax/)

## TL;DR

**Why:** demo.optivem.com only has the accounting service line. Tax advisory, the obvious next audience for a firm doing VAT for many clients, has nothing to show, and VAT readiness is the natural follow-on from the supplier-invoices demo.
**End result:** `/tax/vat-return-readiness/` is live: for several clients it compares the purchase/sales ledger with SEF, flags missing, duplicate and amount-mismatch items with an AI reason and confidence, lets an accountant resolve them, and produces a draft PDV return per client for review, with time saved measured.

## Outcomes

- A finance or tax viewer opens `/tax/vat-return-readiness/` and gets the story in two minutes: rules catch the clear differences, AI suggests on the unclear ones, a person decides, the draft return is ready, time saved is shown.
- Multi-client start screen: about 6 invented clients with their VAT period, deadline, SEF vs. ledger difference count and readiness %.
- Difference types are visible and explained: missing in the ledger, missing in SEF, duplicate, amount/VAT mismatch, wrong period, and reverse charge (EUR supplier).
- Draft PDV return per client (the key POPDV/PPPDV boxes with amounts, invented). It is clearly marked as a draft for review, never filed.
- The same responsible-AI pattern as the accounting demos: reason and confidence on every suggestion, low-confidence items flagged, an audit log, a CSV export (BOM, `;`).
- It passes the same checks as the accounting demos: 360px with no page scroll, light/dark, EN/СР.
- The root `index.html` shows Tax as live, a new `tax/index.html` lists the demo, and the README table and screenshots include it.

## ▶ Next executable step (resume here)

Step 1: design the invented dataset in `tax/vat-return-readiness/data.js`. Reuse the client names and November invoices from `accounting/supplier-invoices/data.js` so the two demos connect, and add sales invoices plus the planted differences.

## Steps

- [ ] Step 1: Dataset. Clients, VAT period (November 2026), SEF records vs. ledger records per client, and planted differences of every type. Each AI suggestion gets a reason and a confidence. Add the `T` dictionary (EN and Serbian in Latin script).
- [ ] Step 2: Screens. Copy the structure and CSS of `accounting/supplier-invoices/`. Proposed screens: 1. clients overview → 2. SEF vs. ledger matching (rules) → 3. AI suggestions on differences (approve/reject/undo) → 4. draft PDV return per client → 5. result (time saved, readiness, audit log, CSV).
- [ ] Step 3: Service-line wiring. Add `tax/index.html`, mark Tax as live in the root `index.html`, and add a row to the README table.
- [ ] Step 4: Browser check with Playwright (scratchpad, as in the accounting demos): 1280/360px, light/dark, EN/СР, KPIs update on decisions, CSV bytes. Fix what fails.
- [ ] Step 4b: Responsiveness check of **every screen of every demo** (accounting/supplier-invoices, accounting/bank-reconciliation, tax/vat-return-readiness, plus the root and service-line index pages) at 360, 390, 768 and 1280px, in portrait and landscape phone, light/dark, EN/СР. Per screen: no page horizontal scroll, no clipped or overlapping text, tables stack or scroll inside their card with nothing hidden, buttons at least 40px, step nav usable by thumb. Take a screenshot grid per screen in the scratchpad, look at it, fix what fails, and report a pass/fail table.
- [ ] Step 5: Screenshots in `docs/screenshots/` and a README section.
- [ ] Step 6: Mark the VAT row in `plans/20261128-1211-finance-demos.md` as done.

## Decisions (resolved 2026-11-28, recommendations accepted)

- **Clients:** the same 6 clients as `accounting/supplier-invoices/`, so the two demos read as one firm's end-to-end flow.
- **Sales side:** include output VAT (sales invoices via SEF) as well as input VAT.
- **Return detail:** a simplified PPPDV summary (output VAT, input VAT, payable/refund) plus 6–8 key POPDV boxes.
- **Link:** a one-line "Next: VAT readiness →" link on the supplier-invoices result screen (add it in Step 3).
