(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  let sample = 2;
  const auditLog = []; // newest first: { at, action, id }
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
  const loc = () => (lang === "sr" ? "sr-Cyrl-RS" : "en-GB");
  const money = (n) => new Intl.NumberFormat(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const int = (n) => new Intl.NumberFormat(loc()).format(n);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cur = (r) => r.cur || "RSD";
  const client = (id) => CLIENTS.find((c) => c.id === id);
  const $ = (id) => document.getElementById(id);

  // Serbian tax ID (PIB): 9 digits, ISO 7064 MOD 11,10 check digit.
  function pibValid(pib) {
    if (!/^\d{9}$/.test(pib)) return false;
    let p = 10;
    for (let i = 0; i < 8; i++) { let s = (p + +pib[i]) % 10; if (s === 0) s = 10; p = (2 * s) % 11; }
    return (11 - p) % 10 === +pib[8];
  }
  const vatOk = (r) => [0.2, 0.1].some((rate) => Math.abs(r.net * rate - r.vat) < 0.5);

  function checks(r) {
    return {
      pib: r.pib === null ? "na" : pibValid(r.pib) ? "ok" : "fail",
      vat: r.cur ? "warn" : vatOk(r) ? "ok" : "fail",
      dup: r.dup ? "fail" : "ok",
      sef: r.sef === null ? "na" : r.sef ? "ok" : "fail",
      po: r.po,
    };
  }

  function table(el, cols, rows, numCols) {
    const c = t().cols;
    const cls = (k) => (numCols.includes(k) ? "num" : "");
    el.innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${cls(k)}">${c[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${cls(k)}" data-label="${c[k]}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }

  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }

  const total = (c) => c.sef + c.email + c.scan;
  const ALL = CLIENTS.reduce((s, c) => s + total(c), 0);
  const EXC = AI.length + MANUAL.length;
  const AUTO = ALL - EXC;

  function renderInbox() {
    const L = t();
    const sum = (k) => CLIENTS.reduce((s, c) => s + c[k], 0);
    kpis($("kpiInbox"), [
      [L.kClients, CLIENTS.length], [L.kInvoices, ALL], [L.kSef, sum("sef")], [L.kEmail, sum("email")], [L.kScan, sum("scan")],
    ]);
    table($("tblInbox"), ["client", "industry", "sef", "email", "scan", "invoices"],
      CLIENTS.map((c) => ({ client: `<strong>${esc(tx(c.name))}</strong>`, industry: esc(tx(lang === "sr" ? c.sr : c.en)),
        sef: c.sef, email: c.email, scan: c.scan, invoices: `<strong>${total(c)}</strong>` })),
      ["sef", "email", "scan", "invoices"]);
  }

  function renderSample() {
    const L = t();
    const s = SAMPLES[sample];
    document.querySelectorAll("[data-sample]").forEach((b) => b.classList.toggle("on", +b.dataset.sample === sample));
    const tot = s.net + s.vat;
    $("doc").className = "doc " + s.channel;
    $("doc").innerHTML = `
      <div class="doc-head"><div><strong>${esc(tx(s.supplier))}</strong><small>${L.f.pib} ${s.pib}</small></div>
        <div class="doc-no">${esc(s.invoice)}<small>${s.date}</small></div></div>
      <p class="doc-buyer"><small>${L.buyer}</small>${esc(tx(client(s.client).name))}</p>
      <table class="doc-lines"><thead><tr><th>${L.item}</th><th class="num">${L.qty}</th><th class="num">${L.price}</th><th class="num">${L.sum}</th></tr></thead>
      <tbody>${s.lines.map(([d, q, p]) => `<tr><td>${esc(tx(d))}</td><td class="num">${q}</td><td class="num">${money(p)}</td><td class="num">${money(q * p)}</td></tr>`).join("")}</tbody></table>
      <dl class="doc-tot"><dt>${L.f.net}</dt><dd>${money(s.net)}</dd><dt>${L.f.vat} 20%</dt><dd>${money(s.vat)}</dd><dt><b>${L.f.total}</b></dt><dd><b>${money(tot)}</b></dd></dl>`;
    const vals = { supplier: tx(s.supplier), pib: s.pib, invoice: s.invoice, date: s.date, due: s.due, net: money(s.net), vat: money(s.vat), total: money(tot), ref: tx(s.ref) };
    $("srcNote").textContent = s.channel === "sef" ? L.srcSef : L.srcAi;
    $("fields").innerHTML = Object.keys(vals).map((k) => {
      const c = s.conf[k];
      const level = c >= 90 ? "high" : c >= 75 ? "mid" : "low";
      return `<div class="field ${level}"><span>${L.f[k]}</span><b class="${k === "pib" || k === "invoice" ? "mono" : ""}">${esc(vals[k])}</b>
        <div class="conf ${level}"><span style="width:${c}%"></span></div><small>${c}%</small></div>`;
    }).join("");
    $("lowNote").hidden = !Object.values(s.conf).some((c) => c < 75);
  }

  function renderChecks() {
    const L = t();
    const mark = (v) => `<span class="chk ${v}">${L.chk[v]}</span>`;
    table($("tblChecks"), ["client", "supplier", "invoice", "total", "pib", "vat", "dup", "sef", "po"],
      CHECKED.map((r) => {
        const k = checks(r);
        return { client: esc(tx(client(r.client).name)), supplier: esc(tx(r.supplier)), invoice: `<span class="mono">${esc(r.invoice)}</span>`,
          total: `${money(r.net + r.vat)} ${cur(r)}`, pib: mark(k.pib), vat: mark(k.vat), dup: mark(k.dup), sef: mark(k.sef), po: mark(k.po) };
      }), ["total"]);
    $("passNote").textContent = L.passAll(AUTO, ALL);
  }

  function decide(id, action) {
    if (action === "undo") delete decisions[id]; else decisions[id] = action;
    auditLog.unshift({ at: new Date(), action, id });
    renderAi(); renderResult();
  }
  const clock = (d) => d.toLocaleTimeString(loc(), { hour12: false });

  function counts() {
    const v = Object.values(decisions);
    const approved = v.filter((d) => d === "approved").length;
    const rejected = v.filter((d) => d === "rejected").length;
    return { approved, rejected, pending: AI.length - approved - rejected };
  }

  function renderAi() {
    const L = t();
    $("aiList").innerHTML = AI.map((a) => {
      const d = decisions[a.id];
      const level = a.conf >= 90 ? "high" : a.conf >= 75 ? "mid" : "low";
      const x = a[lang === "sr" ? "sr" : "en"];
      return `<article class="ai ${d || ""} ${level === "low" ? "flag" : ""}">
        <div class="ai-main">
          <div class="ai-kind">${esc(tx(x.kind))}</div>
          <div class="ai-line"><strong>${esc(tx(client(a.client).name))}</strong> · ${esc(tx(a.supplier))} · <span class="mono">${esc(a.invoice)}</span> · ${money(a.amount)} ${cur(a)}</div>
          <p class="ai-sug"><b>${L.suggestion}:</b> ${esc(tx(x.suggestion))}</p>
          <p>${esc(tx(x.reason))}</p>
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

  function renderManual() {
    const L = t();
    const ch = { sef: L.cols.sef, email: L.cols.email, scan: L.cols.scan };
    table($("tblManual"), ["client", "supplier", "total", "channel", "reason", "owner"],
      MANUAL.map((m) => {
        const x = m[lang === "sr" ? "sr" : "en"];
        return { client: esc(tx(client(m.client).name)), supplier: esc(tx(m.supplier)), total: `${money(m.amount)} RSD`, channel: `<span class="tag">${ch[m.channel]}</span>`,
          reason: esc(tx(x.reason)), owner: `<span class="tag">${esc(tx(x.owner))}</span>` };
      }), ["total"]);
  }

  function renderResult() {
    const L = t();
    const c = counts();
    const manualMin = ALL * 6;
    const autoMin = Math.round(AUTO * 0.5 + AI.length * 3 + MANUAL.length * 8);
    const savedPct = Math.round((1 - autoMin / manualMin) * 100);
    kpis($("kpiResult"), [
      [L.kInvoices, ALL],
      [L.kAuto, `${AUTO} (${Math.round((AUTO / ALL) * 100)}%)`, "good"],
      [L.kApproved, `${c.approved} / ${AI.length}`, "ai"],
      [L.kManual, MANUAL.length + c.rejected + c.pending, "warn"],
      [L.kSaved, `${savedPct}%`, "good"],
    ]);
    const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
    const savedH = (manualMin - autoMin) / 60;
    $("timeBars").innerHTML =
      `<div class="bar"><label>${L.timeManual}</label><div><span class="b-manual" style="width:100%"></span></div><b>${fmt(manualMin)}</b></div>` +
      `<div class="bar"><label>${L.timeAuto}</label><div><span class="b-auto" style="width:${(autoMin / manualMin) * 100}%"></span></div><b>${fmt(autoMin)}</b></div>` +
      `<p class="per-month">${L.perMonth(int(Math.round(savedH)), new Intl.NumberFormat(loc(), { maximumFractionDigits: 1 }).format(savedH / CLIENTS.length))}</p>`;

    $("ready").innerHTML = CLIENTS.map((cl) => {
      const ex = AI.filter((a) => a.client === cl.id);
      const open = MANUAL.filter((m) => m.client === cl.id).length + ex.filter((a) => decisions[a.id] !== "approved").length;
      const pct = Math.floor(((total(cl) - open) / total(cl)) * 100);
      return `<div class="bar"><label>${esc(tx(cl.name))}</label><div><span class="${open ? "b-ai" : "b-auto"}" style="width:${pct}%"></span></div><b>${pct}%${open ? ` · ${open}` : " ✓"}</b></div>`;
    }).join("");

    $("caught").innerHTML = AI.filter((a) => a.flag)
      .map((a) => `<li><strong>${esc(tx(a[lang === "sr" ? "sr" : "en"].kind))}</strong> · ${esc(tx(client(a.client).name))}, ${money(a.amount)} ${cur(a)}</li>`).join("");

    const st = decisions.a1 || "pending";
    $("postStatus").className = "tag " + (st === "pending" ? "" : st);
    $("postStatus").textContent = L.postStatus[st];
    $("tblPost").innerHTML =
      `<thead><tr><th>${L.acct}</th><th></th><th class="num">${L.debit}</th><th class="num">${L.credit}</th></tr></thead><tbody>` +
      POSTING.map((p) => `<tr><td class="mono" data-label="${L.acct}">${p.acct}</td><td class="pname">${esc(tx(p[lang === "sr" ? "sr" : "en"]))}</td><td class="num" data-label="${L.debit}">${p.d ? money(p.d) : ""}</td><td class="num" data-label="${L.credit}">${p.c ? money(p.c) : ""}</td></tr>`).join("") +
      "</tbody>";
    $("audit").innerHTML = auditLog.length
      ? auditLog.map((e) => {
        const a = AI.find((x) => x.id === e.id);
        const label = e.action === "undo" ? L.undone : L[e.action];
        return `<li><time class="mono">${clock(e.at)}</time><span class="tag ${e.action === "undo" ? "" : e.action}">${label}</span>` +
          `<span class="aud-who">${esc(tx(USER))}</span><span class="aud-what"><strong>${esc(tx(client(a.client).name))}</strong> · <span class="mono">${esc(a.invoice)}</span></span></li>`;
      }).join("")
      : `<li class="empty muted">${L.auditEmpty}</li>`;
    $("flow").innerHTML = FLOW[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
    $("rai").innerHTML = RAI[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
  }

  function render() {
    const L = t();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.appName} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
    $("steps").innerHTML = L.steps
      .map((s, i) => `<button class="${i === screen ? "on" : i < screen ? "done" : ""}" data-go="${i}"><i>${i + 1}</i>${s}</button>`).join("");
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", +el.dataset.screen === screen));
    renderInbox();
    renderSample();
    renderChecks();
    renderAi();
    renderManual();
    renderResult();
  }

  function exportCsv() {
    const rows = [["client", "supplier", "invoice", "amount", "currency", "check_failed", "resolution", "status"]];
    AI.forEach((a) => rows.push([client(a.client).name, a.supplier, a.invoice, a.amount.toFixed(2), cur(a), a.en.kind, a.en.suggestion, decisions[a.id] || "pending"]));
    MANUAL.forEach((m) => rows.push([client(m.client).name, m.supplier, "", m.amount.toFixed(2), "RSD", m.en.reason, "", "open"]));
    CLIENTS.forEach((c) => rows.push([c.name, "", "", "", "", "", `${total(c)} invoices received`, "summary"]));
    const en = T.en;
    auditLog.slice().reverse().forEach((e) => {
      const a = AI.find((x) => x.id === e.id);
      const stamp = e.at.toISOString().replace("T", " ").slice(0, 19);
      rows.push([client(a.client).name, a.supplier, a.invoice, "", "", "audit_log", `${e.action === "undo" ? en.undone : en[e.action]} by ${USER}`, stamp]);
    });
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "supplier-invoices-2026-11.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.lang) { lang = b.dataset.lang; store.set("demo-lang", lang); render(); }
    else if (b.dataset.go !== undefined) { screen = +b.dataset.go; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.sample !== undefined) { sample = +b.dataset.sample; renderSample(); }
    else if (b.dataset.approve) { decide(b.dataset.approve, "approved"); }
    else if (b.dataset.reject) { decide(b.dataset.reject, "rejected"); }
    else if (b.dataset.undo) { decide(b.dataset.undo, "undo"); }
    else if (b.id === "exportBtn") exportCsv();
  });

  render();
})();
