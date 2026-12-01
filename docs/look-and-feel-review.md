# Look and feel review: five accounting apps

Groundwork for [#78](https://github.com/optivem/finance/issues/78) (split from [#77](https://github.com/optivem/finance/issues/77)): how five widely used accounting products present their screens, what we should change in ours, and before/after mockups. No app code changes here; the change list below is built in a follow-up issue. Shared demo rules: [demo-constraints.md](demo-constraints.md).

## Sources and limits

- **Products:** Xero, QuickBooks Online, Sage Intacct, NetSuite, Zoho Books.
- **Method:** the plan was to read their public product pages and help articles. Those sites could not be reached from the session that wrote this review (the network allowlist blocked them), so the table below is based on **well-documented public design patterns** of these products (their marketing pages, public help-centre articles and published design-system material, as generally known), not on a fresh visit. Treat details as "typical of the product", not as a current, verified screenshot. No sign-ups, nothing paid.
- **Inspiration only:** we take shared patterns (density, page headers, status tabs, match rows), never logos, brand colours, icons, illustrations or a one-to-one layout. Our navy theme stays.

## Comparison

| Aspect | Xero | QuickBooks Online | Sage Intacct | NetSuite | Zoho Books | Shared pattern | Our demo today |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Layout and navigation** | Top menu bar, wide content area | Left navigation, collapsible; top search and "+ New" | Left/top menus by module, dense workspace | Top tab bar per role (centres), many menus | Left sidebar with modules, top search | Persistent navigation, plain page title with actions on the right | Left sidebar (good); every step opens with a tall navy "hero" band |
| **Density** | Medium, generous white space | Medium | High (enterprise lists) | High | Medium | Table rows about 40-48 px; headers small and muted | Rows fine in tables; queue cards are ~190 px tall each |
| **Home / dashboard** | Cards per bank account with "N items to reconcile", invoices owed, bills to pay, cash in/out chart | Widgets: profit and loss, expenses, bank accounts, invoices with overdue/paid bars | Configurable dashboards of charts and lists | Role dashboard of portlets: KPIs, KPI meters, reminders ("N bills to approve") | Receivables and payables summary (current vs overdue), cash-flow chart | **"What needs me" counts that link into queues**, KPIs with a comparison | KPI tiles are bare numbers; no to-do counts; home lead text falls outside the hero band |
| **KPI cards** | Number + small chart | Number + period selector | Number + trend | KPI with previous period and change % | Number + bar split | Label, value with unit, **delta vs budget / previous period** | Value coloured by tone, no unit, no comparison |
| **Tables** | Right-aligned amounts, status filter tabs, totals | Checkbox column, batch actions, sortable headers | Filters, saved views, totals, sticky headers | Saved searches, sortable, totals | Status filter dropdown, bulk actions | Right-aligned tabular amounts, **totals row**, sticky header, row hover, bulk select | Amounts right-aligned (good); no totals row, no hover, no sticky header |
| **Status chips** | Coloured status words and tabs (Draft, Awaiting payment, Paid) | Coloured status text (Overdue, Paid) | Muted text badges | Plain text status | Coloured status text | One small chip scale: neutral / ok / warn / bad / info, **word always present** | Several chip styles (`.tag.*`, confidence chips, `.shell-soon`); mostly consistent colours |
| **Bank reconciliation** | Statement line on the left, suggested match on the right, one confirm button between | "For review / Categorised / Excluded" tabs; each line has a suggested Match or Add | Match panels, rule-based auto-match, filters | Match bank data page with suggested matches | Uncategorised / categorised tabs, "best matches" | **Statement line next to its suggested match, one confirm per row, tabs with counts, balance difference on top** | A six-step tour; matches are tables and cards, the balance difference is not shown |
| **Review / approval queue** | Approval tabs with counts | Batch approve, checkbox per row | Approval lists with bulk actions | Approval reminders linking to lists | Approval filters | **Tabs with counts, checkbox + bulk action, compact rows, filter chips** | One card per item with full reason; bulk approval exists but as a separate banner |
| **Forms and invoice flow** | Inline line-item grid, totals at the bottom right | Inline grid, sticky footer with Save | Long forms, sections | Long forms, sub-tabs | Inline grid, sticky footer | Totals bottom right, primary action fixed at the bottom | Out of scope for these mockups |
| **Typography** | Sans-serif, regular weights | Sans-serif, bold numbers | Small, dense | Small, dense | Sans-serif | One sans-serif, tabular numbers, 13-14 px body, 20-24 px page title | System sans, tabular numbers (good); 26 px hero title per step |
| **Empty states** | Short line + next action | Illustration + action | Plain text | Plain text | Illustration + action | Short sentence and the next action | All-clear cards exist (`.done-card`, `.clear`), styled per screen |
| **Mobile** | Native apps, simplified lists | Native apps, card lists | Limited (web) | Limited (web / app for approvals) | Native apps | Card lists, one main action per card, **sticky bottom action bar** | Stack tables and full-width buttons (good); hero and steps push content far down |

## Change list (ranked by impact for a finance viewer)

Each item names the screen(s), and the token or shared component it touches. Items 1-4 change what a CFO or controller sees in the first five seconds.

1. **Page header instead of the navy hero band.** All screens. Replace the band from `h1, h2.hero` and `h2.hero + .lead` in `src/styles/template.css` with a compact header row: title 24 px in `--t-ink`, lead in `--t-muted`, actions on the right. Done in `StepHeading` / `ModulePage` (`src/module-template/ModulePage.tsx`). `--t-hero`, `--t-hero-ink` and `--t-hero-sub` in `theme.css` become unused. Also fixes a bug: the bare `h1` selector paints the home page title (`.page-title`) as a band, but its `.lead` is outside it (see the home "before" shot).
2. **Review queue as compact rows with status tabs and bulk select.** Bank reconciliation, supplier invoices, journal entry testing, CFO variance comments. `SuggestionQueue` and `DecisionButtons` (`src/module-template/`); `.ai`, `.ai-row`, `.ai-side`, `.ai-btns` in `template.css`; tabs with counts reuse `.tabs` in `base.css` (new count badge). One row per item: checkbox, kind, party → document, one-line reason, amount, confidence chip, Approve / Reject. "Approve N selected" lives in the toolbar; on phones in a sticky bottom bar.
3. **Bank reconciliation as match rows.** Bank reconciliation steps 3-5. A new `MatchRow` layout in `src/module-template/` (statement line | confidence | suggested match | Match / Other…), the "why" line below; tabs "To match / Matched by rules / Manual / Excluded" with counts; a balance strip on top (statement, books, difference). Uses `--t-radius-card`, the chip scale (item 8) and `.num`.
4. **KPI tiles with unit and comparison.** Home, CFO dashboard, all module overviews. `KpiTiles` (`src/module-template/KpiTiles.tsx`) gets optional `unit` and `delta` (`{ value, vs, good }`); `.kpi span` stays `--t-ink` (the tone moves to the delta arrow, `--t-success` / `--t-danger`), label above the value. Today `.kpi.good/.ai/.warn` colour the big number, which reads as "good" or "bad" without saying against what.
5. **"Needs attention" list on the home page.** Home and the sidebar. Counts that link into each queue (bank lines to match, comments to review, invoices waiting for approval, clients over plan) plus a count badge on the sidebar item. New card in `src/screens/home/`, badge style next to `.shell-soon` in `shell.css` using `--t-warn-bg` / `--t-warn`.
6. **Totals row, row hover and sticky header for tables.** Every table. `StackTable` gets an optional `footer` row; `tfoot td`, `tbody tr:hover`, `th { position: sticky }` in `template.css`; new tokens `--t-row-h` (44 px) and `--t-row-hover` in `theme.css`. One money formatter for every amount (the queue today mixes `120,000.00` with `(240.000,00)` on one line).
7. **Calmer shapes: radius and elevation tokens.** All screens. `--t-radius-card` 14 → 10 px, `--t-radius-btn` 10 → 8 px, new `--t-shadow-1` (a 1 px soft shadow) on `.card`, `.kpi`, `.panel` in `base.css` / `template.css`. Finance products read as tools, not as marketing pages; smaller radii and a light shadow give that without new colours.
8. **One status-chip scale.** All screens. `.tag` in `base.css` becomes the single chip: dot + word, tones `ok`, `warn`, `bad`, `info` and neutral from the `--t-*-bg` / `--t-*` pairs. `.tag.approved/.clear/.rejected/.warn/.prog/.dec`, `.tag.src-*` (`SourceBadge`) and `ConfidenceChip` (`confidence.tsx`) map onto it. Colour is never the only signal (the word stays, as today).
9. **Step navigation as a compact progress line.** All module screens. `.steps` in `base.css` and the nav in `ModulePage`: a thin segmented bar plus "Step 4 of 6 · Match" under the page title; the full step list stays one tap away. On phones this removes the sideways-scrolling pill row above every screen.
10. **One empty / all-clear state.** All queues. `.done-card`, `.clear` and the queue's all-clear (`SuggestionQueue`) share one pattern: one sentence, the totals that were decided, and the next action button. Tokens `--t-success-bg` / `--t-success` as today.

Not in the list: brand colour changes (the navy `--t-primary` stays), dark mode (unchanged tokens get dark values alongside), forms and the invoice entry flow (no screen in the demo needs it yet).

## Mockups

"Before" is the current build (`dist/`, light, English). "After" is a throwaway HTML mockup using the proposed tokens; it was rendered from the scratchpad and is not in `src/` or `public/`. Figures in the "after" shots are illustrative: some client figures and queue items are made up for the layout and are not the demo's data. Screens are cropped to the first viewport (1280 × 900 and 360 × 1400).

### Home / CFO dashboard

Items 1, 4, 5, 6, 8. The "after" merges the home overview with the CFO view's headline figures: KPI tiles with comparisons, a "needs attention" list and one client table with a totals row.

| Before: home (1280) | Before: CFO dashboard (1280) |
| --- | --- |
| ![Home before, 1280 px](screenshots/look-and-feel/home-before-1280.png) | ![CFO dashboard before, 1280 px](screenshots/look-and-feel/cfo-before-1280.png) |

![Home / CFO dashboard after, 1280 px](screenshots/look-and-feel/home-after-1280.png)

| Before: home (360) | Before: CFO dashboard (360) | After (360) |
| --- | --- | --- |
| ![Home before, 360 px](screenshots/look-and-feel/home-before-360.png) | ![CFO dashboard before, 360 px](screenshots/look-and-feel/cfo-before-360.png) | ![Home / CFO dashboard after, 360 px](screenshots/look-and-feel/home-after-360.png) |

### Bank reconciliation

Items 1, 3, 6, 9. The statement line sits next to its suggested match, with the reason below and one Match button; the balance difference is always visible.

| Before (1280) | After (1280) |
| --- | --- |
| ![Bank reconciliation before, 1280 px](screenshots/look-and-feel/bankrec-before-1280.png) | ![Bank reconciliation after, 1280 px](screenshots/look-and-feel/bankrec-after-1280.png) |

| Before (360) | After (360) |
| --- | --- |
| ![Bank reconciliation before, 360 px](screenshots/look-and-feel/bankrec-before-360.png) | ![Bank reconciliation after, 360 px](screenshots/look-and-feel/bankrec-after-360.png) |

### Review queue (AI suggestions)

Items 1, 2, 8, 9. Tabs with counts, filter chips by confidence, a checkbox per row and "Approve 4 selected"; the low-confidence item keeps its warning edge. On phones the bulk action moves to a sticky bottom bar.

| Before (1280) | After (1280) |
| --- | --- |
| ![Review queue before, 1280 px](screenshots/look-and-feel/queue-before-1280.png) | ![Review queue after, 1280 px](screenshots/look-and-feel/queue-after-1280.png) |

| Before (360) | After (360) |
| --- | --- |
| ![Review queue before, 360 px](screenshots/look-and-feel/queue-before-360.png) | ![Review queue after, 360 px](screenshots/look-and-feel/queue-after-360.png) |

## What shipped (#79) and where it differs from the mockups

All changes go through the tokens (`theme.css`), `base.css`, `template.css`, `shell.css` and the shared components, so every screen picks them up; screen markup changed only where a screen had to use a shared component (home, supplier invoices, bank reconciliation, CFO dashboard).

1. **Page header:** shipped as in the mockup (no band, 24px title, muted lead, optional actions in `StepHeading`). The home title and its lead now sit together.
2. **Review queue:** compact rows, tabs with counts and a checkbox per row with "Confirm N selected" in `SuggestionQueue` (month-end close). Supplier invoices and bank reconciliation got the tabs; their bulk approval stays the existing "Review and confirm" bar (role limits and the summary before confirming), not row checkboxes. Rows still show the full reason (responsible AI), so they are taller than in the mockup. Default tab is **All**, not "To review", so decided items and Undo stay in view.
3. **Bank reconciliation match rows:** **not shipped.** The `MatchRow` layout, its tabs (To match / Matched by rules / Manual / Excluded) and the balance strip are left for a follow-up; bank reconciliation has the restyled queue rows and tabs.
4. **KPI tiles:** label above, value in ink, `unit` and `delta` in `KpiTiles`; tone moved to a thin top edge. Home's facts are now KPI tiles. No screen passes a delta yet (the demo data has no prior-period figures for those tiles); the CFO dashboard keeps its per-client actual vs plan rows.
5. **Needs attention:** a home card with the open items of bank reconciliation and supplier invoices, each linking into its decision step. CFO comments, journal entries and clients over plan, and the sidebar count badge, are not in it yet.
6. **Tables:** totals row (`StackTable` `footer`, styled `<tfoot>`), row hover, sticky header and 44px rows from 900px. A header only sticks where the table scrolls in its own box (cards scroll sideways, so in a card it scrolls with the page). One money formatter (`src/lib/format.ts`) fixes the mixed formats in supplier invoices.
7. **Radius and elevation:** as proposed.
8. **Chip scale:** as proposed; dot + word.
9. **Step navigation:** a segmented progress line with "Step 4 of 6 · Match", but **above** the step title (in `ModulePage`) rather than under it, so screens did not need changes; labels show under the segments on wide screens.
10. **Empty / all-clear:** one style for `.done-card`, `.clear-card`, `.card.clear` and `.clear-note`, plus `EmptyState` (sentence, totals, next action). Screens that write their own `.done-card` markup keep their wording.

## What shipped in part 2 (#117)

3. **Bank reconciliation match rows:** shipped. `MatchRow` (`src/module-template/MatchRow.tsx`) puts the bank line and the open item in the books side by side, with the confidence between them, the reason below and Approve / Reject on the right (role and limit checks as before); it stacks on phones. Tabs **To match · Confirmed · Matched by rules · Manual** with counts (`MatchTabs`) always add up to the 42 statement lines; the mockup's "Excluded" tab is not there because the demo data has no excluded lines. Confirming a row moves it to Confirmed and focus to the next row. A balance strip (`BalanceStrip`: statement closing balance, books on bank account 2410, difference and the lines not yet in the books) sits on steps 3-5. The button says "Approve", not "Match", so the wording stays the same as every other queue.
4. **KPI comparisons:** the CFO dashboard's overview has portfolio revenue and cash against October; firm billing compares revenue this month with October (October's figure until the first invoice is approved); the compliance calendar compares the on-time rate with October (`ON_TIME_PREV`, invented). Other tiles keep no delta: their data has no previous period.
5. **Needs attention everywhere:** the card moved to `src/module-template/NeedsAttention.tsx` (`useAttention()`) and now also counts CFO variance comments and journal entry flags; it shows on home, the CFO dashboard (firm side) and journal entry testing. The sidebar shows the same counts as badges on the four modules (not for a client sign-in). Counts reload after each saved decision (`DECISION_SAVED_EVENT` in `src/lib/api.ts`).

Also from #108: month-end close's intercompany blocker shows our ledger against the counterparty's confirmation in the `ValidationIssue` compare view (new source `partner`).

