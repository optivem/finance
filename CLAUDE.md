# demo — project rules

This repo follows the demo-app standard in [optivem/demo](https://github.com/optivem/demo#the-demo-app-standard).

## Decisions: work autonomously (for now)

For now, make every decision yourself in refinement and coding: domain questions (VAT/PDV, POPDV boxes, postings, what a finance audience expects), design, scope and naming. Do not ask the owner. Follow your recommendation and record each decision as a "**Decision:**" comment on the issue. Only stop for something irreversible: deleting data, force-push, spending money, or naming a real employer or client.

## Work on `main` only: no branches, no PRs

Commit straight to `main` and push with `gh optivem commit`. Don't create feature branches, PR branches or pull requests, even for big changes, because the push to `main` is the review and the deploy. This also applies to subagents.

This rule also covers Claude Code cloud sessions that are given their own branch (e.g. `ccr-…` or `claude/…`). Don't use that branch: switch to `main` (`git checkout main && git pull`), commit there and push to `origin main`. That is the owner's standing permission to push to `main`. Where `gh optivem commit` isn't installed, use plain `git add <paths> && git commit && git push origin main`, retrying on network errors. Never force-push.

## Ideas and backlog go into GitHub issues, not plans

Record new demo ideas, follow-ups and checks as issues in `optivem/finance` (`gh issue create`), not as files under `plans/`. Each issue body says what it shows, its scope and when it is done, and links to [`docs/demo-constraints.md`](docs/demo-constraints.md) for the shared demo constraints instead of repeating them. Use the issue template in `.github/ISSUE_TEMPLATE/`. The repo is public, so never name an employer or a real client.
Refine and build issues via `/solve-issues` (`refine`, then `code`). A push to `main` is the deploy (Cloudflare Pages), so shipped issues are closed automatically with the trace comment from `.claude/skills/solve-issues/SKILL.md`.
