# Demo constraints

Every screen and every issue in this repo follows these constraints. Issues link here instead of repeating them.

- **Static:** no backend. The site is built to static files and served by Cloudflare Pages.
- **Invented data:** all clients, people, amounts and documents are made up. The repo is public, so never name a real employer or client.
- **Phone first:** works at 360px width with no horizontal scroll and 44px tap targets; also checked at 390, 768 and 1280px, phone landscape, light and dark mode.
- **Two languages:** English and Serbian (Cyrillic) throughout.
- **Responsible AI:** AI suggests and flags, a person reviews and decides. Every AI suggestion shows its reason and confidence, and every decision is logged.
- **Multi-client framing:** an accounting firm handling several invented clients, shown one row or card per client.
- **Clearly a demo:** the start screen and home carry the demo notice (made-up data, simulated connections, nothing sent anywhere, simplified rules that are not tax or legal advice, what the demo is for, data stays in the browser) and every screen has the "Demo" tag in the header. Every screen keeps its simulated actions labelled with a one-line reminder next to the action (simulated sending, connection tests, SEF submission, uploads "stay in your browser", sign-in "no real login").
- **Validation messages:** never a bare "invalid": every failed check shows the value seen, what was expected, why, where the value came from and the fix, through the shared `ValidationIssue` (rule in [components.md](components.md#validation-messages-108)).
