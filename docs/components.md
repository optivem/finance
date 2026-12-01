# Shared components

The React building blocks every screen reuses. Styles use only the `--t-*` tokens from `src/styles/theme.css`; a screen keeps a local rule in its own `style.css` only where it really differs.

## Module template (`src/module-template/`)

The flow shared by the module screens: steps, a queue of AI suggestions, human decision, audit log, CSV export.

| Component | Use |
| --- | --- |
| `ModulePage`, `StepHeading`, `StepActions`, `CardTop`, `useStepNav` | Page with a title, step navigation and a help link; each step is `{ label, render }`. Step navigation (#79) is a thin segmented progress line with "Step 4 of 6 · Match" above it; every segment is a button (`nav#steps button`), labels show under the segments from 641px and are visually hidden on phones. `StepHeading({ title, lead, actions? })` is the page header: title 24px in ink, lead muted, optional actions on the right (no navy band). `useStepNav()` also gives `labels` |
| `ClientPicker` | Select for one of the six invented clients |
| `KpiTiles` | Row of tiles: label above, value in ink with an optional `unit`, optional `delta` (`{ value, vs, good?, dir? }`, e.g. "▲ 12% vs plan"; `good` colours the figure green/red). The tone never colours the big number: it shows as a thin top edge (#79). Give a tile its `state` (`{ done, total, attention?, problems? }`, e.g. "0 / 15 done" = `{ done: 0, total: 15 }`) and the edge tone comes from `stateTone` (#136, see the colour rule below); `tone` (`neutral`, `good`, `warn`, `bad`, `ai`) is only for a tile that is not a piece of work. `kpiTone(k)` gives the tone a tile ends up with |
| `StackTable` | Table whose rows become stacked cards on phones; columns have a role (`party`, `amount`, `status`, `date`, `act`). Optional `footer` (one cell per column) renders a totals row in `<tfoot>` (#79). Every table gets row hover, a sticky header (inside its own scroll box) and 44px rows from 900px via `template.css` |
| `SuggestionQueue` | AI suggestions as compact rows with reason and confidence; confirm, reject (with a reason) and undo; low confidence is flagged. Status tabs with counts (`QueueTabs`), a checkbox per open row that is not low confidence, "Select all open" and "Confirm N selected" (a sticky bar at the bottom on phones); all-clear through `EmptyState` (#79). Built from the bulk selection pieces below; the bulk button opens a summary first. Per item `suggest` (`confirm` default, `reject`, `none`) fills only the suggested button (#135). Optional `bulkAction(n)` (label), `bulkPreview`, `onConfirmMany(ids)` (e.g. `decideMany`) and `compact` (one bordered list instead of a card per row) |
| `useBulkSelection`, `RowPick`, `SelectAll`, `BulkConfirmBar` (`BulkSelection.tsx`) | Bulk selection for any review queue (#129), see "Bulk selection" below |
| `QueueTabs`, `inView` (`QueueTabs.tsx`) | Open · Decided · All tabs with a count badge (`.tabs .count`) above any review queue; default view All. Used by `SuggestionQueue` and supplier invoices (bank reconciliation uses `MatchTabs`) |
| `EmptyState` | The one empty / all-clear state (#79): `title`, optional `text`, `totals` (`{ label, value }[]`) and `action`; renders `.done-card`, which `.clear-card`, `.card.clear` and `.card.clear-note` share |
| `ConfidenceChip`, `ConfidenceMeter`, `confidenceBand` (`confidence.tsx`) | The one confidence scale: 90% and over high, 70-89% medium, under 70% low. Chip = colour + glyph + word, on the chip tones (high = ok, medium = info, low = warn); meter = bar + "NN% confidence". A screen's own "flag for a check" threshold is a separate rule. `RiskMeter({ value, threshold, warnFrom?, max?, label })` is the risk bar (#136): coloured on the risk scale (`riskTone`: bad at or above the flag threshold, warn from `warnFrom`, else neutral), never by confidence |
| `DecisionButtons` | Accept / reject / decide differently (`other`) / undo, 40px or taller; `blocked` greys out a button the role may not press; `acceptAttrs` / `undoAttrs` carry data-attributes for focus. `suggested` (`accept` default, `reject`, `other`, `none`) fills only the AI's suggested button and outlines the rest; `none` = all outlined alike (#135). `oneRow` keeps the buttons on one row at every width (CFO variance comments: Accept · Edit · Reject, Edit may be `variant="link"`). `actionClass(kind, suggested)` / `emphasis(kind, suggested)` give the same classes (`ok`/`no`/`alt` + `fill`/`out`) to a row button the component does not render, e.g. the `other` button; `pageAction(filled)` gives `btn-fill` / `btn-out` to a page-level button or link. Supplier invoices wraps it with role checks |
| `ResponsibleAiNote` | The "AI suggests, a person decides" note at the top of a screen (`small` variant) |
| `SourceBadge` | Where a line came from: `ai`, `auto` or `manual`, label passed in; maps onto the chip tones info / ok / warn |
| `useDecisions` | The one decision hook: decide / undo / audit entries / persistence. `useDecisions` (confirm / reject / undo with `meta`), `useDecisionStore` (own decision and log shapes, e.g. expense checks, CFO dashboard) and `useQueueDecisions` (AI queue with bulk approval and all-clear; role rules passed in as `rules`). Bulk actions: `useDecisions().decideMany(ids, action, meta, reason?)` and `useDecisionStore().decideMany(ids, d, entry)` record many ids in one change (one save) with one audit entry per id and skip ids already decided, so Undo stays per row. State is always `{ decisions, log, ...extras }`; the hook only sees `persist: { saved, save }`, so the transport can change without touching screens |
| `stateTone`, `riskTone`, `checkTone`, `Tone` (`tone.ts`) | The one state → tone helper (#136): `stateTone({ done, total, attention?, problems? })` = bad if any problem, warn if anything needs a look, good when all is done, else neutral; `riskTone(value, threshold, warnFrom?)` for risk scales; `checkTone(result)` for one check. Tones map onto the classes `neutral` / `good` / `warn` / `bad` (`.kpi.<tone>`, `.conf.risk-<tone>`, bar segments `.b-warn`, `.b-neutral`, `.b-bad`) |
| `CheckList`, `FailChips`, `ExceptionCard` (`Checks.tsx`) | Check results (#136): `CheckList({ items: { key, label, result: pass / fail / review / pending, detail? }[] })` shows passes as muted ✓ and only failures coloured (red ✗, label in ink); `FailChips({ labels })` sums up the failed checks as chips ("VAT ✗") for a card summary on phones; `ExceptionCard({ title?, tone?, children })` is a neutral card with a red (or `warn`: amber) left edge, never a red-filled panel. Strings under `checks.*` in `common` |
| `InsightLines` | AI comments with the numbers they are based on |
| `AuditLog` | List of the decision log; every screen with decisions renders it from `AuditRow`s (`tone`, `change`, `reason`, `badge` are optional) |
| `CsvExportButton` | Downloads the given rows as CSV |
| `SourceTrail` | "Where does this number come from" (#96): an (i) button next to an amount (`figure` id, `amount` as shown, `label`, `client`, `currency`) that opens a read-only dialog with the trail of the largest posting behind it: our ledger line, the document in the client's own system, named as in `src/lib/connectors.ts` (SAP S/4HANA `51000xxxxx`, SAP Business One 6-digit DocNum, Odoo `INV/2026/xxxxx`, Business Central `PINV-` / `SINV-xxxxx`, Pantheon `26-300-xxxxxx`, Excel / CSV "row N of <file>.xlsx"), then the SEF e-invoice ID or the bank statement line; each hop shows system, number, date, amount and who changed it. Esc closes. The lineage is the map `LINEAGE` in `src/mocks/lineage.ts`, keyed by figure id (`vat:<box>`, `fs:<statement line>`, `cfo:<kpi>`); a figure without an entry, or zero, shows no (i). Strings under `trail.*` in `common`. Used by VAT readiness (POPDV boxes), financial statements (statement lines) and the CFO dashboard (revenue, cash) |
| `DataAsOf` (`DataAsOf.tsx`, styles `data-as-of.css`) | "Data as of" stamp (#100) for a screen that reads external data: per source (`bank`, `sef`, `erp`, `excel`) the time of the last good import (the oldest across the connections; `client` limits it to one client), a "Late" tag and a banner when a source is late, and a banner during the SEF outage (the switch on the admin page; `outage={false}` hides it where the screen shows its own). Reads the connector statuses from the admin state through `useSourceStatus()`; strings under `asof.*` in `integrations`. Used by bank reconciliation, SEF, supplier invoices and document intake |
| `MappingUsed` (`MappingUsed.tsx`, styles `mapping-used.css`) | "Mapping used" (#109) on every generated document: field by field, our value → value sent, the rule of the code mapping hub that did it (set up with the client, AI suggestion, set by a person) and the mapping version. Props: `fields` (`UsedField[]` from `resolve()` in `src/lib/mapping.ts`), `target` (system or document name, as-is), `client` (display name), `frozen` (the fields were saved with the document when it was generated, so an old document stays explainable), `nameOf` (optional display name of a value sent). A field without an outbound mapping opens the panel with a seen / expected message (#108) and a link to that cell in the hub (`hubLink`); the screen disables its generate button while `missingOf(fields)` is not empty. A list, never a wide table. Strings under `mapping.*` in `common`. Also exports `Named` (a translation with `[1]`, `[2]` replaced by values kept as-is). Used by ERP posting (konto / cost centre → their G/L account and cost centre; kept in the posted entry), SEF (VAT code → SEF category, customer → PIB; kept with the sent or corrected invoice), payroll (wage types → PPP-PD income code), group reporting (local account → group chart) and VAT readiness (VAT codes → POPDV boxes) |
| `MatchRow`, `MatchTabs`, `BalanceStrip` (`MatchRow.tsx`, styles `match-row.css`) | Match rows (#117): `MatchRow({ id, kind?, bank, ledger, confidence?, rule?, why?, state?, flag?, actions?, children? })` shows the bank line and the ledger entry (`MatchSide`: party, amount, ref, doc, date, note; `ledger` null = nothing in the books) side by side with the confidence (or a rule chip) between them and the decision buttons on the right; stacks on phones. `MatchTabs` = tabs with counts; `BalanceStrip` = statement, books and difference. Strings under `match.*` in `common`. Used by bank reconciliation |
| `NeedsAttention`, `useAttention`, `ATTENTION` (`NeedsAttention.tsx`, styles `attention.css`) | Open items per review queue (#117): bank lines, supplier invoices, CFO variance comments, journal entry flags, each linking into its decision step. `useAttention(skip?)` loads the counts and reloads after every saved decision (`DECISION_SAVED_EVENT`) and after a reset; the shell shows them as sidebar badges (`.shell-badge`). Card on home, the CFO dashboard and journal entry testing. Strings under `attention.*` in `common` |
| `ValidationIssue`, `Diff` (`ValidationIssue.tsx`, styles `validation-issue.css`) | The one validation message (#108), see the rule below. Props `field`, `seen`, `expected`, `reason?`, `source?` (`scan`, `pdf`, `sef`, `erp`, `ledger`, `bank`, `register`, `user`, `import`, `po`, `master`, `rule`, `partner`), `fix?` (`{ text, apply?, applyLabel? }`: `apply` adds an "Apply fix" button, only where the fix is certain enough), `tone` (`bad` / `warn`), `alert`, `id`, `issue` (`data-validation` key). `compare={{ a, b, diff? }}` shows two sources side by side (`{ source, value }`) with the differing part marked by `Diff` (common prefix and suffix stay plain) instead of seen / expected. Seen / expected sit side by side from 481px and stack on phones; long values wrap. Strings under `validation.*` in `common`. Used by supplier invoices (PIB check digit, VAT vs rate, duplicate, not in SEF, quantity vs PO), VAT readiness (SEF vs ledger), bank reconciliation (paid vs open invoice), bank account check, code mapping, `MappingUsed`, connectors' failed records, document intake, compliance calendar, firm billing, payroll, ERP posting, expense checks, journal entry testing and the white-label contrast check |

### Shared strings (`common` namespace, `src/locales/common/{en,de,fr,sr}.json`)

A string that three or more modules show lives in `common`, not in a module's JSON; code reads it as `t("common:<key>")`. Groups: `template.*` (undo, reject, cancel, back, next, confidence, clientLabel, helpLink), `actions.*` (open, approve, export, exportLog, backArrow, nextArrow), `status.*` (approved, rejected), `audit.title`, `kpi.*` (clients, timeSaved, confidence), `time.auto`, `flow.title`, `rai.title`, `footer`, `trail.*` (the source trail) and `help.*` (the chrome of the help page: back, steps, go, cheat sheet, print, FAQ, open). Before adding a key to a module JSON, look here first. A module keeps its own wording where it really differs (for example its own `footer` note on invented data).

### One filled action per row and per page (#135)

- **Per row:** only the action the AI suggests is filled (`DecisionButtons` `suggested`, `SuggestionQueue` item `suggest`): "Suggested: reject" fills Reject, a matched bank line fills Approve, a high-risk flag fills "Keep as finding" (the `other` button with `actionClass("other", "other")`). The other actions are outlined, all alike. A row without a suggestion has only outlined buttons. A filled button never contradicts the suggestion shown in the same row.
- **Per page:** one filled button: the bulk "Confirm N selected" (`BulkConfirmBar`), or Next (`pageAction(true)`) when the page has no bulk action. "Open", "Open module", "Open statement", Export and the like are links or outlined (`pageAction(false)`).
- Buttons stay 44px tall; outlined is quieter, not smaller.

### Colour shows state, never decoration (#136)

Neutral = nothing has happened yet, green = done / OK, amber = needs a look, red = a problem. A screen describes the state and `tone.ts` picks the tone; it never picks a colour by hand for a state, and never colours something green that is unfinished or failing ("0 / 15 done" is neutral, a low risk is neutral). Passed checks are muted ticks; only failures are coloured. Exceptions sit in a neutral card with a red left edge (`ExceptionCard`). A risk bar is coloured on its risk scale (`RiskMeter`), a confidence bar on the confidence scale; never one by the other. Colour is never the only signal: a word, glyph or figure says the same.

### Bulk selection (#129)

Every review queue that lets a person confirm many rows uses the pieces in `BulkSelection.tsx` (`SuggestionQueue` is built from them):

```tsx
const sel = useBulkSelection(open.filter((r) => !r.flag).map((r) => r.id)); // only rows that may be picked: open, not flagged
<SelectAll sel={sel} />                                                         // "Select all open", from two pickable rows
<RowPick sel={sel} id={r.id} label={r.title} />                                // per row; nothing for a row that may not be picked
<BulkConfirmBar sel={sel} items={rows.map((r) => ({ id: r.id, label: r.title, detail: money(r.amount) }))}
  action={(n) => t("markExplained", { count: n })} preview={<EmailPreview />}
  onConfirm={(ids) => decideMany(ids, "confirmed", (id) => metaOf(id))} />
```

- The bar shows only while rows are picked: "Clear selection" and the page's one filled button `action(N)` (default "Confirm N selected"). Pressing it opens the summary: the picked rows, the optional `preview` (e.g. the first email for "Send N selected") and a note that every row gets its own audit entry; only the summary's button acts (`summary={false}` skips it). Esc or Cancel closes it. Sticky at the bottom on phones.
- The screen decides each id through its decision hook (`decideMany`, or `bulkApprove` in `useQueueDecisions`): one audit entry per row, so `AuditLog`, Undo per row and the KPIs keep working unchanged.
- Low-confidence or flagged rows are never pickable: a person checks them one by one.
- Long queues (journal entry testing, expense checks) use compact rows: `.ai-list.compact` (`SuggestionQueue` `compact`), one bordered list with a line per row instead of a card per row.

### Sort and search in lists (#127)

- `StackTable`: mark a column `sortable: "number" | "date" | "text"` and give each row `values[]` (the raw value per column, so numbers sort numerically and dates by date; text sorts by the active language). Pick the list's natural order with `defaultSort={{ col, dir }}` (date or risk).
- `search` adds a box above the table: it matches party, document number and amount (±0.01, parsed by `parseAmount()`), plus each row's extra `search` text. It shows "N of M shown" and an empty state. On phones the sort is a select above the stacked cards.

### Numbers, dates and durations (#130)

- Screens format only through `src/lib/format.ts` (`formatMoney`, `formatInt`, `formatNumber`, `formatPct`, `formatDate`, `formatMonth`, `formatWeekday`, `formatTime`, `formatDuration`, or `useFormat()`): never `new Intl.NumberFormat` / `Intl.DateTimeFormat` in `src/screens`; `scripts/check-format.mjs` fails the build on them. Money shows 2 decimals in tables and ledgers; KPI tiles may round (`{ whole: true }`) and show the unit.

### CSV export and print (#131, #132)

- `CsvExportButton columns data` in the page-head actions of every list step: headers are translated, numbers use the language's decimal mark (de/fr/sr comma, en point), `;` separator, UTF-8 BOM and ISO dates (`csv.ts`: `CsvColumn`, `csvNumber`, `csvDate`).
- Documents someone signs off (statements, VAT draft, CFO pack) get `PrintButton` plus a `PrintHeader` (client, period, data as of). `print.css` hides the shell, navigation and buttons and prints A4 portrait; mark extra parts with `.print-only`, `.noprint` and `.print-break`.

### Validation messages (#108)

No message says only "invalid", "wrong" or "does not match". Every failed check renders `ValidationIssue` and names: the **field**, the **value seen** (as-is, `nothing (empty)` when blank), what was **expected** (the format or rule, written concretely: PIB check digit by mod 11, IBAN / domestic account by mod 97, VAT = net × 20% or 10%, the value of the other source), **why** it failed, the **source** of the value (scan, SEF, the client's ERP, our ledger, bank file, what the user typed …) and, where there is one, the **fix** (with Apply only when it is certain enough). A comparison between two sources (ledger vs SEF, invoice vs PO, bank vs ledger, two invoice numbers) uses `compare`, so both values stand side by side with the difference marked. Texts are i18n keys with interpolation (`t("fail.pib.exp", { d })`), never values baked into a sentence; the screen passes translated texts, the component adds the labels from `common:validation.*`. A form keeps `aria-invalid` on its field and gives the message `alert` and the id that `aria-describedby` points to.

### Adding a module

1. Registry: add `{ slug, area, help: true }` to `MODULES` in `src/registry/modules.ts`, the title under `modules.<slug>` in `src/locales/common/{en,de,fr,sr}.json` and the explainer text in `topics`.
2. Folder `src/screens/<slug>/` (found automatically as a route): `index.tsx`, `data.ts`, `logic.ts`, `style.css`, `i18n/en.json` and `i18n/sr.json` (the namespace is the folder name). Data comes from `/api/<slug>` (see below).
3. `index.tsx` builds the steps from the parts above and exports the routes:

```tsx
function Tracker({ dto }: { dto: MyDto }) {
  const { t } = useTranslation("<slug>");
  const steps = [overview, rules, suggestions, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/<slug>/help/" steps={steps} />;
}
export default function MyModule() {
  return moduleRoutes("<slug>", <ApiScreen load={api.myModule.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
```

4. Help text: only the module's own words under `help` in both JSON files, `{ title, lead, steps: [{ t, d }], cheat: ["line" | ["term", "explanation"]], faq: [{ q, a }] }`. Do not write a Help component: the page, its buttons and the footer come from `HelpPage` and `common`.
5. Strings: use `common:` keys for undo, reject, cancel, back, next, export, audit title, KPI labels and the footer; keep the rest in the module JSON in EN and SR. `npm run build` runs the i18n check and fails on a missing or one-sided key.
6. Decisions and the audit log: `useDecisions` / `useDecisionStore` / `useQueueDecisions`, `DecisionButtons`, `AuditLog`, `CsvExportButton` (see the table).

## UI primitives (`src/components/ui/`)

shadcn/ui style `Button` (variants via `buttonVariants`) and `Dialog`.

## Shell (`src/shell/`)

`Shell` (sidebar, top bar and drawer on phones), `LangSwitch`, `ClientStrip`, `ExplainerDialog` (topic panel, address bar carries `#topics/<id>`), `ResetDemoButton` (confirmation dialog), `ModuleLink` and `Flags`.

- `UserMenu` (#142: top right, a round avatar with initials; its menu shows name, role and organisation, then language, theme, Reset demo and **Sign out**, which clears the session and any "view as" and opens the start screen, where you pick who to be next; "Sign in" plus a ⚙ settings menu when nobody is signed in). Esc closes it and focus returns to the avatar.
- `ClientSwitch` and the period chip (#128): the chosen client is one shell-level choice (`src/lib/clientChoice.ts`), kept in sessionStorage and in the link as `?client=`; `ClientPicker` and every screen read and write it, never their own `useState<ClientId>`. The period chip ("Nov 2026 · open" / "locked") comes from the month-end close sign-off (`src/lib/period.ts`) and links to month-end close.
- First visit (#138, `src/lib/demoVisit.ts`): the demo explainers and the demo notice are open on the first visit and collapse to one line after it (one shared localStorage flag); a click expands them.
- `SessionChip` helpers: `ViewAsBanner` (while the super administrator views as someone: "Viewing as … / Return to admin"), `whoParts` / `useWhoText` (role and organisation in words).
- `Tour`, `TourButton`, `startTour` (`Tour.tsx`, styles `tour.css`; #105): the guided tour, a presenter mode that tells one story across the screens. "Take the tour" (start screen and home) resets the demo data, then each stop signs in as its person, opens its screen (and `#step-N`), scrolls the element with its `data-tour` attribute under the top bar and rings it (the rest dimmed, still clickable); the text sits in a card bottom right, a bottom sheet on phones; Back / Next / Exit, Esc exits. The stops are one data file, `tourStops.ts` (path, who, `data-tour` target); a stop whose screen does not exist is skipped. The current stop is kept per tab in sessionStorage (`demo-tour`). Strings under `tour.*` in `common` (`tour.stops.<id>.title/text`).
- `DemoNotice` (#114: the notice panel on the start screen and home; it can shrink to a one-line strip but never disappears) and `DemoTag` (the "Demo" tag in the header on every screen, opening the same text in a dialog). Strings under `demo.*` in `common`.

## Sign-in, users and connectors (`src/lib/session.ts`, `src/lib/users.ts`, `src/lib/connectors.ts`)

- **Sign-in (#88, #89):** simulated, no credentials. `useSession()` reads the choice kept in localStorage under `demo-signin` (like the language; "Reset demo data" does not touch it). `Who` is the firm (accountant, reviewer, partner, firm CFO), a client (`company` c1/c3/c5 and role client admin, CFO or client user) or the super administrator; `viewingAs` is set while the admin views as someone. `actingWho(session)` is whose eyes a screen uses, `companyScope(session)` the client company to scope to, `landingOf(who)` where a sign-in lands. `signIn`, `startViewAs`, `stopViewAs` and `logCompanySwitch` write to the system audit log (`POST /api/admin/decisions`, entries only). A firm sign-in also sets the Roles screen's `demo-role` (reviewer = approver, partner = owner, firm CFO = read-only advisor).
- The start screen is `src/screens/start/` (`/start/`, and `/` until someone signs in); it and `admin` are listed in `ACCESS_SCREENS` in the registry, outside the module lists. Deep links open their screen without the start screen. Client roles see only their pages in the sidebar; `/` sends a client to their landing page.
- **Users:** `USERS`, `usersNow(decisions, list)` (saved changes `user:<id>` applied), `whoOf(user)`. `UsersPanel` (`src/screens/admin/Users.tsx`) is the one users list with invite, change role and disable, used by the admin for everybody and by a client admin on My company (`/client-view/company/`) for their company. Validation messages name the value seen and what was expected.
- **Connectors:** `CONNECTIONS` (one per client × system, scripted statuses), `connViews(decisions, list)` (status now, last 10 runs, last successful sync, next run), `retryRun` (scripted "Retry now"), `failedLast24h`. Saved per connection as `conn:<id>` in the admin state. Read by the admin's Connectors tab and, read-only, by My company; later screens (connector configuration, failed imports) reuse it.
- **Roles and permissions (#115, `src/lib/permissions.ts`):** the one definition of roles (`PERM_ROLES`: partner, manager, accountant, reviewer, firm CFO, super administrator, client admin / CFO / user), modules (`MODULES`), levels (none / view / edit = prepare / approve / administer = both) and approval limits per item (`LIMIT_MODULES`, RSD, null = no limit). `matrixNow(adminDecisions)` applies the admin's saved cells (`perm:<role>:<module>`); `may(matrix, role, module, action, amount?)`, `permRoleOf(who)`, `conflictsOf` (separation of duties: prepare/approve payment, create/approve supplier invoice, post/approve journal entry; an `administer` cell there is refused and logged), `effectsOf` (preview per holder) and `useAdminDecisions()` (GET /api/admin for screens that do not load it). The sign-in roles (`SIGNIN_*_ROLES` → `session.ts`), the start screen, the Roles screen (`permsFrom` in `roles.ts`), the client view's sections and My company read it. Admin tabs Organisation (`src/screens/admin/Organisation.tsx`, `org.ts`: teams, people without a sign-in, `org:<id>` role/team changes) and Permissions (`Permissions.tsx`: matrix, cell editor with preview, "What can this person do?").
- **Service packages (#112, `src/lib/packages.ts`):** base packages and add-ons with their modules and monthly fee (`PACKAGES`), each client's package (`SEED_PACKAGES`, changes `pkg:<client>` with an effective date in the admin state), `packageOf(client, decisions, day?)`, `includes`, `packageWith(module)` ("available with …"), `offersSystem` (client setup's connectors: ERP → bookkeeping, SEF → VAT, bank → payments), `mayChangePackages` (super administrator, partners) and, for billing (#92), `packageFee(sub)` / `feeOf(client, decisions, day?)`. The client view shows a section only when the package includes its module and the role's matrix cell allows it. Admin tab Packages (`Packages.tsx`).
- `GET /api/admin` returns users, connections and client statuses plus the admin's log; `GET /api/system-log` returns every saved screen's decision log for the admin's read-only system audit log.

## Code mapping (`src/lib/mapping.ts`, hub `src/screens/code-mapping/`, #109)

- **One store** of every translation between our standard codes and each client's systems, both directions: `GET /api/code-mapping` returns the hub's data (entities = the clients, the new clients and the group-reporting subsidiaries; their columns = systems from `CONNECTIONS` in `src/lib/connectors.ts` by connector schema id, plus the documents SEF, POPDV, PPP-PD and the group chart; the seeded cells, built in `src/screens/code-mapping/data.ts` from client setup's templates, ERP posting's `GL_MAP` / `CC_MAP`, the SEF invoices, payroll and group reporting) and the cells a person changed. A cell is `{ theirs[], dir: in | out | both, rule: seed | ai | person, v }`; key `cellKey(entity, target, type, code)`.
- `useMappingBook()` loads it for any screen; `cellOf`, `resolve` (one field of a generated document: `UsedField`), `missingOf`, `versionOf` (1 + every saved change), `expectedOf`, `openUnmapped`, `hubLink(entity, target?, type?, code?)` (`/code-mapping/?client=…&target=…&cell=type:code` opens that cell).
- `parseAccount` / `sameAccount` / `formatIban`: Serbian domestic account (`160-0000000123456-78`) ↔ IBAN, both with the mod-97 check; an error names the value seen and the one expected.
- `MappingSlice` (`src/screens/code-mapping/Slice.tsx`): the hub filtered to one client and its systems, read-only with links into the hub. Client setup's mapping step and the connector configuration show it instead of a mapping of their own.

## API client, mocks and persistence (`src/lib/api.ts`, `src/mocks/`)

Screens never import their data modules for state; they call `/api/...` through the typed client.

- `src/lib/api.ts`: `api.<screen>.<call>()`, one method per endpoint; shapes live in `src/lib/contracts.ts`. `useApi(load)` (`src/lib/useApi.ts`) loads on mount and reloads after "Reset demo data"; it returns `null` data while loading.
- `src/mocks/handlers.ts`: MSW handlers answering the same paths in the browser (a later backend, #59, keeps the contract). A catch-all `/api/*` handler answers 404, so MSW never warns; non-`/api` requests are bypassed.
- `src/mocks/seed.ts` + `storage.ts`: one slice per screen in a typed `Db`; the whole database is kept in localStorage under `finance-demo:v2` as `{ version, data }`. A version bump (`SCHEMA_VERSION`), unreadable data or a slice that fails its `valid` check falls back to the seed.
- `src/main.tsx` awaits `startMocks()` before rendering, so no fetch races the worker. The worker file is `public/mockServiceWorker.js` (from `npx msw init public`), shipped in production too.
- `ResetDemoButton` (`src/shell/`) in the top bar asks in a dialog, calls `POST /api/demo/reset` and fires `DEMO_RESET_EVENT`, which makes every `useApi` reload.

All screens are moved over (#60). Each screen has `GET /api/<slug>` returning `{ data, state }`: `data` is its reference data (from the typed `data.ts`, imported only by `src/mocks/seed.ts`), `state` the viewer's saved decisions and audit log (`null` = untouched, start from the seed). Decision screens record changes with `POST /api/<slug>/decisions` (`api.<screen>.save`, see the contract below); automation map and roles are read-only (no state). Records that point at each other (expense checks, journal entries) travel with ids and are re-linked in the screen's `logic.ts` (`bindData`, which also exposes the loaded data to the helpers there as `D`).

- `ApiScreen` (`src/components/ApiScreen.tsx`) loads a screen, renders nothing while loading and a short `shell.apiError` message (EN + SR) if the call fails; it remounts its children after "Reset demo data" so local state restarts from the seed.
- `useSyncDecisions` / `diffState` / `reviveDates` / `Wire` (`src/lib/wire.ts`) turn every change of a screen's state into one decision request (sent in order) and turn ISO timestamps back into Dates. `useDecisions`, `useDecisionStore` and `useQueueDecisions` take `persist: { saved, save }`; saved state without `decisions` and `log` is ignored (start from the seed). Month-end close is a stateful screen like the others (`api.monthEndClose.get` / `.save`).
- **One contract for every decision module** (`DecisionRequest` in `src/lib/contracts.ts`, handled generically by `src/mocks/decisions.ts`, no module-specific handler):
  - `GET /api/<slug>` returns `{ data, state }`.
  - `POST /api/<slug>/decisions` with `{ id, action, note?, meta? }` records the decision and its audit entry on the server and returns the new `state`. Undo is a decision with `action: "undone"`. `meta` is `{ decisions?, entries?, patch? }`: the decisions that changed (`null` = taken back), the audit entries to put in front of the log (the server stamps `at` if missing) and other state keys to set (a queue's `clearAt`, `items`). Bulk approval is one request with several decisions and entries; refusals are a request with entries only.
  - There is no `PUT /state`. A screen with non-decision view state would add its own endpoint here.
  - The hooks build `meta` from the state change (`diffState`), so screens only call `decide` / `undo`; the server's answer replaces the local state once no newer change is waiting.
- The "Try it as" role keeps its own `demo-role` localStorage key: it is a viewer preference, not demo data, so reset does not touch it.

To move another screen over: add its data to `DATA` (and a slug to `STATE_SLUGS` if it has state) in `seed.ts`, its DTO to `contracts.ts` and client methods to `api.ts`; the handlers are generated from `DATA`. Wrap the screen in `ApiScreen` (see `src/screens/bank-reconciliation/index.tsx`). Smoke tests start each test with empty storage.

## Country rules (`src/lib/country-rules/`)

Tax rates and formulas come from a country pack, never from screen code. One file per country exports a `CountryRules` object (`types.ts`):

| Field | Holds |
| --- | --- |
| `vat.rates` | Rate per category (`standard`, `reduced`, `reduced2`, `superReduced`, `exempt`); screens use `standard` and `reduced` |
| `rounding` | `{ mode: "invoice" \| "line", decimals }`: per invoice total by default, per line as an override |
| `interest` | Statutory late-payment interest between businesses: reference rate (fixed demo value, shown as "demo rate, check current law"), margin, flat fee in EUR, legal basis, day count |
| `filing` | Monthly or quarterly, and the due day (`dueDay` of the month `monthsAfter` the period) |
| `vatReturn` | Name of the return, its detail part and one box code + official label per line of the draft (labels only, no full forms) |
| `payroll` (optional) | Payroll rates (#91): income tax and non-taxable amount, employee and employer contributions, lowest/highest contribution base, minimum net wage per hour, sick-pay share, overtime premium, tax account and the payroll return labels (`PPP-PD`); only Serbia has it, the payroll screen shows "not in this demo" for a pack without it |

`index.ts` finds the packs by itself and gives the helpers: `rulesFor(country, override?)` (the pack with one client's `RulesOverride` applied, never changing the pack), `ratePct`, `vatOn(lines, pct, rounding)`, `interestPct`, `lateInterest(rules, amount, days)` and `filingDeadline(rules, "2026-11")`. Fifteen countries have a pack: Western Europe (DE, FR, AT) and Central & Eastern Europe (RS, HR, SI, HU, RO, BG, BA, ME, CZ, SK, PL, AL), grouped by the pack's `region`; rates are demo values ("check current law") and rules not modelled say "not in this demo". `CountrySwitch` is the shared grouped select (country names from `Intl.DisplayNames`, currency code from the pack). VAT readiness recalculates its draft, KPIs and CSV with the chosen pack and shows a "Rules in use" panel; payment reminders take the default interest of the client's country pack. Each switch goes to the screen's audit log. A client override (e.g. VAT readiness `OVERRIDES`, a made-up reduced-rate agreement) is a `RulesOverride`; the client setup (`src/screens/client-setup/`, #84) stores these per client in its state, and VAT readiness loads them with `overridesOf(GET /api/client-setup)` before passing them to `rulesFor`, so an override saved in the wizard changes that client's VAT figures.

## New clients, setup and onboarding

`src/lib/clients.ts` also has `NEW_CLIENTS` (n1..n3): clients being taken on, kept out of `CLIENTS` so the monthly screens do not list them. The client setup wizard (`client-setup`) covers the six clients and the new ones and takes `?client=<id>`. Client onboarding (`client-onboarding`) keeps its six stages and tasks in `data.ts` (the firm's template); its stage 5 links to `/client-setup/?client=<id>`, and its stage 4 requests are read by the client view with `clientRequests()` (`/client-view/?client=<id>` opens a new client's view).

An optional `eInvoicing` block (#103) holds the country's e-invoicing system: what is mandatory (B2G, B2B, reporting) and since when, formats, limits and its statuses mapped to the standard ones. The e-invoicing screen (`src/screens/sef/`, slug `sef`) lists every pack, shows "no mandate in this demo" for a pack without the block, and each system has a connector schema in `src/screens/connectors/systems/<id>.ts`. Mandates and dates are demo data ("check current law").

### Adding a country = one new file

1. Copy `src/lib/country-rules/at.ts` to `<iso code in lower case>.ts` and fill in its rates, rounding, interest, filing period and return boxes. Mark every reference rate as a demo value in a comment.
2. That is all: `index.ts` picks the file up (`import.meta.glob`), the country switch shows it with its name from `Intl`, and every screen calculates with it. Box codes and labels are shown as-is in the country's language, so no translation is needed.

## Styles (`src/styles/`)

`theme.css` (tokens), `base.css` (cards, panels, tags, tabs, text helpers), `shell.css`, `template.css`, `client-strip.css`, `insight.css`, `topics.css`.

Look and feel (#79, from [look-and-feel-review.md](look-and-feel-review.md)):

- **Tokens:** `--t-radius-card` 10px, `--t-radius-btn` 8px, `--t-radius-chip`, `--t-shadow-1` (on `.card`, `.panel`, `.kpi`, `.ai`), `--t-row-h` (44px), `--t-row-hover`, `--t-head-bg`, `--t-neutral` / `--t-neutral-bg` (the neutral chip); each has a dark value. The hero tokens are gone.
- **Page header:** `h1`, `h2.hero`, `.page-title` are a plain 24px title in ink; `.page-head` (text left, `.page-head-actions` right) wraps title and lead. Home uses it too, so its lead sits with its title.
- **Status chip:** `.tag` is the one chip, dot + word, tones `.ok`, `.warn`, `.bad`, `.info` and neutral. `.approved` / `.clear` / `.src-auto` = ok, `.rejected` = bad, `.warn` / `.src-manual` = warn, `.prog` / `.dec` / `.src-ai` / `.ai` = info. Confidence chips (`.band-*`) use the same tones with their glyph instead of the dot.
- **Money:** `src/lib/format.ts`: `formatMoney(n, locale, currency?)`, `formatInt`, `useFormat()`. One locale-aware formatter for every amount (minus sign, never brackets); amounts quoted in AI texts are interpolated through it.
