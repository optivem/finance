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
  let clearAt = null; // when the AI queue last reached all clear
  let sampleN = 0;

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
      const level = c >= 90 ? "high" : c >= LOW_CONF ? "mid" : "low";
      return `<div class="field ${level}"><span>${L.f[k]}</span><b class="${k === "pib" || k === "invoice" ? "mono" : ""}">${esc(vals[k])}</b>
        <div class="conf ${level}"><span style="width:${c}%"></span></div><small>${c}%</small></div>`;
    }).join("");
    $("lowNote").hidden = !Object.values(s.conf).some((c) => c < LOW_CONF);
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

  // One audit line per item: who/when/what plus before -> after. Bulk approvals log every item separately.
  function apply(id, action, bulk) {
    const before = decisions[id] || "pending";
    if (action === "undo") delete decisions[id]; else decisions[id] = action;
    auditLog.unshift({ at: new Date(), action, id, before, after: action === "undo" ? "pending" : action, bulk: !!bulk });
  }
  // Role limits (#27): a refused attempt is logged, nothing is decided. EUR items are compared in RSD.
  const rsd = (a) => (a.cur === "EUR" ? a.amount * 117.2 : a.amount);
  const labelOf = (id) => { const a = AI.find((x) => x.id === id); return a ? `${client(a.client).name} · ${a.invoice}` : ""; };
  function refuse(id, action, why) { auditLog.unshift({ at: new Date(), sys: "refused", role: Roles.get(), action, why, label: id ? labelOf(id) : "" }); }
  // All clear (#25): the moment the last pending suggestion is decided, one line goes to the audit log.
  function afterDecide(wasPending) {
    const c = counts();
    if (c.pending === 0 && wasPending > 0) { clearAt = new Date(); auditLog.unshift({ at: clearAt, sys: "clear", n: AI.length, approved: c.approved, rejected: c.rejected }); }
    else if (c.pending > 0) clearAt = null;
  }
  function decide(id, action) {
    const a = AI.find((x) => x.id === id), role = Roles.get();
    const chk = action === "approved" ? Roles.check(role, "approve", rsd(a)) : Roles.check(role, "decide");
    if (!chk.ok) { refuse(id, action === "approved" ? "approve" : action === "rejected" ? "reject" : "undo", chk.why); renderAi(); renderResult(); return; }
    const was = counts().pending;
    apply(id, action, false); afterDecide(was); renderAi(); renderResult();
  }
  function bulkApprove(ids) {
    if (!Roles.check(Roles.get(), "approve", 0).ok) { refuse(null, "bulk", "role"); renderAi(); renderResult(); return; }
    const was = counts().pending;
    ids.forEach((id) => { if (!decisions[id]) apply(id, "approved", true); });
    afterDecide(was); renderAi(); renderResult();
  }
  function loadSample() {
    const n = ++sampleN;
    AI.push({ id: "s" + n, client: "c2", supplier: "Papir Plus d.o.o.", invoice: `PP-26-${100 + n}`, amount: 18600, conf: 88, flag: false,
      sr: { kind: "Primer: PDV šifra", suggestion: "Dodeli PDV šifru 20% za kancelarijski materijal", reason: "Izmišljena stavka za probu: stavke su papir i toneri, osnovna stopa 20%, iznos se slaže." },
      en: { kind: "Sample: VAT code", suggestion: "Assign VAT code 20% to office supplies", reason: "Invented item to try the queue: the lines are paper and toner, standard rate 20%, and the amount adds up." } });
    clearAt = null; render();
  }
  // Flagged items (duplicate, missing SEF, any check flag) are never bulk-approvable, even at high confidence.
  const candidates = () => AI.filter((a) => !decisions[a.id] && !a.flag && Queue.band(a.conf) === "high");
  const highPending = () => { const role = Roles.get(); return Roles.check(role, "approve", 0).ok ? candidates().filter((a) => Roles.check(role, "approve", rsd(a)).ok) : candidates(); };
  const heldBack = () => AI.filter((a) => !decisions[a.id] && a.flag && Queue.band(a.conf) === "high").length;
  function totalText(list) {
    const by = {};
    list.forEach((a) => { by[cur(a)] = (by[cur(a)] || 0) + a.amount; });
    return Object.keys(by).map((c) => `${money(by[c])} ${c}`).join(" + ");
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
    const hp = highPending(), role = Roles.get(), canAny = Roles.check(role, "approve", 0).ok, over = candidates().length - hp.length;
    const cc = counts();
    Queue.allClear($("allClear"), { lang, show: cc.pending === 0, n: AI.length, approved: cc.approved, rejected: cc.rejected, at: clearAt, next: { label: L.steps[4], go: 4 }, onSample: loadSample });
    Queue.bulkBar($("bulkBar"), { lang, noun: ["suggestion", "suggestions", "predloga"], total: totalText(hp), held: heldBack(), onConfirm: bulkApprove,
      blocked: canAny ? "" : Roles.reason(role, "role", lang), onRefuse: () => { refuse(null, "bulk", "role"); renderAi(); renderResult(); },
      note: canAny && over ? `${over} · ${Roles.reason(role, "limit", lang)}` : "",
      items: hp.map((a) => ({ id: a.id, label: `${tx(client(a.client).name)} · ${a.invoice}`, amount: `${money(a.amount)} ${cur(a)}` })) });
    $("aiList").innerHTML = AI.map((a) => {
      const d = decisions[a.id];
      const level = a.conf >= 90 ? "high" : a.conf >= LOW_CONF ? "mid" : "low";
      const x = a[lang === "sr" ? "sr" : "en"];
      const ap = Roles.check(role, "approve", rsd(a)), dc = Roles.check(role, "decide");
      const blk = (c) => (c.ok ? "" : ' aria-disabled="true"');
      const bc = (c) => (c.ok ? "" : " blocked");
      return `<article class="ai ${d || ""} ${level === "low" ? "flag" : ""}">
        <div class="ai-main">
          <div class="ai-kind">${esc(tx(x.kind))}</div>
          <div class="ai-line"><strong>${esc(tx(client(a.client).name))}</strong> · ${esc(tx(a.supplier))} · <span class="mono">${esc(a.invoice)}</span> · ${money(a.amount)} ${cur(a)}</div>
          <p class="ai-sug"><b>${L.suggestion}:</b> ${esc(tx(x.suggestion))}</p>
          <p>${esc(tx(x.reason))}</p>
        </div>
        <div class="ai-side">
          ${Queue.chip(a.conf, lang)}
          <div class="conf ${level}"><span style="width:${a.conf}%"></span></div>
          <small>${L.confidence} ${a.conf}%</small>
          <div class="ai-btns">${d
            ? `<span class="tag ${d}">${L[d]}</span><button class="link${bc(dc)}" data-undo="${a.id}"${blk(dc)}>${L.undo}</button>`
            : `<button class="ok${bc(ap)}" data-approve="${a.id}"${blk(ap)}>${L.approve}</button><button class="no${bc(dc)}" data-reject="${a.id}"${blk(dc)}>${L.reject}</button>`}
          ${!d && !ap.ok ? `<p class="why small">${esc(Roles.reason(role, dc.ok ? ap.why : dc.why, lang))}</p>` : ""}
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
        if (e.sys) return Queue.sysLine(e, lang);
        const a = AI.find((x) => x.id === e.id);
        const label = e.action === "undo" ? L.undone : L[e.action];
        return `<li><time class="mono">${clock(e.at)}</time><span class="tag ${e.action === "undo" ? "" : e.action}">${label}</span>` +
          `<span class="aud-who">${esc(tx(USER))}</span><span class="aud-what"><strong>${esc(tx(client(a.client).name))}</strong> · <span class="mono">${esc(a.invoice)}</span></span>` +
          `<span class="aud-chg">${esc(Queue.change(e.before, e.after, lang))}</span>${e.bulk ? `<span class="tag">${esc(Queue.str(lang, "bulk"))}</span>` : ""}</li>`;
      }).join("")
      : `<li class="empty muted">${L.auditEmpty}</li>`;
    $("flow").innerHTML = FLOW[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
    $("rai").innerHTML = RAI[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
  }

  function renderPanels() {
    const N = NEED[lang === "sr" ? "sr" : "en"], A = AISETUP[lang === "sr" ? "sr" : "en"];
    const li = (x) => `<li>${esc(tx(x))}</li>`;
    $("needSum").textContent = tx(N.title);
    $("needBody").innerHTML =
      `<p class="need">${esc(tx(N.need))}</p><h3 class="sh">${esc(tx(N.storiesTitle))}</h3><ol class="stories">` +
      N.stories.map((x) => `<li><strong>${esc(tx(x.who))}</strong><dl class="gwt"><dt>${esc(tx(N.gwt[0]))}</dt><dd>${esc(tx(x.given))}</dd><dt>${esc(tx(N.gwt[1]))}</dt><dd>${esc(tx(x.when))}</dd><dt>${esc(tx(N.gwt[2]))}</dt><dd>${esc(tx(x.then))}</dd></dl></li>`).join("") +
      `</ol><h3 class="sh">${esc(tx(N.ioTitle))}</h3><ul class="plain">${li(N.inputs)}${li(N.outputs)}</ul>` +
      `<h3 class="sh">${esc(tx(N.layoutTitle))}</h3><div class="scroll-x" tabindex="0"><table class="layout"><thead><tr><th>${esc(tx(N.hField))}</th><th>${esc(tx(N.hType))}</th><th>${esc(tx(N.hExample))}</th></tr></thead><tbody>` +
      ERP_LAYOUT.map(([f, ty, ex]) => `<tr><td class="mono">${f}</td><td class="mono">${ty}</td><td class="mono">${ex}</td></tr>`).join("") +
      `</tbody></table></div><p class="muted small">${esc(tx(N.excel))}</p>`;
    $("aiSum").textContent = tx(A.title);
    const acc = (A.correct / A.cases) * 100;
    $("aiBody").innerHTML =
      `<h3 class="sh">${esc(tx(A.promptTitle))}</h3><blockquote class="prompt">${esc(tx(A.prompt))}</blockquote>` +
      `<div class="card testset"><h3 class="sh">${esc(tx(A.testTitle))} <span class="tag">${esc(tx(A.testTag))}</span></h3><p class="muted small">${esc(tx(A.testNote))}</p>` +
      `<div class="kpis"><div class="kpi"><span>${int(A.cases)}</span><small>${esc(tx(A.kCases))}</small></div>` +
      `<div class="kpi good"><span>${new Intl.NumberFormat(loc(), { maximumFractionDigits: 1 }).format(acc)}%</span><small>${esc(tx(A.kAcc))}</small></div>` +
      `<div class="kpi warn"><span>${A.fp}</span><small>${esc(tx(A.kFp))}</small></div>` +
      `<div class="kpi warn"><span>${A.fn}</span><small>${esc(tx(A.kFn))}</small></div></div>` +
      `<p class="small">${esc(tx(A.sum(A.correct, A.fp, A.fn, A.cases)))}</p><p class="muted small">${esc(tx(A.fpNote))} ${esc(tx(A.fnNote))}</p>` +
      `<p class="guard small">${esc(tx(A.thr(A.threshold)))}</p></div>`;
  }

  function renderImpact() {
    const I = IMPACT[lang === "sr" ? "sr" : "en"], months = IMPACT.months[lang === "sr" ? "sr" : "en"];
    const num = (v, d) => new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
    $("impact").innerHTML = `<h3>${esc(tx(I.title))}</h3><p class="muted small">${esc(tx(I.lead))}</p>` +
      IMPACT.series.map((s) => {
        const max = Math.max(...s.v);
        return `<div class="imp"><h4>${esc(tx(I.labels[s.key]))}</h4><div class="imp-cols">` +
          s.v.map((v, i) => `<div class="imp-col"><div class="imp-bar"><span class="imp-${s.key}" style="height:${Math.max(6, (v / max) * 100)}%"></span></div><b>${num(v, s.dec)}${s.unit}</b><small>${esc(tx(months[i]))}</small></div>`).join("") +
          `</div></div>`;
      }).join("") +
      `<h4>${esc(tx(I.reasonsTitle))}</h4><ol class="reasons">` +
      I.reasons.map((x) => `<li><strong>${esc(tx(x.r))}</strong> <span class="tag">${x.n}</span><br><span class="muted small">${esc(tx(I.improveTitle))}: ${esc(tx(x.fix))}</span></li>`).join("") + `</ol>`;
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
    Roles.bar($("roleBar"), lang, renderAi);
    renderAi();
    renderManual();
    renderResult();
    renderPanels();
    renderImpact();
  }

  function exportCsv() {
    const rows = [["client", "supplier", "invoice", "amount", "currency", "check_failed", "resolution", "status"]];
    AI.forEach((a) => rows.push([client(a.client).name, a.supplier, a.invoice, a.amount.toFixed(2), cur(a), a.en.kind, a.en.suggestion, decisions[a.id] || "pending"]));
    MANUAL.forEach((m) => rows.push([client(m.client).name, m.supplier, "", m.amount.toFixed(2), "RSD", m.en.reason, "", "open"]));
    CLIENTS.forEach((c) => rows.push([c.name, "", "", "", "", "", `${total(c)} invoices received`, "summary"]));
    const en = T.en;
    auditLog.slice().reverse().forEach((e) => {
      const stamp = e.at.toISOString().replace("T", " ").slice(0, 19);
      if (e.sys) { rows.push(["", "", "", "", "", "audit_log", `${Queue.sysText(e, "en")} (${USER})`, stamp]); return; }
      const a = AI.find((x) => x.id === e.id);
      rows.push([client(a.client).name, a.supplier, a.invoice, "", "", "audit_log", `${e.action === "undo" ? en.undone : en[e.action]} by ${USER} (${Queue.change(e.before, e.after, "en").replace("→", "->")}${e.bulk ? ", bulk" : ""})`, stamp]);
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

  // Deep links from help.html: index.html#step-3 opens screen 3.
  function fromHash() {
    const m = /^#step-([1-5])$/.exec(location.hash);
    if (m) { screen = +m[1] - 1; return true; }
    return false;
  }
  fromHash();
  window.addEventListener("hashchange", () => { if (fromHash()) { render(); window.scrollTo({ top: 0 }); } });
  render();
})();
