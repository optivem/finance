# Demos

Static mockups with invented data, showing how processes can be automated. Live at **https://demo.optivem.com**.

| Demo | What it shows |
|---|---|
| [Bank reconciliation](bank-reconciliation/) | Bank statement vs. ERP open items: rule-based matching, AI suggestions with a reason and confidence, human approval, manual queue, time saved, errors caught, CSV export, and the same flow mapped to Power Automate. Serbian with an English toggle. |

## Run locally

Plain HTML/CSS/JS, no build step. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Hosting

Cloudflare Pages project `optivem-demo` (`optivem-demo.pages.dev`), connected to this repo (production branch `main`, no build command, output directory `/`). `demo.optivem.com` is a `CNAME` to `optivem-demo.pages.dev`, set in Bluehost **Advanced DNS** (the authoritative store, not cPanel Zone Editor).
