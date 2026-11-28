// Invented roles and approval limits (#27). The chosen "Try it as" role lives in localStorage ("demo-role"),
// defaults to owner so the demos work unchanged, and is read by supplier invoices and bank reconciliation.
// Strings are Serbian Latin, shown in Cyrillic like the rest of the demos.
(function () {
  const src = document.currentScript && document.currentScript.src;
  const root = src ? src.replace(/shared\/roles\.js.*$/, "") : "/";
  const LIMIT = 200000; // RSD per payment for an approver; above it a second approver is needed
  const ROLES = ["owner", "accountant", "approver", "advisor"]; // selectable
  const ALL = ROLES.concat("ai");
  // approve: 0 = no right, number = limit per payment (Infinity = none)
  const P = {
    owner: { post: 1, approve: Infinity, vat: 1, export: 1 },
    accountant: { post: 1, approve: 0, vat: 1, export: 1 },
    approver: { post: 0, approve: LIMIT, vat: 0, export: 1 },
    advisor: { post: 0, approve: 0, vat: 0, export: 0 },
    ai: { post: 0, approve: 0, vat: 0, export: 0 },
  };
  const S = {
    en: { names: { owner: "Owner", accountant: "Accountant", approver: "Approver", advisor: "Read-only advisor", ai: "AI assistant" },
      acts: { post: "Post entry", approve: "Approve payment", vat: "Change VAT code", export: "Export" },
      desc: { owner: "Runs the firm. Can do everything, with no payment limit.",
        accountant: "Prepares and posts entries and fixes VAT codes. Cannot release payments; an approver does.",
        approver: "Releases payments up to the limit. Above it, a second approver must also sign.",
        advisor: "Can look at everything and change nothing.",
        ai: "Only suggests. It holds no approval right, so every suggestion waits for a person." },
      yes: "Yes", no: "No", unlimited: "Yes, no limit", upTo: (l) => `Up to ${l} RSD per payment`, second: "above that, a second approver",
      role: "Role", limit: "Limit", tryAs: "Try it as", workingAs: "Working as", link: "Roles and approval limits",
      noApprove: (r) => `${r} cannot approve payments. Switch role to try.`,
      noDecide: (r) => `${r} can only look: no decisions on suggestions.`,
      limitText: (l) => `Needs a second approver: over the ${l} RSD limit per payment.`,
      verbs: { approve: "approve", reject: "reject", undo: "undo a decision on", bulk: "bulk approve" },
      refused: "Refused", refusedLine: (r, v, what, why) => `${r} tried to ${v}${what ? " " + what : ""}. ${why}` },
    sr: { names: { owner: "Vlasnik", accountant: "Računovođa", approver: "Odobravalac", advisor: "Savetnik (samo pregled)", ai: "AI asistent" },
      acts: { post: "Knjiženje", approve: "Odobravanje plaćanja", vat: "Izmena PDV šifre", export: "Izvoz" },
      desc: { owner: "Vodi firmu. Sme sve, bez ograničenja po plaćanju.",
        accountant: "Priprema i knjiži stavke i ispravlja PDV šifre. Ne sme da pusti plaćanje; to radi odobravalac.",
        approver: "Pušta plaćanja do limita. Iznad limita mora da potpiše i drugi odobravalac.",
        advisor: "Može sve da pogleda, a ništa da menja.",
        ai: "Samo predlaže. Nema pravo odobravanja, pa svaki predlog čeka čoveka." },
      yes: "Da", no: "Ne", unlimited: "Da, bez limita", upTo: (l) => `Do ${l} RSD po plaćanju`, second: "iznad toga, drugi odobravalac",
      role: "Uloga", limit: "Limit", tryAs: "Probajte kao", workingAs: "Radite kao", link: "Uloge i limiti odobravanja",
      noApprove: (r) => `${r} ne sme da odobrava plaćanja. Promenite ulogu da probate.`,
      noDecide: (r) => `${r} može samo da gleda: bez odluka o predlozima.`,
      limitText: (l) => `Potreban drugi odobravalac: iznad limita od ${l} RSD po plaćanju.`,
      verbs: { approve: "odobri", reject: "odbije", undo: "poništi odluku za", bulk: "grupno odobri" },
      refused: "Odbijeno", refusedLine: (r, v, what, why) => `${r} je pokušao da ${v}${what ? " " + what : ""}. ${why}` },
  };
  const cyr = (s) => (window.toCyrillic ? window.toCyrillic(s) : s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const str = (lang, k, ...a) => { const v = S[lang][k]; const r = typeof v === "function" ? v(...a) : v; return lang === "sr" ? cyr(r) : r; };
  const name = (role, lang) => (lang === "sr" ? cyr(S.sr.names[role]) : S.en.names[role]);
  const desc = (r, lang) => (lang === "sr" ? cyr(S.sr.desc[r]) : S.en.desc[r]);
  const act = (a, lang) => (lang === "sr" ? cyr(S.sr.acts[a]) : S.en.acts[a]);
  const money = (n, lang) => new Intl.NumberFormat(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

  function get() { try { const v = localStorage.getItem("demo-role"); return ROLES.includes(v) ? v : "owner"; } catch { return "owner"; } }
  function set(r) { try { localStorage.setItem("demo-role", r); } catch { /* ignore */ } document.dispatchEvent(new CustomEvent("roles-change", { detail: r })); }

  // check(role, "approve", amountRsd) -> { ok, why: "role" | "limit" | null }
  function check(role, action, amount) {
    const p = P[role];
    if (action === "approve") {
      if (!p.approve) return { ok: false, why: "role" };
      return amount > p.approve ? { ok: false, why: "limit" } : { ok: true, why: null };
    }
    if (action === "decide") return p.post || p.approve ? { ok: true, why: null } : { ok: false, why: "decide" };
    return p[action] ? { ok: true, why: null } : { ok: false, why: "role" };
  }
  // Visible reason text for a failed check.
  function reason(role, why, lang) {
    if (why === "limit") return str(lang, "limitText", money(LIMIT, lang));
    return str(lang, why === "decide" ? "noDecide" : "noApprove", name(role, lang));
  }
  // Audit line text for a refused attempt: e = { role, action, why, label }
  function refusedText(e, lang) {
    const L = S[lang];
    const line = L.refusedLine(name(e.role, lang), L.verbs[e.action], e.label || "", reason(e.role, e.why, lang));
    return lang === "sr" ? cyr(line) : line;
  }

  function cell(role, a, lang) {
    const p = P[role][a];
    if (a !== "approve") return { ok: !!p, text: str(lang, p ? "yes" : "no") };
    if (!p) return { ok: false, text: str(lang, "no") };
    if (p === Infinity) return { ok: true, text: str(lang, "unlimited") };
    return { ok: true, text: str(lang, "upTo", money(p, lang)), sub: str(lang, "second") };
  }

  // "Try it as" buttons. onChange runs after the role is stored.
  function switcher(el, lang, onChange) {
    const cur = get();
    el.innerHTML = `<span class="role-lbl">${esc(str(lang, "tryAs"))}</span><div class="role-btns" role="group" aria-label="${esc(str(lang, "tryAs"))}">` +
      ROLES.map((r) => `<button type="button" data-role="${r}" aria-pressed="${r === cur}" class="${r === cur ? "on" : ""}">${esc(name(r, lang))}</button>`).join("") + "</div>";
    if (!el._rb) {
      el._rb = true;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-role]"); if (!b) return;
        set(b.dataset.role);
        if (el._cb) el._cb();
      });
    }
    el._cb = onChange;
  }
  // Strip shown inside a demo: current role, switch, link to the roles page.
  function bar(el, lang, onChange) {
    el.className = "role-bar";
    el.innerHTML = `<p class="role-now">${esc(str(lang, "workingAs"))}: <strong>${esc(name(get(), lang))}</strong> · <a href="${root}roles/">${esc(str(lang, "link"))}</a></p><div class="role-sw"></div>`;
    switcher(el.querySelector(".role-sw"), lang, () => { bar(el, lang, onChange); if (onChange) onChange(); });
  }

  window.Roles = { LIMIT, ROLES, ALL, P, get, set, check, reason, refusedText, cell, name, desc, act, str, money, switcher, bar };
})();
