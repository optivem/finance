# Shared components

Each section is one shared file under `app/shared/`. Link it from the demo page after `theme.css` and `shell.css` and before the demo's own `style.css`. Shared files use only the `--t-*` tokens from `theme.css`; a demo keeps a local rule only where it really differs.

## Base layout (app/shared/base.css)

**Purpose.** The page skeleton every demo repeats: cards, panels, two-column grid, step navigation, screens, tabs, tags and small text helpers. One definition, so a spacing or colour fix lands in every demo.

**How to use.**

```html
<link rel="stylesheet" href="../shared/theme.css">
<link rel="stylesheet" href="../shared/shell.css">
<link rel="stylesheet" href="../shared/base.css">
<link rel="stylesheet" href="style.css">
```

| Group | Classes | Use |
| --- | --- | --- |
| Text | `.lead`, `.muted`, `.small`, `.mono`, `.num` | Intro paragraph, secondary text, 13px text, monospace (account numbers), right-aligned tabular numbers |
| Card and grid | `.card`, `.card-head`, `.grid2` | Surface with border and 20px padding; heading block inside it; two-column grid that becomes one column at 640px (cards inside lose their bottom margin) |
| Panel | `.panel`, `.panel-body` | Collapsible `<details class="panel">` with a `<summary>`; content goes in `.panel-body` or a direct `<div>` |
| Note and link | `.guard`, `.link` | Left-bordered responsible-AI note; text button styled as a link |
| Tag | `.tag` (`.approved`, `.clear`, `.rejected`, `.warn`) | Small pill for a status |
| Steps | `.steps`, `.screen` | Step navigation (buttons, `.on`, `.done`, number in `<i>`); `.screen.on` shows the active screen |
| Tabs and heading | `.tabs`, `.sub` | Pill tabs inside a screen; sub-heading |
| Help and filters | `.helpbar`, `.helplink`, `.picker`, `.legend` | Link to the help page; label plus select row; wrapped legend list |
| Legacy header | `.top`, `.brand`, `.logo`, `.lang` | Old page header and language switch, kept for demos that still render it |

Demo-specific variations (hero lead, `.tag.finding`, legend swatches, `.io.grid2`) stay in the demo's `style.css`.
