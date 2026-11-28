// App shell: injects the sidebar (top bar + drawer on phones) around the page content. No build step.
// Language lives here (localStorage "demo-lang"); modules handle clicks on [data-lang] buttons themselves.
(function () {
  const src = document.currentScript && document.currentScript.src;
  const root = src ? src.replace(/shared\/shell\.js.*$/, "") : "/";
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };
  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  const cyr = (s) => (window.toCyrillic ? window.toCyrillic(s) : s);

  const TXT = {
    en: { app: "Finance", overview: "Overview", soon: "soon", menu: "Menu", about: "About these topics", modules: "Modules", stepsLbl: "Steps",
      groups: { book: "Bookkeeping", tax: "Tax", close: "Close", review: "Review", ctrl: "Controlling", plan: "Planning" },
      items: { si: "Supplier invoices", br: "Bank reconciliation", ex: "Expense reports", vat: "VAT readiness", mc: "Month-end close tracker", je: "Journal entry testing", roles: "Roles and approval limits", cfo: "CFO dashboard", map: "Automation map" } },
    sr: { app: "Finansije", overview: "Pregled", soon: "uskoro", menu: "Meni", about: "O ovim temama", modules: "Moduli", stepsLbl: "Koraci",
      groups: { book: "Knjigovodstvo", tax: "Porezi", close: "Zaključenje", review: "Provera", ctrl: "Kontroling", plan: "Planiranje" },
      items: { si: "Ulazne fakture", br: "Usklađivanje izvoda", ex: "Izveštaji o troškovima", vat: "Spremnost PDV prijave", mc: "Praćenje zatvaranja meseca", je: "Testiranje knjiženja", roles: "Uloge i limiti odobravanja", cfo: "Dashboard za CFO", map: "Mapa automatizacije" } },
  };
  const NAV = [
    ["book", [["si", "supplier-invoices"], ["br", "bank-reconciliation"], ["ex", null]]],
    ["tax", [["vat", "vat-readiness"]]],
    ["plan", [["map", "automation-map"]]],
    ["close", [["mc", "month-end-close"]]],
    ["review", [["roles", "roles"], ["je", "journal-entry-testing"]]],
    ["ctrl", [["cfo", "cfo-dashboard"]]],
  ];
  const FLAG = {
    en: '<svg class="shell-flag" viewBox="0 0 60 40" width="22" height="15" aria-hidden="true" focusable="false"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="8"/></svg>',
    sr: '<svg class="shell-flag" viewBox="0 0 60 40" width="22" height="15" aria-hidden="true" focusable="false"><rect width="60" height="13.4" fill="#C6363C"/><rect y="13.3" width="60" height="13.4" fill="#0C4076"/><rect y="26.6" width="60" height="13.4" fill="#fff"/><path d="M15 9h12v12a6 6 0 0 1-12 0z" fill="#C6363C" stroke="#EDB92E" stroke-width="1.5"/><path d="M19 13h4v6h-4z" fill="#fff"/></svg>',
  };
  const seg = location.pathname.split("/").filter(Boolean).filter((s) => s !== "index.html")[0] || "";

  function build() {
    const L = TXT[lang];
    const f = lang === "sr" ? cyr : (s) => s;
    const nav = `<a class="shell-item${seg === "" ? " cur" : ""}" href="${root}"${seg === "" ? ' aria-current="page"' : ""}>${f(L.overview)}</a>` +
      NAV.map(([g, items]) => `<div class="shell-group">${f(L.groups[g])}</div>` + items.map(([k, p]) => p
        ? `<a class="shell-item${seg === p ? " cur" : ""}" href="${root}${p}/"${seg === p ? ' aria-current="page"' : ""}>${f(L.items[k])}</a>`
        : `<span class="shell-item" aria-disabled="true">${f(L.items[k])}<em class="shell-soon">${f(L.soon)}</em></span>`).join("")).join("");
    const langBtns = `<div class="shell-lang" role="group" aria-label="Language"><button type="button" data-lang="en" lang="en" aria-label="English">${FLAG.en}<span>EN</span></button><button type="button" data-lang="sr" lang="sr-Cyrl" aria-label="Српски">${FLAG.sr}<span>СР</span></button></div>`;
    const brand = `<a class="shell-brand" href="${root}"><span class="shell-logo" aria-hidden="true">€</span><span>${f(L.app)}</span></a>`;
    const info = `<button type="button" class="shell-info" data-topics aria-label="${f(L.about)}" title="${f(L.about)}"><i aria-hidden="true">ⓘ</i><span>${f(L.about)}</span></button>`;
    return { info, nav, langBtns, brand, L, f };
  }

  { const css = document.createElement("link"); css.rel = "stylesheet"; css.href = root + "shared/topics.css"; document.head.appendChild(css);
    const dg = document.createElement("script"); dg.src = root + "shared/diagrams.js"; document.head.appendChild(dg);
    const js = document.createElement("script"); js.src = root + "shared/topics.js"; document.head.appendChild(js); }
  if (!document.querySelector("link[rel~=icon]")) { const ic = document.createElement("link"); ic.rel = "icon"; ic.href = "data:,"; document.head.appendChild(ic); }
  const shell = document.createElement("div");
  shell.className = "shell";
  const main = document.createElement("div");
  main.className = "shell-main";
  [...document.body.childNodes].forEach((n) => { if (n.nodeName !== "SCRIPT") main.appendChild(n); });
  const bar = document.createElement("header");
  bar.className = "shell-bar";
  const side = document.createElement("aside");
  side.className = "shell-side";
  side.id = "shellSide";
    const scrim = document.createElement("div");
  scrim.className = "shell-scrim";
  // Multi-step demos: the step headings are h2, so the page gets one h1 (the demo name, visually hidden).
  const title = main.querySelector(".screen") ? document.createElement("h1") : null;
  if (title) { title.className = "sr-only"; main.insertBefore(title, main.firstChild); }
  shell.append(bar, side, scrim, main);
  document.body.insertBefore(shell, document.body.firstChild);

  function render() {
    const b = build();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    bar.innerHTML = `<button class="shell-menu" id="shellMenu" aria-controls="shellSide" aria-expanded="${shell.classList.contains("open")}" aria-label="${b.f(b.L.menu)}">☰</button>${b.brand}${b.info}${b.langBtns}`;
    side.innerHTML = `${b.brand}<nav class="shell-nav" aria-label="${b.f(b.L.modules)}">${b.nav}</nav>`;
    const steps = document.getElementById("steps");
    if (steps) steps.setAttribute("aria-label", b.f(b.L.stepsLbl));
    if (title) { const k = (NAV.flatMap(([, it]) => it).find(([, p]) => p === seg) || [])[0]; if (k) title.textContent = b.f(b.L.items[k]); }
    document.querySelectorAll(".shell-lang [data-lang]").forEach((x) => { x.classList.toggle("on", x.dataset.lang === lang); x.setAttribute("aria-pressed", String(x.dataset.lang === lang)); });
  }
  function setOpen(v) {
    shell.classList.toggle("open", v);
    const m = document.getElementById("shellMenu");
    if (m) m.setAttribute("aria-expanded", String(v));
    if (v) { const first = side.querySelector("a"); if (first) first.focus(); } else if (m) m.focus();
  }

  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t.closest) return;
    const lb = t.closest("[data-lang]");
    if (lb) {
      lang = lb.dataset.lang === "sr" ? "sr" : "en";
      store.set("demo-lang", lang);
      render();
      document.dispatchEvent(new CustomEvent("shell-lang", { detail: lang }));
    } else if (t.closest("#shellMenu")) setOpen(!shell.classList.contains("open"));
    else if (t === scrim || (t.closest("a.shell-item") && shell.classList.contains("open"))) shell.classList.remove("open");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shell.classList.contains("open")) setOpen(false); });
  window.addEventListener("resize", () => { if (window.innerWidth > 820) shell.classList.remove("open"); });

  // Step tabs: edge fades only while more tabs are off-screen that way; active tab kept in view (horizontal only, no page jump).
  const stepsNav = document.getElementById("steps");
  if (stepsNav) {
    const fades = () => {
      const max = stepsNav.scrollWidth - stepsNav.clientWidth;
      stepsNav.classList.toggle("fade-l", stepsNav.scrollLeft > 2);
      stepsNav.classList.toggle("fade-r", stepsNav.scrollLeft < max - 2);
    };
    const reveal = () => {
      const on = stepsNav.querySelector("button.on");
      if (on) {
        const l = on.offsetLeft - stepsNav.offsetLeft, r = l + on.offsetWidth;
        if (l < stepsNav.scrollLeft + 28) stepsNav.scrollLeft = Math.max(0, l - 28);
        else if (r > stepsNav.scrollLeft + stepsNav.clientWidth - 28) stepsNav.scrollLeft = r - stepsNav.clientWidth + 28;
      }
      fades();
    };
    stepsNav.addEventListener("scroll", fades, { passive: true });
    window.addEventListener("resize", fades);
    new MutationObserver(() => { stepsNav.setAttribute("aria-label", lang === "sr" ? cyr(TXT.sr.stepsLbl) : TXT.en.stepsLbl); reveal(); }).observe(stepsNav, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  window.Shell = { lang: () => lang, flag: (k) => FLAG[k] };
  render();
})();
