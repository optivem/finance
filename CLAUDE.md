# demo — project rules

## Accounting / tax domain decisions

The owner is not an accounting or tax domain expert. For domain questions in plans (VAT/PDV rules, POPDV boxes, postings, difference types, what a finance audience expects), resolve them yourself with your recommendation and record the decision in the plan's Decisions section. Do not ask the owner. Still ask about non-domain forks, such as scope, publishing, or anything visible to third parties.

## Ideas and backlog go into GitHub issues, not plans

Record new demo ideas, follow-ups and checks as issues in `optivem/demo` (`gh issue create`), not as files under `plans/`. Each issue body is self-contained: what it shows and the shared demo constraints (static, invented data, 360px, EN/СР, responsible AI, multi-client framing). The repo is public, so never name an employer or a real client.
Refine and build issues via `/solve-issues` (`refine`, then `code`). A push to `main` is the deploy (Cloudflare Pages), so shipped issues are closed automatically with the trace comment from `.claude/skills/solve-issues/SKILL.md`.
