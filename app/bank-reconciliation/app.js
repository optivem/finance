(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  const fromHash = () => { const m = /^#step-([1-6])$/.exec(location.hash); return m ? +m[1] - 1 : null; };
  if (fromHash() !== null) screen = fromHash();
  const decisions = {}; // id -> "approved" | "rejected"
  let clearAt = null; // when the AI queue last reached all clear
  let sampleN = 0;
  const auditLog = []; // newest first: { at, action, id }
  const openPost = new Set();
  let beforeOpen = false;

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
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${k === numCol ? "num" : ""}" data-label="${c[k]}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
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
    const hp = highPending(), role = Roles.get(), canAny = Roles.check(role, "approve", 0).ok, over = candidates().length - hp.length;
    const cc = counts();
    Queue.allClear(document.getElementById("allClear"), { lang, show: cc.pending === 0, n: AI.length, approved: cc.approved, rejected: cc.rejected, at: clearAt, next: { label: L.steps[4], go: 4 }, onSample: loadSample });
    Queue.bulkBar(document.getElementById("bulkBar"), { lang, noun: ["match", "matches", "uparivanja"], total: `${money(hp.reduce((s, a) => s + a.amount, 0))} RSD`, held: heldBack(), onConfirm: bulkApprove,
      blocked: canAny ? "" : Roles.reason(role, "role", lang), onRefuse: () => { refuse(null, "bulk", "role"); refreshAll(); },
      note: canAny && over ? `${over} · ${Roles.reason(role, "limit", lang)}` : "",
      items: hp.map((a) => ({ id: a.id, label: tx(a.payer), amount: `${money(a.amount)} RSD` })) });
    document.getElementById("aiList").innerHTML = AI.map((a) => {
      const d = decisions[a.id];
      const level = a.conf >= 90 ? "high" : a.conf >= AI_LOW ? "mid" : "low";
      const lines = POSTING[a.id] || [];
      const ap = Roles.check(role, "approve", a.amount), dc = Roles.check(role, "decide");
      const blk = (c) => (c.ok ? "" : ' aria-disabled="true"');
      const bc = (c) => (c.ok ? "" : " blocked");
      const open = openPost.has(a.id);
      const st = d || "pending";
      const post = !open ? "" : `<div class="ai-post"><p class="muted small">${L.postTitle} <span class="tag ${d || ""}">${L.postStatus[st]}</span></p>` + (lines.length
        ? `<table class="post"><thead><tr><th>${L.acct}</th><th></th><th class="num">${L.debit}</th><th class="num">${L.credit}</th></tr></thead><tbody>` +
          lines.map(([ac, dr, cr]) => `<tr><td class="mono" data-label="${L.acct}">${ac}</td><td class="pname">${esc(tx(ACCT[ac][lang]))}</td><td class="num" data-label="${L.debit}">${dr ? money(dr) : ""}</td><td class="num" data-label="${L.credit}">${cr ? money(cr) : ""}</td></tr>`).join("") + "</tbody></table>"
        : `<p>${L.postNone}</p>`) + "</div>";
      return `<article class="ai ${d || ""} ${a.flag ? "flag" : ""}"><div class="ai-row">
        <div class="ai-main">
          <div class="ai-kind">${esc(tx(a[lang].kind))}</div>
          <div class="ai-line"><strong>${esc(tx(a.payer))}</strong> · ${money(a.amount)} RSD → <span class="mono">${esc(tx(a.target))}</span></div>
          <p>${esc(tx(a[lang].reason))}</p>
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
          <button class="link" data-post="${a.id}" aria-expanded="${open}">${open ? L.postHide : L.postShow}</button>
        </div></div>${post}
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
    const fmtT = (d) => d.toLocaleTimeString(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    document.getElementById("auditLog").innerHTML = auditLog.length
      ? auditLog.map((e) => {
          if (e.sys) return Queue.sysLine(e, lang);
          const a = AI.find((x) => x.id === e.id);
          return `<li><span class="mono">${fmtT(e.at)}</span> <span class="tag ${e.action === "undone" ? "" : e.action}">${L.auditAct[e.action]}</span> <strong>${esc(tx(a[lang].kind))}</strong> · ${esc(tx(a.payer))}, ${money(a.amount)} RSD <small class="muted">${esc(L.auditUser)}</small> <span class="aud-chg">${esc(Queue.change(e.before, e.after, lang))}</span>${e.bulk ? ` <span class="tag">${esc(Queue.str(lang, "bulk"))}</span>` : ""}</li>`;
        }).join("")
      : `<li class="muted">${L.auditEmpty}</li>`;
    document.getElementById("flow").innerHTML = FLOW[lang].map((s) => `<li>${esc(tx(s))}</li>`).join("");
    document.getElementById("rai").innerHTML = RAI[lang].map((s) => `<li>${esc(tx(s))}</li>`).join("");
  }

  function renderPanels() {
    const L = t();
    const N = L.need;
    const li = (arr) => "<ul>" + arr.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    document.getElementById("needSum").textContent = N.title;
    document.getElementById("needBody").innerHTML =
      `<h3 class="sh">${N.needLabel}</h3><p>${esc(N.need)}</p><h3 class="sh">${N.storiesLabel}</h3><ol class="stories">` +
      N.stories.map((s) => `<li><p>${esc(s.s)}</p><dl class="gwt"><dt>${N.gL}</dt><dd>${esc(s.g)}</dd><dt>${N.wL}</dt><dd>${esc(s.w)}</dd><dt>${N.tL}</dt><dd>${esc(s.t)}</dd></dl></li>`).join("") +
      `</ol><h3 class="sh">${N.ioLabel}</h3><div class="grid2 io"><div><strong>${N.inLabel}</strong>${li(N.inputs)}</div><div><strong>${N.outLabel}</strong>${li(N.outputs)}</div></div>` +
      `<h3 class="sh">${N.layoutLabel}</h3><div class="tscroll"><table class="fields"><thead><tr><th>${N.cols.field}</th><th>${N.cols.type}</th><th>${N.cols.example}</th></tr></thead><tbody>` +
      POST_FIELDS.map(([f, ty, ex]) => `<tr><td class="mono">${f}</td><td>${ty}</td><td class="mono">${esc(ex)}</td></tr>`).join("") +
      `</tbody></table></div><p class="muted small">${esc(N.excel)}</p>`;

    const A = L.ai, X = AI_TEST;
    const pct = (n) => (n / X.cases * 100).toFixed(1);
    document.getElementById("aiSum").textContent = A.title;
    document.getElementById("aiBody").innerHTML =
      `<h3 class="sh">${A.promptLabel}</h3><blockquote class="prompt">${esc(A.prompt)}</blockquote>` +
      `<div class="testcard"><span class="tag">${A.testBadge}</span><h3 class="sh">${A.testTitle}</h3><p class="muted small">${esc(A.testNote)}</p><div class="kpis">` +
      [[A.kCases, X.cases], [A.kAcc, pct(X.correct) + "%", "good"], [A.kCorrect, X.correct, "good"], [A.kFp, X.falsePos, "warn"], [A.kFn, X.falseNeg, "warn"]]
        .map(([l, v, c]) => `<div class="kpi ${c || ""}"><span>${v}</span><small>${l}</small></div>`).join("") +
      `</div><p class="muted small">${X.correct} + ${X.falsePos} + ${X.falseNeg} = ${X.cases}</p><p class="muted small">${A.fpNote}<br>${A.fnNote}</p><p class="thr">${A.thr.replace("{t}", AI_LOW)}</p></div>`;

    const S = L.sol;
    const sc = S.cols;
    document.getElementById("solCard").innerHTML =
      `<h3>${S.title}</h3><p class="sol-name">${esc(S.name)}</p><dl class="sol"><dt>${S.ownerLabel}</dt><dd>${esc(S.owner)}</dd><dt>${S.processLabel}</dt><dd>${esc(S.process)}</dd><dt>${S.partsLabel}</dt><dd>${esc(S.parts)}</dd><dt>${S.versionLabel}</dt><dd>${esc(S.version)}</dd><dt>${S.usedLabel}</dt><dd>${esc(S.used)}</dd></dl>` +
      `<table class="stack"><thead><tr>${["client", "country", "format", "cur", "tol"].map((k) => `<th>${sc[k]}</th>`).join("")}</tr></thead><tbody>` +
      S.rows.map((r) => `<tr><td data-label="${sc.client}"><strong>${esc(r.c)}</strong></td><td data-label="${sc.country}">${esc(r.k)}</td><td data-label="${sc.format}">${esc(r.f)}</td><td data-label="${sc.cur}">${r.cur}</td><td data-label="${sc.tol}">${esc(r.tol)}</td></tr>`).join("") +
      `</tbody></table><p class="guard">${esc(S.msg)}</p>`;

    const I = L.impact;
    const nf = (n) => new Intl.NumberFormat(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { maximumFractionDigits: 1 }).format(n);
    const metric = (key, unit, cls) => {
      const v = IMPACT[key], max = Math.max(...v);
      return `<div class="imp"><h4>${I.m[key === "ovr" ? "ovr" : key]}</h4><ol class="imp-cols">` +
        v.map((x, i) => `<li><span class="imp-bar ${cls}" style="--h:${Math.max(6, Math.round((x / max) * 100))}"></span><b>${nf(x)}${unit}</b><small>${I.months[i]}</small></li>`).join("") + "</ol></div>";
    };
    document.getElementById("impactCard").innerHTML =
      `<h3>${I.title}</h3><p class="muted small">${esc(I.period)}</p><div class="imp-grid">` +
      metric("hours", " h", "b-auto") + metric("err", "%", "b-manual") + metric("auto", "%", "b-auto") + metric("ovr", "%", "b-ai") +
      `</div><h4>${I.reasonsTitle}</h4><table class="stack"><thead><tr><th>${I.rc.reason}</th><th class="num">${I.rc.share}</th><th>${I.rc.fix}</th></tr></thead><tbody>` +
      I.reasons.map((r) => `<tr><td data-label="${I.rc.reason}">${esc(r.r)}</td><td class="num" data-label="${I.rc.share}">${r.p}%</td><td data-label="${I.rc.fix}">${esc(r.f)}</td></tr>`).join("") + "</tbody></table>";
  }

  function renderOverview() {
    const L = t();
    const c = counts();
    const openActive = c.pending + c.rejected + MANUAL.length;
    const fmtD = (x) => (lang === "sr" ? `${x.d}.${x.m}.` : `${x.d} ${MON[x.m]}`);
    const openOf = (x) => (x.active ? openActive : x.open);
    const withStmt = CLIENTS.filter((x) => x.tx);
    kpis(document.getElementById("kpiClients"), [
      [L.kClients, CLIENTS.length], [L.kStatements, withStmt.length],
      [L.kOpen, CLIENTS.reduce((n, x) => n + openOf(x), 0), "warn"], [L.kDue, fmtD(CLIENTS[0]), "ai"],
    ]);
    const k = L.cCols;
    const cell = (label, v, cls) => `<td class="${cls || ""}" data-label="${label}">${v}</td>`;
    document.getElementById("tblClients").innerHTML =
      "<thead><tr>" + ["client", "bank", "stmt", "tx", "status", "open", "due"].map((h) => `<th class="${h === "tx" || h === "open" ? "num" : ""}">${k[h]}</th>`).join("") + "<th></th></tr></thead><tbody>" +
      CLIENTS.map((x) => {
        const cls = x.status === "done" ? "approved" : x.status === "waiting" ? "rejected" : "";
        return "<tr>" + cell(k.client, `<strong>${esc(tx(x.name))}</strong>`) + cell(k.bank, esc(tx(x.bank))) + cell(k.stmt, `<span class="mono">${x.stmt}</span>`) +
          cell(k.tx, x.tx || "—", "num") + cell(k.status, `<span class="tag ${cls}">${L.st[x.status]}</span>`) + cell(k.open, x.tx ? openOf(x) : "—", "num") +
          cell(k.due, fmtD(x)) + `<td class="cact">${x.active ? `<button class="mini" data-go="1">${L.openBtnShort}</button>` : ""}</td></tr>`;
      }).join("") + "</tbody>";
    document.getElementById("tblSheet").innerHTML =
      `<thead><tr><th></th>${"ABCDEF".split("").map((x) => `<th>${x}</th>`).join("")}</tr><tr><th>1</th>${L.shCols.map((h) => `<th class="hd">${h}</th>`).join("")}</tr></thead><tbody>` +
      SHEET.map((r, i) => `<tr class="${r.hot ? "hot" : ""}"><th>${i + 2}</th><td>${r.date}</td><td>${esc(tx(r.payer))}</td><td class="num">${money(r.amount)}</td><td>${esc(r.inv)}</td><td class="tick">${r.tick ? "✓" : ""}</td><td class="note">${esc(tx(r[lang]))}</td></tr>`).join("") + "</tbody>";
    document.getElementById("beforeCard").hidden = !beforeOpen;
    const bb = document.getElementById("beforeBtn");
    bb.textContent = beforeOpen ? L.beforeHide : L.beforeShow;
    bb.setAttribute("aria-expanded", beforeOpen);
  }

  // One audit line per item: who/when/what plus before -> after. Bulk approvals log every item separately.
  function apply(id, action, bulk) {
    const before = decisions[id] || "pending";
    if (action === "undone") delete decisions[id]; else decisions[id] = action;
    auditLog.unshift({ at: new Date(), action, id, before, after: action === "undone" ? "pending" : action, bulk: !!bulk });
  }
  // Role limits (#27): a refused attempt is logged, nothing is decided.
  const labelOf = (id) => { const a = AI.find((x) => x.id === id); return a ? a.payer : ""; };
  function refuse(id, action, why) { auditLog.unshift({ at: new Date(), sys: "refused", role: Roles.get(), action, why, label: id ? labelOf(id) : "" }); }
  const refreshAll = () => { renderAi(); renderResult(); renderOverview(); };
  // All clear (#25): the moment the last pending suggestion is decided, one line goes to the audit log.
  function afterDecide(wasPending) {
    const c = counts();
    if (c.pending === 0 && wasPending > 0) { clearAt = new Date(); auditLog.unshift({ at: clearAt, sys: "clear", n: AI.length, approved: c.approved, rejected: c.rejected }); }
    else if (c.pending > 0) clearAt = null;
  }
  function decide(id, action) {
    const a = AI.find((x) => x.id === id), role = Roles.get();
    const chk = action === "approved" ? Roles.check(role, "approve", a.amount) : Roles.check(role, "decide");
    if (!chk.ok) { refuse(id, action === "approved" ? "approve" : action === "rejected" ? "reject" : "undo", chk.why); refreshAll(); return; }
    const was = counts().pending;
    apply(id, action, false); afterDecide(was); refreshAll();
  }
  function bulkApprove(ids) {
    if (!Roles.check(Roles.get(), "approve", 0).ok) { refuse(null, "bulk", "role"); refreshAll(); return; }
    const was = counts().pending;
    ids.forEach((id) => { if (!decisions[id]) apply(id, "approved", true); });
    afterDecide(was); refreshAll();
  }
  function loadSample() {
    const n = ++sampleN;
    AI.push({ id: "s" + n, conf: 88, payer: "Papir Plus d.o.o.", amount: 18600, target: `2026-09${n}1 (18.600,00)`,
      sr: { kind: "Primer: poziv na broj", reason: "Izmišljena stavka za probu: poziv na broj se razlikuje u jednoj cifri, a iznos se slaže sa jednom otvorenom fakturom." },
      en: { kind: "Sample: reference", reason: "Invented item to try the queue: the reference differs by one digit and the amount matches exactly one open invoice." } });
    clearAt = null; render();
  }
  // Flagged items are never bulk-approvable, even at high confidence.
  const candidates = () => AI.filter((a) => !decisions[a.id] && !a.flag && Queue.band(a.conf) === "high");
  const highPending = () => { const role = Roles.get(); return Roles.check(role, "approve", 0).ok ? candidates().filter((a) => Roles.check(role, "approve", a.amount).ok) : candidates(); };
  const heldBack = () => AI.filter((a) => !decisions[a.id] && a.flag && Queue.band(a.conf) === "high").length;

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

    Roles.bar(document.getElementById("roleBar"), lang, renderAi);
    renderAi();
    table(document.getElementById("tblManual"), ["payer", "amount", "ref", "reason", "owner"],
      MANUAL.map((m) => ({ payer: esc(tx(m.payer)), amount: money(m.amount), ref: esc(tx(m.ref)), reason: esc(tx(m[lang].reason)), owner: `<span class="tag">${esc(tx(m[lang].owner))}</span>` })), "amount");
    renderResult();
    renderPanels();
    renderOverview();
  }

  function exportCsv() {
    const rows = [["source", "payer", "amount_rsd", "matched_to", "status", "decided_at", "decided_by"]];
    AUTO.forEach((r) => rows.push(["rule", r.payer, r.amount.toFixed(2), r.invoice, "auto", "", ""]));
    AI.forEach((a) => rows.push(["ai", a.payer, a.amount.toFixed(2), a.target, decisions[a.id] || "pending", "", ""]));
    MANUAL.forEach((m) => rows.push(["manual", m.payer, m.amount.toFixed(2), "", "open", "", ""]));
    const stamp = (d) => d.toISOString().replace("T", " ").slice(0, 19);
    auditLog.slice().reverse().forEach((e) => {
      if (e.sys) { rows.push(["audit_log", "", "", "", Queue.sysText(e, "en"), e.at.toISOString().replace("T", " ").slice(0, 19), T.en.auditUser]); return; }
      const a = AI.find((x) => x.id === e.id);
      rows.push(["audit_log", a.payer, a.amount.toFixed(2), a.target, `${e.action} (${Queue.change(e.before, e.after, "en").replace("→", "->")}${e.bulk ? ", bulk" : ""})`, stamp(e.at), T.en.auditUser]);
    });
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
    else if (b.dataset.approve) decide(b.dataset.approve, "approved");
    else if (b.dataset.reject) decide(b.dataset.reject, "rejected");
    else if (b.dataset.undo) decide(b.dataset.undo, "undone");
    else if (b.dataset.post) { const i = b.dataset.post; if (openPost.has(i)) openPost.delete(i); else openPost.add(i); renderAi(); }
    else if (b.id === "beforeBtn") { beforeOpen = !beforeOpen; renderOverview(); }
    else if (b.id === "exportBtn") exportCsv();
  });

  window.addEventListener("hashchange", () => { const h = fromHash(); if (h !== null) { screen = h; render(); window.scrollTo(0, 0); } });
  render();
})();
