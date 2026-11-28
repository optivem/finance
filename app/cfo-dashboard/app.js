(function () {
  let lang = window.Shell && window.Shell.lang() === "sr" ? "sr" : "en";
  let screen = 0;
  const fromHash = () => { const m = /^#step-([1-4])$/.exec(location.hash); return m ? +m[1] - 1 : null; };
  if (fromHash() !== null) screen = fromHash();
  let cur = "c1";            // client shown in steps 2 and 3
  let editing = null;        // comment id being edited
  let focusSel = null;
  const decisions = {};      // id -> { status: accepted | edited | rejected, text }
  const auditLog = [];       // newest first: { at, id, action, before, after }

  // Serbian strings are written in Latin script and shown in Cyrillic.
  const cyrDeep = (v) => typeof v === "string" ? toCyrillic(v)
    : Array.isArray(v) ? v.map(cyrDeep)
    : typeof v === "function" ? (...a) => toCyrillic(v(...a))
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cyrDeep(x)]))
    : v;
  const DICT = { en: T.en, sr: cyrDeep(T.sr) };
  const t = () => DICT[lang];
  const tx = (s) => (lang === "sr" ? toCyrillic(s) : s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const loc = () => (lang === "sr" ? "sr-Cyrl-RS" : "en-GB");
  const nf = (n, d) => new Intl.NumberFormat(loc(), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(n);
  const sgn = (n, d) => new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: "exceptZero" }).format(n);
  const mil = () => (lang === "sr" ? "мил." : "M");
  const M = (n, signed) => `${signed ? sgn(n / 1e6, 1) : nf(n / 1e6, 1)} ${mil()}`;
  const unit = { pp: () => (lang === "sr" ? "п.п." : "pp"), d: () => (lang === "sr" ? "дана" : "days") };
  const client = (id) => CLIENTS.find((c) => c.id === id);
  const BASE = ["rev", "cogs", "staff", "other"];
  const LINES = ["rev", "cogs", "gp", "staff", "other", "ebitda"];
  const COST = { cogs: 1, staff: 1, other: 1 };

  const lineVal = (o, l) => (l === "gp" ? o.rev - o.cogs : l === "ebitda" ? o.rev - o.cogs - o.staff - o.other : o[l]);

  // Variances above both thresholds, per client.
  function flags(c) {
    return BASE.map((l) => {
      const bud = c.bud[l], act = c.act[l], diff = act - bud, pct = (diff / bud) * 100;
      return { id: `${c.id}:${l}`, c, line: l, bud, act, diff, pct };
    }).filter((f) => Math.abs(f.pct) > THR.pct && Math.abs(f.diff) > THR.rsd);
  }
  const allFlags = () => CLIENTS.flatMap(flags);
  const st = (id) => (decisions[id] ? decisions[id].status : "pending");
  const counts = () => {
    const fl = allFlags(), n = (s) => fl.filter((f) => st(f.id) === s).length;
    return { total: fl.length, accepted: n("accepted"), edited: n("edited"), rejected: n("rejected"), pending: n("pending") };
  };

  // Headline KPIs with a traffic light against budget.
  function kpis(c) {
    const gm = (o) => ((o.rev - o.cogs) / o.rev) * 100;
    const rel = (a, b) => (a - b) / Math.abs(b);
    const lightRel = (a, b) => { const r = rel(a, b); return r >= -0.03 ? "g" : r >= -0.1 ? "a" : "r"; };
    const lightDays = (worse) => (worse <= 2 ? "g" : worse <= 5 ? "a" : "r");
    const eb = (o) => lineVal(o, "ebitda");
    const gmA = gm(c.act), gmB = gm(c.bud);
    return [
      { key: "rev", kind: "pct", act: c.act.rev, bud: c.bud.rev, oct: c.oct.rev, light: lightRel(c.act.rev, c.bud.rev) },
      { key: "gm", kind: "pp", act: gmA, bud: gmB, oct: c.oct.gm, light: gmA - gmB >= -1 ? "g" : gmA - gmB >= -3 ? "a" : "r" },
      { key: "ebitda", kind: "pct", act: eb(c.act), bud: eb(c.bud), oct: c.oct.ebitda, light: lightRel(eb(c.act), eb(c.bud)) },
      { key: "cash", kind: "pct", act: c.cash[0], bud: c.cash[1], oct: c.oct.cash, light: lightRel(c.cash[0], c.cash[1]) },
      { key: "dso", kind: "d", act: c.dso[0], bud: c.dso[1], oct: c.oct.dso, light: lightDays(c.dso[0] - c.dso[1]) },
      { key: "dpo", kind: "d", act: c.dpo[0], bud: c.dpo[1], oct: c.oct.dpo, light: lightDays(c.dpo[1] - c.dpo[0]) },
    ];
  }
  const shown = (k, v) => (k.key === "gm" ? `${nf(v, 1)}%` : k.kind === "d" ? `${nf(v)} ${unit.d()}` : M(v));
  const delta = (k, b) => (k.kind === "pct" ? `${sgn(((k.act - b) / Math.abs(b)) * 100, 1)}%` : k.kind === "pp" ? `${sgn(k.act - b, 1)} ${unit.pp()}` : `${sgn(k.act - b, 0)} ${unit.d()}`);
  const GLYPH = { g: "✓", a: "◆", r: "▼" };

  function kpiItem(k) {
    const L = t();
    return `<li class="kr"><div class="kr-top"><span class="kr-l">${L.kpi[k.key]}</span><b>${shown(k, k.act)}</b></div>` +
      `<div class="kr-sub"><span>${delta(k, k.bud)} ${L.vsBud} · ${delta(k, k.oct)} ${L.vsOct}</span><span class="lt lt-${k.light}"><i aria-hidden="true">${GLYPH[k.light]}</i>${L.light[k.light]}</span></div></li>`;
  }

  // Hours to prepare the pack: fixed review time + 15 min per comment + 30 min more per rejected comment.
  function hours(c) {
    const fl = flags(c), rej = fl.filter((f) => st(f.id) === "rejected").length;
    const before = c.hrs[0], after = c.hrs[1] + 0.25 * fl.length + 0.5 * rej;
    return { before, after, saved: before - after };
  }
  const totalHours = () => CLIENTS.reduce((s, c) => { const h = hours(c); return { before: s.before + h.before, after: s.after + h.after, saved: s.saved + h.saved }; }, { before: 0, after: 0, saved: 0 });
  const hh = (n) => `${nf(n, 1)} ${lang === "sr" ? "х" : "h"}`;

  function packState(c) {
    const L = t(), fl = flags(c);
    if (!fl.length) return { cls: "", txt: L.noneToExplain };
    const p = fl.filter((f) => st(f.id) === "pending").length;
    return p ? { cls: "", txt: L.toReview(p) } : { cls: "approved", txt: L.packReady };
  }

  // ---- Step 1: overview ----
  function renderOverview() {
    const L = t(), c = counts(), th = totalHours();
    document.getElementById("kpiOverview").innerHTML = [
      [L.kClients, CLIENTS.length], [L.kFlagged, c.total, "ai"], [L.kReview, c.pending, "warn"], [L.kSaved, nf(th.saved, 1), "good"],
    ].map(([l, v, cls]) => `<div class="kpi ${cls || ""}"><span>${v}</span><small>${l}</small></div>`).join("");
    document.getElementById("clientCards").innerHTML = CLIENTS.map((cl) => {
      const k = kpis(cl), red = k.filter((x) => x.light === "r").length, ps = packState(cl);
      return `<article class="cl-card"><div class="cl-head"><div><h4>${esc(tx(cl.name))}</h4><small>${esc(tx(cl[lang]))}</small></div>` +
        `<button class="mini" data-open="${cl.id}" aria-label="${esc(L.open + ": " + tx(cl.name))}">${L.open}</button></div>` +
        `<p class="cl-state"><span class="tag ${ps.cls}">${ps.txt}</span>${red ? `<span class="tag rejected">${L.offTrack(red)}</span>` : ""}</p>` +
        `<ul class="krs">${k.map(kpiItem).join("")}</ul></article>`;
    }).join("");
  }

  // ---- Charts ----
  function revChart(c) {
    const L = t(), W = 300, top = 20, base = 122, step = (W - 12) / 12, bw = 14;
    const maxV = Math.max(...c.rev12, c.bud.rev) * 1.06;
    const y = (v) => base - (v / maxV) * (base - top);
    const x = (i) => 6 + i * step + (step - bw) / 2;
    const peak = c.rev12.indexOf(Math.max(...c.rev12));
    let s = `<line class="ax" x1="4" x2="${W - 4}" y1="${base}" y2="${base}"/>`;
    c.rev12.forEach((v, i) => {
      s += `<rect class="tc-bar${i === 11 ? " now" : ""}" x="${x(i).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw}" height="${(base - y(v)).toFixed(1)}" rx="2"/>`;
      if (i === 11 || i === peak) s += `<text class="tv" x="${(x(i) + bw / 2).toFixed(1)}" y="${(y(v) - 4).toFixed(1)}" text-anchor="${i === 11 ? "end" : "middle"}">${nf(v / 1e6, 1)}</text>`;
      if (i % 2 === 1) s += `<text class="tm" x="${(x(i) + bw / 2).toFixed(1)}" y="${base + 14}" text-anchor="middle">${esc(tx(MONTHS[lang][i]))}</text>`;
    });
    s += `<line class="bud" x1="${(x(11) - 5).toFixed(1)}" x2="${(x(11) + bw + 3).toFixed(1)}" y1="${y(c.bud.rev).toFixed(1)}" y2="${y(c.bud.rev).toFixed(1)}"/>`;
    return `<figure><figcaption>${L.trendRev}</figcaption><svg viewBox="0 0 ${W} 140" role="img" aria-label="${esc(L.trendAlt(tx(c.name), nf(c.rev12[0] / 1e6, 1), nf(c.rev12[11] / 1e6, 1)))}">${s}</svg></figure>`;
  }
  function gmChart(c) {
    const L = t(), W = 300, top = 22, base = 62, step = (W - 12) / 12;
    const lo = Math.min(...c.gm12) - 1, hi = Math.max(...c.gm12) + 1;
    const px = (i) => 6 + i * step + step / 2, py = (v) => base - ((v - lo) / (hi - lo)) * (base - top);
    const pts = c.gm12.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
    let s = `<line class="ax" x1="4" x2="${W - 4}" y1="${base + 8}" y2="${base + 8}"/><polyline class="tc-line" points="${pts}"/>`;
    c.gm12.forEach((v, i) => {
      if (i === 11 || i === 0) s += `<circle class="tc-dot" cx="${px(i).toFixed(1)}" cy="${py(v).toFixed(1)}" r="3"/><text class="tv" x="${px(i).toFixed(1)}" y="${(py(v) - 7).toFixed(1)}" text-anchor="${i === 11 ? "end" : "start"}">${nf(v, 1)}%</text>`;
      if (i % 2 === 1) s += `<text class="tm" x="${px(i).toFixed(1)}" y="${base + 22}" text-anchor="middle">${esc(tx(MONTHS[lang][i]))}</text>`;
    });
    return `<figure><figcaption>${L.trendGm}</figcaption><svg viewBox="0 0 ${W} 90" role="img" aria-label="${esc(L.gmAlt(tx(c.name), nf(c.gm12[0], 1), nf(c.gm12[11], 1)))}">${s}</svg></figure>`;
  }

  // ---- Step 2: client view ----
  function renderClient() {
    const L = t(), c = client(cur), fl = flags(c);
    document.getElementById("tiles").innerHTML = `<ul class="krs wide">${kpis(c).map(kpiItem).join("")}</ul>`;
    document.getElementById("charts").innerHTML = `<div class="charts">${revChart(c)}${gmChart(c)}</div><p class="muted small legend"><span><i class="sw-bar"></i>${L.trendRev}</span><span><i class="sw-line"></i>${L.trendGm}</span><span><i class="sw-bud"></i>${L.trendLegend}</span></p>`;
    const k = L.cols, cell = (label, v, cls) => `<td class="${cls || ""}" data-label="${label}">${v}</td>`;
    document.getElementById("tblBud").innerHTML =
      "<thead><tr>" + ["line", "budget", "actual", "diff", "pct", "flag"].map((h) => `<th class="${h === "line" || h === "flag" ? "" : "num"}">${k[h]}</th>`).join("") + "</tr></thead><tbody>" +
      LINES.map((l) => {
        const b = lineVal(c.bud, l), a = lineVal(c.act, l), d = a - b, p = (d / Math.abs(b)) * 100;
        const good = COST[l] ? d <= 0 : d >= 0;
        const f = fl.find((x) => x.line === l);
        const tag = BASE.includes(l) ? (f ? `<span class="tag aic">${L.flagYes}</span>` : `<span class="tag">${L.flagNo}</span>`) : `<span class="tag calc">${L.flagCalc}</span>`;
        const cls = d === 0 ? "" : good ? "fav" : "unfav";
        return `<tr class="${f ? "hot" : ""}${BASE.includes(l) ? "" : " sum"}">` + cell(k.line, `<strong>${L.lines[l]}</strong>`) + cell(k.budget, nf(b), "num") + cell(k.actual, nf(a), "num") +
          cell(k.diff, sgn(d, 0), `num ${cls}`) + cell(k.pct, `${sgn(p, 1)}%${d === 0 ? "" : ` <small>${good ? L.fav : L.unfav}</small>`}`, `num ${cls}`) + cell(k.flag, tag) + "</tr>";
      }).join("") + "</tbody>";
    syncPickers();
    insight.render();
  }

  function syncPickers() {
    document.querySelectorAll("select[data-pick]").forEach((s) => {
      s.innerHTML = CLIENTS.map((c) => `<option value="${c.id}"${c.id === cur ? " selected" : ""}>${esc(tx(c.name))}</option>`).join("");
    });
  }

  // ---- Step 3: variance comments ----
  const commentOf = (f) => COMMENTS[f.id][lang];
  const textOf = (f) => (decisions[f.id] && decisions[f.id].text != null ? decisions[f.id].text : commentOf(f).text);
  function renderAi() {
    const L = t(), c = client(cur), fl = flags(c);
    const list = document.getElementById("aiList");
    if (!fl.length) { list.innerHTML = `<div class="card clear-note"><p><span aria-hidden="true">✓</span> ${L.s2None}</p></div>`; return; }
    list.innerHTML = fl.map((f) => {
      const s = st(f.id), cm = COMMENTS[f.id], low = cm.conf < LOW_CONF;
      const level = cm.conf >= 90 ? "high" : low ? "low" : "mid";
      const isEd = editing === f.id;
      const body = isEd
        ? `<label class="ed-l" for="ed-${f.id}">${L.editLabel}</label><textarea id="ed-${f.id}" rows="4" data-ta="${f.id}">${esc(f.id in decisions && decisions[f.id].text != null ? decisions[f.id].text : tx(cm[lang].text))}</textarea>` +
          `<div class="ai-btns"><button class="ok" data-save="${f.id}">${L.save}</button><button class="no" data-cancel="${f.id}">${L.cancel}</button></div>`
        : `<p class="ai-text">${esc(decisions[f.id] && decisions[f.id].text != null ? decisions[f.id].text : tx(cm[lang].text))}</p>`;
      const btns = isEd ? "" : s === "pending"
        ? `<button class="ok" data-accept="${f.id}">${L.accept}</button><button class="alt" data-edit="${f.id}">${L.edit}</button><button class="no" data-reject="${f.id}">${L.reject}</button>`
        : `<span class="tag ${s === "rejected" ? "rejected" : "approved"}">${L.status[s]}</span><button class="alt" data-edit="${f.id}">${L.edit}</button><button class="link" data-undo="${f.id}">${L.undo}</button>`;
      return `<article class="ai ${s} ${low ? "flag" : ""}"><div class="ai-row">
        <div class="ai-main">
          <div class="ai-kind">${L.lines[f.line]}</div>
          <div class="ai-line"><strong>${M(f.diff, true)} RSD</strong> (${sgn(f.pct, 1)}%) ${L.againstBud}</div>
          ${body}
          <p class="ai-reason small"><b>${L.reason}:</b> ${esc(tx(cm[lang].reason))}</p>
          ${low ? `<p class="why small"><span aria-hidden="true">▼</span> ${L.lowFlag}</p>` : ""}
          ${s === "rejected" ? `<p class="muted small">${L.left}</p>` : ""}
        </div>
        <div class="ai-side">
          ${Queue.chip(cm.conf, lang)}
          <div class="conf ${level}"><span style="width:${cm.conf}%"></span></div>
          <small>${L.conf} ${cm.conf}%</small>
          <div class="ai-btns">${btns}</div>
        </div></div></article>`;
    }).join("");
  }

  // ---- Step 4: management pack ----
  function renderResult() {
    const L = t(), c = counts(), th = totalHours();
    const decided = c.total - c.pending;
    const pct = th.before ? Math.round((th.saved / th.before) * 100) : 0;
    document.getElementById("kpiResult").innerHTML = [
      [L.kDecided, `${decided} / ${c.total}`, "ai"], [L.kNotes, c.accepted + c.edited, "good"], [L.kLeft, c.rejected, "warn"],
      [L.kHours, nf(th.saved, 1), "good"], [L.kPct, `${pct}%`, "good"],
    ].map(([l, v, cls]) => `<div class="kpi ${cls || ""}"><span>${v}</span><small>${l}</small></div>`).join("");

    document.getElementById("pack").innerHTML = CLIENTS.map((cl) => {
      const fl = flags(cl), notes = fl.filter((f) => ["accepted", "edited"].includes(st(f.id)));
      const inner = !fl.length ? `<p class="muted small">${L.packNone}</p>`
        : !notes.length ? `<p class="muted small">${L.packEmpty}</p>`
        : `<ul class="notes">${notes.map((f) => `<li><div class="note-h"><b>${L.lines[f.line]}</b> <span>${M(f.diff, true)} RSD</span> <span class="tag ${st(f.id) === "edited" ? "" : "approved"}">${L.packTag[st(f.id)]}</span></div><p>${esc(textOf(f) === commentOf(f).text ? tx(textOf(f)) : textOf(f))}</p></li>`).join("")}</ul>`;
      return `<section class="pack-c"><h4>${esc(tx(cl.name))}</h4>${inner}</section>`;
    }).join("");

    document.getElementById("timeBars").innerHTML =
      `<div class="bar"><label>${L.timeBefore}</label><div><span class="b-manual" style="width:100%"></span></div><b>${hh(th.before)}</b></div>` +
      `<div class="bar"><label>${L.timeAfter}</label><div><span class="b-auto" style="width:${(th.after / th.before) * 100}%"></span></div><b>${hh(th.after)}</b></div>`;
    const k = L.tc;
    document.getElementById("tblTime").innerHTML =
      "<thead><tr>" + ["client", "before", "after", "saved", "state"].map((h) => `<th class="${["before", "after", "saved"].includes(h) ? "num" : ""}">${k[h]}</th>`).join("") + "</tr></thead><tbody>" +
      CLIENTS.map((cl) => {
        const h = hours(cl), ps = packState(cl);
        return `<tr><td data-label="${k.client}"><strong>${esc(tx(cl.name))}</strong></td><td class="num" data-label="${k.before}">${hh(h.before)}</td><td class="num" data-label="${k.after}">${hh(h.after)}</td>` +
          `<td class="num" data-label="${k.saved}">${hh(h.saved)}</td><td data-label="${k.state}"><span class="tag ${ps.cls}">${ps.txt}</span></td></tr>`;
      }).join("") + "</tbody>";
    document.getElementById("flow").innerHTML = L.flow.map((s) => `<li>${esc(s)}</li>`).join("");
    document.getElementById("rai").innerHTML = L.rai.map((s) => `<li>${esc(s)}</li>`).join("");

    const fmtT = (d) => d.toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    document.getElementById("auditLog").innerHTML = auditLog.length
      ? auditLog.map((e) => {
          const f = findFlag(e.id);
          return `<li><span class="mono">${fmtT(e.at)}</span> <span class="tag ${e.action === "rejected" ? "rejected" : e.action === "undone" ? "" : "approved"}">${L.auditAct[e.action]}</span> <strong>${esc(tx(f.c.name))}</strong> · ${L.lines[f.line]}, ${M(f.diff, true)} RSD <small class="muted">${esc(L.auditUser)}</small> <span class="aud-chg">${L.status[e.before]} → ${L.status[e.after]}</span></li>`;
        }).join("")
      : `<li class="muted">${L.auditEmpty}</li>`;
  }
  const findFlag = (id) => allFlags().find((f) => f.id === id);

  // ---- Decisions ----
  function record(id, action, after, text) {
    const before = st(id);
    if (after === "pending") delete decisions[id]; else decisions[id] = { status: after, text: text != null ? text : (decisions[id] ? decisions[id].text : null) };
    auditLog.unshift({ at: new Date(), id, action, before, after });
  }
  function decide(id, action) {
    if (action === "accepted") record(id, "accepted", "accepted");
    else if (action === "rejected") record(id, "rejected", "rejected");
    else if (action === "undone") { record(id, "undone", "pending"); }
    focusSel = `[data-undo="${id}"]`;
    if (action === "undone") focusSel = `[data-accept="${id}"]`;
    refresh();
  }
  function saveEdit(id) {
    const ta = document.querySelector(`[data-ta="${id}"]`);
    const v = ta ? ta.value.trim() : "";
    if (!v) { ta && ta.focus(); return; }
    editing = null;
    record(id, "edited", "edited", v);
    focusSel = `[data-edit="${id}"]`;
    refresh();
  }
  const refresh = () => { renderOverview(); renderAi(); renderResult(); applyFocus(); };
  function applyFocus() { if (focusSel) { const el = document.querySelector(focusSel); if (el) el.focus(); focusSel = null; } }

  // ---- Insight lines (shared/insight.js): hand-written sentences, confirmed or edited by a person ----
  const insight = (function () {
    const host = document.createElement("div");
    host.id = "insight";
    document.getElementById("tiles").after(host);
    return Insight.mount(host, (lg) => {
      lang = lg;
      const L = t(), c = client(cur), k = kpis(c), rev = k[0], cash = k[3];
      const name = tx(c.name);
      const f = (s) => tx(s);
      return [
        { id: `${c.id}-rev`, label: `${name} · ${L.kpi.rev}`, text: f(L.ins.rev(name, M(rev.act), delta(rev, rev.bud), delta(rev, rev.oct))),
          basis: [[L.cols.budget, M(rev.bud)], [L.cols.actual, M(rev.act)], [L.vsOct, M(rev.oct)]] },
        { id: `${c.id}-cash`, label: `${name} · ${L.kpi.cash}`, text: f(L.ins.cash(M(cash.act), delta(cash, cash.bud), nf(c.dso[0]), nf(c.dso[1]))),
          basis: [[L.cols.budget, M(cash.bud)], [L.cols.actual, M(cash.act)], [L.kpi.dso, nf(c.dso[0])]] },
      ];
    });
  })();

  function render() {
    const L = t();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.appName} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    document.getElementById("steps").innerHTML = L.steps
      .map((s, i) => `<button class="${i === screen ? "on" : i < screen ? "done" : ""}" data-go="${i}"${i === screen ? ' aria-current="step"' : ""}><i>${i + 1}</i>${s}</button>`).join("");
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", +el.dataset.screen === screen));
    const on = document.querySelector("#steps button.on");
    if (on) { const s = document.getElementById("steps"); s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }
    renderOverview(); renderClient(); renderAi(); renderResult(); applyFocus();
  }

  function exportCsv() {
    const H = ["section", "client", "line", "variance_rsd", "variance_pct", "confidence", "status", "text", "decided_at", "decided_by"];
    const rows = [H];
    const stamp = (d) => d.toISOString().replace("T", " ").slice(0, 19);
    allFlags().forEach((f) => {
      const d = decisions[f.id];
      rows.push(["note", f.c.name, T.en.lines[f.line], f.diff, f.pct.toFixed(1), COMMENTS[f.id].conf, st(f.id), d && d.text != null ? d.text : COMMENTS[f.id].en.text, "", ""]);
    });
    auditLog.slice().reverse().forEach((e) => {
      const f = findFlag(e.id);
      rows.push(["log", f.c.name, T.en.lines[f.line], f.diff, f.pct.toFixed(1), COMMENTS[f.id].conf, `${e.action} (${e.before} -> ${e.after})`, "", stamp(e.at), T.en.auditUser]);
    });
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "cfo-pack-nov-2026.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.go !== undefined) { screen = +d.go; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (d.open) { cur = d.open; screen = 1; render(); window.scrollTo({ top: 0 }); }
    else if (d.accept) decide(d.accept, "accepted");
    else if (d.reject) decide(d.reject, "rejected");
    else if (d.undo) decide(d.undo, "undone");
    else if (d.edit) { editing = d.edit; renderAi(); const ta = document.querySelector(`[data-ta="${d.edit}"]`); if (ta) ta.focus(); }
    else if (d.save) saveEdit(d.save);
    else if (d.cancel) { editing = null; focusSel = `[data-edit="${d.cancel}"]`; renderAi(); applyFocus(); }
    else if (b.id === "exportBtn") exportCsv();
  });
  document.addEventListener("change", (e) => { if (e.target.matches("select[data-pick]")) { cur = e.target.value; editing = null; render(); } });
  document.addEventListener("shell-lang", (e) => { lang = e.detail === "sr" ? "sr" : "en"; render(); });
  window.addEventListener("hashchange", () => { const h = fromHash(); if (h !== null) { screen = h; render(); window.scrollTo(0, 0); } });
  render();
})();
