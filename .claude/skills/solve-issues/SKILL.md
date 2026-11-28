---
name: solve-issues
description: Work through the open GitHub issues of optivem/demo in two phases. `refine` triages, checks what is already built, resolves questions (domain ones without asking), writes decisions to the issues and labels them `ready-to-code`. `code` builds in parallel subagents, pushes to main (which auto-deploys to demo.optivem.com), and closes each shipped issue with a trace comment. Use when the user says "solve the issues", "go through the tickets" or similar.
---

# Solve open GitHub issues

Argument: `refine` (default) or `code`, optionally with issue numbers (`refine #2`, `code 1 2`). With numbers, work only on those issues and leave all others untouched. Follow the repo `CLAUDE.md` (demo constraints, domain-decision rule).

Labels: `enhancement`, `bug`, `deferred`, `needs-info`, `ready-to-code`, `in-progress`. Skip `deferred` issues, with at most one line saying they were skipped.

## Phase 1: `refine`

1. **Collect.** Run `gh issue list --state open --limit 100 --json number,title,labels`, then `gh issue view N --json title,body,comments` for each issue.
2. **Already built?** Check `git log -E --grep="#N\b"` and the code. If it is on `main`, it is live, so close it now with a trace comment.
3. **Triage table:** already done · clear (no question) · needs a decision.
4. **Decisions:**
   - Accounting/tax domain questions: decide yourself, following the recommendation.
   - Non-domain forks (scope, anything public beyond the demo itself): ask one question per message, with the recommendation first and one sentence of why.
5. **Write up in one batch.** Each issue to build gets a "**Decision:**" comment (the approach in one or two lines, plus the date) and the `ready-to-code` label. If nothing needed a decision, go straight to phase 2 in this session.

## Phase 2: `code`

1. Run `gh issue list --label ready-to-code`. Swap the label to `in-progress` on each issue being built.
2. **Build** in parallel subagents (default isolation, never worktrees). Issues that touch the same demo go to one agent. Each agent:
   - verifies with Playwright from the scratchpad (installed Chrome; nothing added to the repo) at 360/1280px, light/dark, EN/СР;
   - checks the CSV keeps its BOM and `;`.
3. **Commit** per issue via `gh optivem commit --repo demo --paths "..." --yes "<msg> (#N)"`. A push to `main` deploys to demo.optivem.com.
4. **Close** every shipped issue automatically, then report one table: issue · commit · one-line solution. If it shipped visual changes, ask the user to check them on a phone: a short numbered list of screen · what they should see.

## Closing: always with a trace comment

Use `gh issue close N --comment "..."` in this shape (English):

```
**Solved** in <short-sha>, live on demo.optivem.com.

**How it works:**
- <what a viewer now sees or does, one line each>
- <how it works underneath, only where it explains the behaviour>
```
