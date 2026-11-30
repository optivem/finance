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
| `useDecisions` | State of the decisions and the log behind the queue and the audit log |
| `InsightLines` | AI comments with the numbers they are based on |
| `AuditLog` | Table of the decision log |
| `CsvExportButton` | Downloads the given rows as CSV |

## UI primitives (`src/components/ui/`)

shadcn/ui style `Button` (variants via `buttonVariants`) and `Dialog`.

## Shell (`src/shell/`)

`Shell` (sidebar, top bar and drawer on phones), `LangSwitch`, `ClientStrip`, `ExplainerDialog` (topic panel, address bar carries `#topics/<id>`), `ModuleLink` and `Flags`.

## Styles (`src/styles/`)

`theme.css` (tokens), `base.css` (cards, panels, tags, tabs, text helpers), `shell.css`, `template.css`, `client-strip.css`, `insight.css`, `topics.css`.
