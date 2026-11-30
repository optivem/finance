# Shared components

The React building blocks every screen reuses. Styles use only the `--t-*` tokens from `src/styles/theme.css`; a screen keeps a local rule in its own `style.css` only where it really differs.

## Module template (`src/module-template/`)

The flow shared by the module screens: steps, a queue of AI suggestions, human decision, audit log, CSV export.

| Component | Use |
| --- | --- |
| `ModulePage`, `StepHeading`, `StepActions`, `CardTop`, `useStepNav` | Page with a title, step navigation and a help link; each step is `{ label, render }` |
| `ClientPicker` | Select for one of the six invented clients |
| `KpiTiles` | Row of tiles (`good`, `warn`, `ai` tones) |
| `StackTable` | Table whose rows become stacked cards on phones; columns have a role (`party`, `amount`, `status`, `date`, `act`) |
| `SuggestionQueue`, `ConfidenceChip` | AI suggestions with reason and confidence; confirm, reject (with a reason) and undo; low confidence is flagged |
| `useDecisions` | The one decision hook: decide / undo / audit entries / persistence. `useDecisions` (confirm / reject / undo with `meta`), `useDecisionStore` (own decision and log shapes, e.g. expense checks, CFO dashboard) and `useQueueDecisions` (AI queue with bulk approval and all-clear; role rules passed in as `rules`). State is always `{ decisions, log, ...extras }`; the hook only sees `persist: { saved, save }`, so the transport can change without touching screens |
| `InsightLines` | AI comments with the numbers they are based on |
| `AuditLog` | List of the decision log; every screen with decisions renders it from `AuditRow`s (`tone`, `change`, `reason`, `badge` are optional) |
| `CsvExportButton` | Downloads the given rows as CSV |

## UI primitives (`src/components/ui/`)

shadcn/ui style `Button` (variants via `buttonVariants`) and `Dialog`.

## Shell (`src/shell/`)

`Shell` (sidebar, top bar and drawer on phones), `LangSwitch`, `ClientStrip`, `ExplainerDialog` (topic panel, address bar carries `#topics/<id>`), `ResetDemoButton` (confirmation dialog), `ModuleLink` and `Flags`.

## API client, mocks and persistence (`src/lib/api.ts`, `src/mocks/`)

Screens never import their data modules for state; they call `/api/...` through the typed client.

- `src/lib/api.ts`: `api.<screen>.<call>()`, one method per endpoint; shapes live in `src/lib/contracts.ts`. `useApi(load)` (`src/lib/useApi.ts`) loads on mount and reloads after "Reset demo data"; it returns `null` data while loading.
- `src/mocks/handlers.ts`: MSW handlers answering the same paths in the browser (a later backend, #59, keeps the contract). A catch-all `/api/*` handler answers 404, so MSW never warns; non-`/api` requests are bypassed.
- `src/mocks/seed.ts` + `storage.ts`: one slice per screen in a typed `Db`; the whole database is kept in localStorage under `finance-demo:v1` as `{ version, data }`. A version bump (`SCHEMA_VERSION`), unreadable data or a slice that fails its `valid` check falls back to the seed.
- `src/main.tsx` awaits `startMocks()` before rendering, so no fetch races the worker. The worker file is `public/mockServiceWorker.js` (from `npx msw init public`), shipped in production too.
- `ResetDemoButton` (`src/shell/`) in the top bar asks in a dialog, calls `POST /api/demo/reset` and fires `DEMO_RESET_EVENT`, which makes every `useApi` reload.

All screens are moved over (#60). Each screen has `GET /api/<slug>` returning `{ data, state }`: `data` is its reference data (from the typed `data.ts`, imported only by `src/mocks/seed.ts`), `state` the viewer's saved decisions and audit log (`null` = untouched, start from the seed). Stateful screens save with `PUT /api/<slug>/state` (`api.<screen>.save`); automation map and roles are read-only (no state). Records that point at each other (expense checks, journal entries) travel with ids and are re-linked in the screen's `logic.ts` (`bindData`, which also exposes the loaded data to the helpers there as `D`).

- `ApiScreen` (`src/components/ApiScreen.tsx`) loads a screen, renders nothing while loading and a short `shell.apiError` message (EN + SR) if the call fails; it remounts its children after "Reset demo data" so local state restarts from the seed.
- `usePersist` / `reviveDates` / `Wire` (`src/lib/wire.ts`) save a state object whenever it changes and turn ISO timestamps back into Dates. `useDecisions`, `useDecisionStore` and `useQueueDecisions` take `persist: { saved, save }`; saved state without `decisions` and `log` is ignored (start from the seed). Month-end close is a stateful screen like the others (`api.monthEndClose.get` / `.save`).
- The "Try it as" role keeps its own `demo-role` localStorage key: it is a viewer preference, not demo data, so reset does not touch it.

To move another screen over: add its data to `DATA` (and a slug to `STATE_SLUGS` if it has state) in `seed.ts`, its DTO to `contracts.ts` and client methods to `api.ts`; the handlers are generated from `DATA`. Wrap the screen in `ApiScreen` (see `src/screens/bank-reconciliation/index.tsx`). Smoke tests start each test with empty storage.

## Styles (`src/styles/`)

`theme.css` (tokens), `base.css` (cards, panels, tags, tabs, text helpers), `shell.css`, `template.css`, `client-strip.css`, `insight.css`, `topics.css`.
