(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  const decisions = {}; // id -> "approved" | "rejected"

  // Serbian strings are written in Latin script and shown in Cyrillic.
  const cyrDeep = (v) => typeof v === "string" ? toCyrillic(v)
    : Array.isArray(v) ? v.map(cyrDeep)
    : typeof v === "function" ? (...a) => toCyrillic(v(...a))
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cyrDeep(x)]))
    : v;
  const DICT = { en: T.en, sr: cyrDeep(T.sr) };
  const t = () => DICT[lang];
  const tx = (s) => (lang === "sr" ? toCyrillic(s) : s);
  const money = (n) => new Intl.NumberFormat(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function table(el, cols, rows, numCol) {
    const c = t().cols;
    el.innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${k === numCol ? "num" : ""}">${c[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${k === numCol ? "num" : ""}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }

  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }

  function counts() {
    const approved = Object.values(decisions).filter((d) => d === "approved").length;
    const rejected = Object.values(decisions).filter((d) => d === "rejected").length;
    return { approved, rejected, pending: AI.length - approved - rejected };
  }

  function renderAi() {
    const L = t();
    document.getElementById("aiList").innerHTML = AI.map((a) => {
      const d = decisions[a.id];
      const level = a.conf >= 90 ? "high" : a.conf >= 75 ? "mid" : "low";
      return `<article class="ai ${d || ""} ${a.flag ? "flag" : ""}">
        <div class="ai-main">
          <div class="ai-kind">${esc(tx(a[lang].kind))}</div>
          <div class="ai-line"><strong>${esc(tx(a.payer))}</strong> · ${money(a.amount)} RSD → <span class="mono">${esc(tx(a.target))}</span></div>
          <p>${esc(tx(a[lang].reason))}</p>
        </div>
        <div class="ai-side">
          <div class="conf ${level}"><span style="width:${a.conf}%"></span></div>
          <small>${L.confidence} ${a.conf}%</small>
          <div class="ai-btns">${d
            ? `<span class="tag ${d}">${L[d]}</span><button class="link" data-undo="${a.id}">${L.undo}</button>`
            : `<button class="ok" data-approve="${a.id}">${L.approve}</button><button class="no" data-reject="${a.id}">${L.reject}</button>`}
          </div>
        </div>
      </article>`;
    }).join("");
  }

  function renderResult() {
    const L = t();
    const c = counts();
    const manualMin = 42 * 4;
    const autoMin = AI.length * 2 + MANUAL.length * 4 + 2;
    const savedPct = Math.round((1 - autoMin / manualMin) * 100);
    kpis(document.getElementById("kpiResult"), [
      [L.kTx, 42],
      [L.kAuto, `${AUTO.length} (${Math.round((AUTO.length / 42) * 100)}%)`, "good"],
      [L.kApproved, `${c.approved} / ${AI.length}`, "ai"],
      [L.kManual, MANUAL.length + c.rejected, "warn"],
      [L.kSaved, `${savedPct}%`, "good"],
    ]);
    const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
    document.getElementById("timeBars").innerHTML =
      `<div class="bar"><label>${L.timeManual}</label><div><span class="b-manual" style="width:100%"></span></div><b>${fmt(manualMin)}</b></div>` +
      `<div class="bar"><label>${L.timeAuto}</label><div><span class="b-auto" style="width:${(autoMin / manualMin) * 100}%"></span></div><b>${fmt(autoMin)}</b></div>` +
      `<p class="per-month">${L.perMonth(Math.round(((manualMin - autoMin) * 22) / 60))}</p>`;
    document.getElementById("caught").innerHTML = AI.filter((a) => a.flag)
      .map((a) => `<li><strong>${esc(tx(a[lang].kind))}</strong> — ${esc(tx(a.payer))}, ${money(a.amount)} RSD</li>`).join("");
    document.getElementById("flow").innerHTML = FLOW[lang].map((s) => `<li>${esc(tx(s))}</li>`).join("");
    document.getElementById("rai").innerHTML = RAI[lang].map((s) => `<li>${esc(tx(s))}</li>`).join("");
  }

  function render() {
    const L = t();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.appName} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));

    document.getElementById("steps").innerHTML = L.steps
      .map((s, i) => `<button class="${i === screen ? "on" : i < screen ? "done" : ""}" data-go="${i}"><i>${i + 1}</i>${s}</button>`).join("");
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", +el.dataset.screen === screen));
    const on = document.querySelector("#steps button.on");
    if (on) { const s = document.getElementById("steps"); s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }

    table(document.getElementById("tblBank"), ["date", "payer", "ref", "amount"],
      BANK_PREVIEW.map((r) => ({ ...r, payer: esc(tx(r.payer)), amount: money(r.amount) })), "amount");
    table(document.getElementById("tblErp"), ["doc", "customer", "invoice", "amount", "due"],
      ERP_PREVIEW.map((r) => ({ ...r, customer: esc(tx(r.customer)), doc: `<span class="mono">${r.doc}</span>`, amount: money(r.amount) })), "amount");

    kpis(document.getElementById("kpiAuto"), [
      [L.kTx, 42], [L.kAuto, AUTO.length, "good"], [L.kAi, AI.length, "ai"], [L.kManual, MANUAL.length, "warn"],
    ]);
    const shown = 10;
    table(document.getElementById("tblAuto"), ["payer", "ref", "invoice", "amount", "rule"],
      AUTO.slice(0, shown).map((r) => ({ payer: esc(tx(r.payer)), ref: `<span class="mono">${r.ref}</span>`, invoice: r.invoice, amount: money(r.amount), rule: `<span class="tag approved">#${r.rule}</span>` })), "amount");
    document.getElementById("autoMore").textContent = L.shownOf(shown, AUTO.length);

    renderAi();
    table(document.getElementById("tblManual"), ["payer", "amount", "ref", "reason", "owner"],
      MANUAL.map((m) => ({ payer: esc(tx(m.payer)), amount: money(m.amount), ref: esc(tx(m.ref)), reason: esc(tx(m[lang].reason)), owner: `<span class="tag">${esc(tx(m[lang].owner))}</span>` })), "amount");
    renderResult();
  }

  function exportCsv() {
    const rows = [["source", "payer", "amount_rsd", "matched_to", "status"]];
    AUTO.forEach((r) => rows.push(["rule", r.payer, r.amount.toFixed(2), r.invoice, "auto"]));
    AI.forEach((a) => rows.push(["ai", a.payer, a.amount.toFixed(2), a.target, decisions[a.id] || "pending"]));
    MANUAL.forEach((m) => rows.push(["manual", m.payer, m.amount.toFixed(2), "", "open"]));
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "uskladjivanje-izvod-214.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.lang) { lang = b.dataset.lang; store.set("demo-lang", lang); render(); }
    else if (b.dataset.go !== undefined) { screen = +b.dataset.go; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.approve) { decisions[b.dataset.approve] = "approved"; renderAi(); renderResult(); }
    else if (b.dataset.reject) { decisions[b.dataset.reject] = "rejected"; renderAi(); renderResult(); }
    else if (b.dataset.undo) { delete decisions[b.dataset.undo]; renderAi(); renderResult(); }
    else if (b.id === "exportBtn") exportCsv();
  });

  render();
})();
