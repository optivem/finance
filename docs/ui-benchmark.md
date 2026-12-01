# UI benchmark: six finance products

Research for [#144](https://github.com/optivem/finance/issues/144). No app code changes. Shared demo rules: [demo-constraints.md](demo-constraints.md). Earlier groundwork: [look-and-feel-review.md](look-and-feel-review.md) (most of its change list has shipped since: page header, KPI deltas, "Needs attention", one chip scale, compact step line).

## Purpose

Check how our demo looks next to products a finance viewer already knows, and name the few visual changes that would close the largest gaps. We compare look and feel only (layout, density, colour, typography, mobile), not features.

## Method

- **Products:** Xero, QuickBooks Online, Pennylane, Ramp, Pleo, Dext. Together they cover bookkeeping (Xero, QuickBooks, Pennylane), spend and payables (Ramp, Pleo) and document capture (Dext), which matches our screens.
- **Sources:** only public marketing pages, the product visuals on them and public product tours, viewed on 2026-12-01 at 1280 px. No sign-ups, no logins. The QuickBooks page did not load in the browser (connection error), so its row is based on the page text and on its well-known public screens; treat it as "typical", not freshly verified.
- **Copyright:** third-party screenshots are not stored in this repo. Each product is described in words, with links.
- **Ours:** the current `main` build, English, light theme, signed in as an admin, at 390 px and 1280 px (first viewport only).

## The six products

**Xero** ([bank reconciliation](https://www.xero.com/us/accounting-software/reconcile-bank-transactions/), [features](https://www.xero.com/us/accounting-software/)). White, airy pages with a deep navy and bright blue palette and a rounded geometric sans. The product visual is a thin, quiet table of statement lines: amount right-aligned, then a small blue label saying *how* the line was matched (Rule, Match, Memory, Prediction, Manual) with a sparkle icon for the AI ones. Hovering a label shows a one-line dark tooltip with the reason. A per-account panel shows statement balance, balance in Xero and lines left to reconcile. A floating pill reports "96 statement lines reconciled by JAX".

**QuickBooks Online** ([accounting](https://quickbooks.intuit.com/accounting/), [bills](https://quickbooks.intuit.com/accounting/manage-bills/)). Green brand accent on white; a left navigation, top search and a "+ New" button. Dashboards are widget cards (profit and loss, expenses, invoices with overdue / paid bars). The bills view promises "what you owe, when, and to who, at a glance": a list with due dates, status words and a separate "Sent payments" tab with date, method and amount.

**Pennylane** ([home](https://www.pennylane.com/en)). Calm, warm off-white with dark green ink and one bright green accent. Product visuals are small floating cards: a large balance figure in a light weight ("250,236.40 €") with a muted caption ("Live balance across 4 bank accounts"), alert cards with a coloured word chip (Risk, Opportunity, Alert), a thin green progress line under "84% Reconciled automatically", and a dense vertical-bar sparkline. Pill tabs ("Overview / Alerts / Opportunities"). Very little colour; numbers are the visual.

**Ramp** ([accounts payable](https://ramp.com/accounts-payable)). Near-monochrome: black text, light grey surfaces, one acid-yellow accent for calls to action. The hero visual is a long list of bills, one slim row each: vendor logo, vendor name, amount, date, invoice number and a small green check, every row with a thin green outline as it is "routed to approvals". A second visual shows an invoice dropped onto a large document pane next to a draft-invoice form. Big, light-weight headings; extreme density in the product shots.

**Pleo** ([how it works](https://www.pleo.io/en/how-it-works), [features](https://www.pleo.io/en/features)). Mobile-first. Black and white with a soft pink accent. Every product tile is a short white list: merchant name, person in grey below it, a grey category pill, amount with the currency code in small caps ("320.00 GBP"). Approval flows are shown as a person card with limits per spend type in a two-column list. A phone in hand capturing a receipt is the lead image; the phone screen is a single item with one big amount on top.

**Dext** ([Prepare](https://dext.com/en/products/prepare)). Warm terracotta and orange on light grey, a heavy rounded headline font. The product tour shows a dark left sidebar with grouped sections (Costs, Sales, Expense reports, Bank) and a right-side "Add documents" drawer with tabs. The inbox list uses small green "Ready" chips, then supplier, currency and amount, then category. The phone app is a full-screen camera with a "Single / Multiple / Combination" segmented chip and one shutter button.

## Our screens today

| View | 1280 px | 390 px |
| --- | --- | --- |
| Home | ![Home, 1280 px](ui-benchmark/home-1280.png) | ![Home, 390 px](ui-benchmark/home-390.png) |
| Queue: supplier invoices, step 4 | ![Supplier invoice queue, 1280 px](ui-benchmark/queue-1280.png) | ![Supplier invoice queue, 390 px](ui-benchmark/queue-390.png) |
| Audit log on the queue (step 5, after one approval) | ![Audit log, 1280 px](ui-benchmark/audit-log-1280.png) | ![Audit log, 390 px](ui-benchmark/audit-log-390.png) |
| CFO dashboard | ![CFO dashboard, 1280 px](ui-benchmark/cfo-dashboard-1280.png) | ![CFO dashboard, 390 px](ui-benchmark/cfo-dashboard-390.png) |

## Visual language side by side

| Aspect | Xero | QuickBooks | Pennylane | Ramp | Pleo | Dext | **Ours** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Typography** | Rounded geometric sans, bold navy headings | Plain sans, bold figures | Light-weight large figures, small muted captions | Large light headings, tiny dense table text | Clean grotesk, amounts in regular weight | Heavy rounded headings, plain body | System sans, bold 26 px titles, bold KPI figures; tabular numbers |
| **Density** | Medium; thin table rows | Medium | Low (cards), figures dominate | Very high in lists (~30 px rows) | Medium; short lists of 3 to 5 rows | Medium | Low in queues: one card of ~140 px per item with a full reason paragraph |
| **Colour and state colours** | Navy + bright blue; labels for match source | Green accent; status words | Off-white, dark green, one bright green; word chips Risk / Opportunity / Alert | Monochrome + one yellow; green tick for done | Black/white + pink; green dot for synced | Terracotta/orange; green "Ready" chip | Navy primary, strong dark green and brown blocks; chips with dot + word (good); large saturated bar charts |
| **Tables / lists** | Slim table, amount right, method label | List with due date and status | Few rows, mostly cards | One row per bill: logo, name, amount, date, ref, status tick | Name + grey sub-line, category pill, amount + currency | Chip, supplier, currency, amount, category | Cards with label, party, document, amount, reason, confidence bar and two buttons |
| **Empty / done states** | "96 lines reconciled by JAX" pill | Short line + next action | "84% reconciled automatically" + progress line | Green ticks on every row | n/a on page | Onboarding checklist ("Get started 0/4") | All-clear card per queue with totals and next step (good) |
| **Navigation** | Top bar with menus | Left nav + top search + "+ New" | Pill tabs inside cards | Slim icon rail in product, top bar on site | Top bar | Dark grouped sidebar + right drawer | Light grouped sidebar with count badges (good), step line per module |
| **Number formatting** | 2 decimals, no currency in rows | Currency symbol, 2 decimals | "250,236.40 €", locale-aware | "$33,750" whole units in lists | "320.00 GBP", code in small caps | "GBP 24.02" code first | Mixed: full integers "14,729,150 RSD" on home, compact "234.4 M" on CFO, "141,600.00 RSD" in queues |
| **Mobile layout** | Native app (not shown) | Native app (not shown) | n/a on page | Native app (not shown) | Phone first: one item, one big amount, one action | Phone camera with one shutter button | Same web layout stacked: on home the demo notice fills the first screen; in the queue no item is visible before scrolling |
| **Overall feel** | Friendly, light, trustworthy | Familiar small-business tool | Calm, premium, numbers-first | Fast, dense, engineered | Consumer-grade, mobile | Warm, practical inbox | Clear and well labelled, but heavy: many bordered cards, bold text and strong colour blocks compete; reads as a guided demo more than a tool |

What we already do as well as the set: grouped sidebar with count badges, "Needs attention" counts linking into queues, KPI deltas against a named period, chips with dot + word, an all-clear state with totals, the AI reason shown next to every suggestion.

## Top 5 gaps (ranked), each as a proposed issue

1. **Phones: show the work in the first screen** — what it shows: on a 390 px phone the first screen of home and of every queue shows a KPI and the first item, like Pleo and Dext, instead of the demo notice, the CSV button, the role picker and the bulk banner. Scope: collapse the demo notice to one line on phones after it was seen once; move "Export to Excel (CSV)", "Working as" and "Roles and approval limits" into one "More" menu in the step header on phones; the bulk-confirm card becomes a slim bar. Home and the queue screens (supplier invoices, bank reconciliation, journal entry testing, CFO variance comments).
2. **Queues as compact rows with a detail pane** — what it shows: one slim row per item (party, document, amount, chip, confidence) like Ramp's bill list and Xero's reconciliation table; the reason and Approve / Reject open in a side pane (desktop) or a sheet (phone), so 10+ items fit in one screen. Scope: `SuggestionQueue` and its CSS; the card layout stays as the phone fallback only if the row cannot fit; all queue screens.
3. **Source document next to the extracted fields** — what it shows: for supplier invoices and document intake, a mock invoice image (generated, made-up data) on the left and the read fields on the right with the doubtful field highlighted, as Ramp and Dext do. Scope: one shared `DocumentPane` component in `src/module-template/`, used in supplier invoices step 2 and 4 and in document intake; on phones the document collapses to a thumbnail that opens full screen.
4. **Audit log as a table with a "decided by" label** — what it shows: columns time, who, subject, before → after, and a small label for how it was decided (Rule, AI suggestion, Person), with the reason on hover/tap, like Xero's Rule / Match / Memory / Prediction labels. Today the row wraps mid-sentence ("Pending → / Approved") and mixes a monospace date with body text. Scope: `AuditLog.tsx` and its CSS; becomes a stacked list on phones; all screens that use `AuditLog`.
5. **Calmer charts and one number format per context** — what it shows: the impact charts as thin bars or sparklines in a light tint with one accent (as Pennylane), instead of full-height dark green and brown blocks; and one rule for amounts: compact with unit ("14.7 M RSD") in KPI tiles everywhere, full with two decimals in lists and tables. Scope: the "Impact since go-live" charts (supplier invoices, bank reconciliation, month-end close, VAT readiness, automation map, home agency impact), `KpiTiles` formatting on home and CFO dashboard, and the shared money formatter.

Each follow-up issue carries the usual responsiveness gate (390 / 768 / 1280 px, light and dark).
