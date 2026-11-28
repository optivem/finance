(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  let selClient = "c1";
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
  const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const client = (id) => CLIENTS.find((c) => c.id === id);
  const $ = (id) => document.getElementById(id);
  const lvl = (c) => (c >= 90 ? "high" : c >= AI_SETUP.threshold ? "mid" : "low");

  const diffsOf = (cid) => DIFFS.filter((d) => d.client === cid);
  const count = (cid, types) => diffsOf(cid).filter((d) => types.includes(d.type)).length;
  const sefN = (c) => c.matched + count(c.id, ["ml", "mm", "wp", "dup"]);
  const ledN = (c) => c.matched + count(c.id, ["ms", "mm", "wp", "rc"]) + 2 * count(c.id, ["dup"]);
  const totalN = (c) => c.matched + diffsOf(c.id).length;
  const openOf = (cid) => diffsOf(cid).filter((d) => decisions[d.id] !== "approved");
  const ready = (c) => Math.floor(((totalN(c) - openOf(c.id).length) / totalN(c)) * 100);
  const manualMin = (c) => totalN(c) * 2.5;
  const autoMin = (c) => Math.round(totalN(c) * 0.1 + diffsOf(c.id).length * 3 + 6);

  // Draft return: ledger as booked, plus the delta of every approved suggestion.
  function calc(cid, applied) {
    const c = client(cid);
    const b = {};
    Object.keys(RATE).forEach((k) => { b[k] = [c.base[k], Math.round(c.base[k] * RATE[k])]; });
    b.b3a = [0, 0]; b.b8e = [0, 0];
    if (applied) {
      diffsOf(cid).filter((d) => decisions[d.id] === "approved").forEach((d) => {
        Object.entries(d.delta).forEach(([k, [x, y]]) => { b[k][0] += x; b[k][1] += y; });
      });
    }
    const sum = (ks, i) => ks.reduce((s, k) => s + b[k][i], 0);
    b.b36 = [sum(["b32", "b34", "b3a"], 0), sum(["b32", "b34", "b3a"], 1)];
    b.b9 = [sum(["b8a", "b8g", "b8e"], 0), sum(["b8a", "b8g", "b8e"], 1)];
    return { b, out: b.b36[1], inp: b.b9[1], net: b.b36[1] - b.b9[1] };
  }

  function table(el, cols, rows, numCols, labels) {
    const c = labels || t().cols;
    const cls = (k) => (numCols.includes(k) ? "num" : "");
    el.innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${cls(k)}">${c[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${cls(k)}" data-label="${c[k]}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }

  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }

  const avgReady = () => Math.floor(CLIENTS.reduce((s, c) => s + ready(c), 0) / CLIENTS.length);
  const readyTag = (p) => `<strong class="${p === 100 ? "ok-text" : ""}">${p}%</strong>`;

  function renderOverview() {
    const L = t();
    kpis($("kpiOverview"), [[L.kClients, CLIENTS.length], [L.kDiffs, DIFFS.length, "warn"], [L.kReady, `${avgReady()}%`, "good"], [L.kDeadline, L.deadlineVal]]);
    table($("tblOverview"), ["client", "period", "deadline", "ledger", "sef", "diffs", "ready"],
      CLIENTS.map((c) => ({ client: `<strong>${esc(tx(c.name))}</strong><small class="sub-line">${esc(tx(lang === "sr" ? c.sr : c.en))}</small>`,
        period: L.period, deadline: L.deadlineVal, ledger: ledN(c), sef: sefN(c), diffs: openOf(c.id).length, ready: readyTag(ready(c)) })),
      ["ledger", "sef", "diffs", "ready"]);
    if (ins) ins.render(); else ins = window.Insight.mount($("insights"), insightItems);
  }

  // Insight lines under the KPIs: pre-written sentences, figures from the same data as the tiles.
  let ins = null;
  function insightItems(lg) {
    const sr = lg === "sr", x = (s) => (sr ? toCyrillic(s) : s);
    const open = DIFFS.filter((d) => decisions[d.id] !== "approved").length;
    const miss = DIFFS.filter((d) => d.type === "ml").length;
    const hit = CLIENTS.filter((c) => diffsOf(c.id).length).length;
    const avg = avgReady();
    return [
      { id: "diffs", label: x(sr ? "Razlika" : "Differences"),
        text: x(sr ? `${DIFFS.length} razlika kod ${hit} klijenata, a ${open} je još otvoreno; među njima je ${miss} faktura iz SEF-a koje nisu knjižene.`
          : `${DIFFS.length} differences across ${hit} clients, ${open} still open; ${miss} of them are invoices in SEF that were never booked.`),
        basis: [[x(sr ? "Sve razlike" : "All differences"), DIFFS.length], [x(sr ? "Još otvoreno" : "Still open"), open],
          [x(sr ? "Nije knjiženo (SEF)" : "In SEF, not booked"), miss], [x(sr ? "Klijenti sa razlikama" : "Clients with differences"), `${hit} / ${CLIENTS.length}`]] },
      { id: "ready", label: x(sr ? "Prosečna spremnost" : "Average readiness"),
        text: x(sr ? `Prosečna spremnost je ${avg}%; većina klijenata ima uparene skoro sve fakture, a razlike su koncentrisane kod nekoliko njih.`
          : `Average readiness is ${avg}%; most clients have nearly every invoice matched, and the differences sit with a few of them.`),
        basis: CLIENTS.map((c) => [x(c.name), `${ready(c)}%`]).slice(0, 4).concat([[x(sr ? "Prosek" : "Average"), `${avg}%`]]) },
    ];
  }

  const amt = (p) => (p ? `${money(p[0])} / ${money(p[1])}` : `<span class="muted">${t().missing}</span>`);

  function renderMatching() {
    const L = t();
    $("matchBars").innerHTML = CLIENTS.map((c) => {
      const d = diffsOf(c.id).length;
      return `<div class="bar"><label>${esc(tx(c.name))}</label><div><span class="b-auto" style="width:${(c.matched / totalN(c)) * 100}%"></span></div><b>${c.matched} / ${totalN(c)}</b></div>`;
    }).join("");
    table($("tblDiffs"), ["client", "doc", "sefAmt", "ledAmt", "type"],
      DIFFS.map((d) => ({
        client: esc(tx(client(d.client).name)),
        doc: `${esc(tx(d.party))}<small class="sub-line mono">${esc(d.doc)}${d.eur ? ` · ${d.eur} EUR` : ""}</small>`,
        sefAmt: amt(d.sef), ledAmt: amt(d.led),
        type: `<span class="tag ${d.type === "rc" ? "info" : ""}">${L.types[d.type]}</span>`,
      })), ["sefAmt", "ledAmt"]);
  }

  function effect(d) {
    const L = t();
    const inp = ["b8a", "b8g", "b8e"].reduce((s, k) => s + (d.delta[k] ? d.delta[k][1] : 0), 0);
    const out = ["b32", "b34", "b3a"].reduce((s, k) => s + (d.delta[k] ? d.delta[k][1] : 0), 0);
    const parts = [];
    if (out) parts.push(`${L.effOut} ${signed(out)} RSD`);
    if (inp) parts.push(`${L.effIn} ${signed(inp)} RSD`);
    return parts.length ? parts.join(` ${L.and} `) : L.effNone;
  }

  function decide(id, action) {
    if (action === "undo") delete decisions[id]; else decisions[id] = action;
    auditLog.unshift({ at: new Date(), action, id });
    render();
  }
  const clock = (d) => d.toLocaleTimeString(loc(), { hour12: false });

  function renderAi() {
    const L = t();
    $("aiList").innerHTML = DIFFS.map((a) => {
      const d = decisions[a.id];
      const level = lvl(a.conf);
      const x = a[lang === "sr" ? "sr" : "en"];
      const cur = a.eur ? ` · ${a.eur} EUR` : "";
      return `<article class="ai ${d || ""} ${level === "low" ? "flag" : ""}">
        <div class="ai-main">
          <div class="ai-kind">${L.types[a.type]}${level === "low" ? ` <span class="tag warn">⚠ ${L.check}</span>` : ""}</div>
          <div class="ai-line"><strong>${esc(tx(client(a.client).name))}</strong> · ${esc(tx(a.party))} · <span class="mono">${esc(a.doc)}</span>${cur}</div>
          <p class="ai-sug"><b>${L.suggestion}:</b> ${esc(tx(x.suggestion))}</p>
          <p>${esc(tx(x.reason))}</p>
          <p class="eff"><b>${L.effect}:</b> ${esc(effect(a))}</p>
          ${level === "low" ? `<p class="low-warn">${L.lowWarn}</p>` : ""}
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

  function renderDraft() {
    const L = t();
    $("clientTabs").innerHTML = CLIENTS.map((c) => `<button data-client="${c.id}" class="${c.id === selClient ? "on" : ""}">${esc(tx(c.name))}</button>`).join("");
    const cur = calc(selClient, true), raw = calc(selClient, false);
    const open = openOf(selClient).length;
    $("openNote").textContent = L.openNote(open, diffsOf(selClient).length);
    const row = (label, a, b, strong) => `<tr class="${strong ? "total" : ""}"><td data-label="">${label}</td><td class="num">${signed(a).replace("+", "")}</td><td class="num">${signed(b).replace("+", "")}</td></tr>`;
    $("tblPppdv").innerHTML = `<thead><tr><th></th><th class="num">${L.asBooked}</th><th class="num">${L.draft}</th></tr></thead><tbody>` +
      row(L.rowOut, raw.out, cur.out) + row(L.rowIn, raw.inp, cur.inp) + row(L.rowNet, raw.net, cur.net, true) + "</tbody>";
    const keys = [["3.2", "b32"], ["3.4", "b34"], ["3.6", "b36"], ["3a", "b3a"], ["8a", "b8a"], ["8g", "b8g"], ["8e", "b8e"], ["9", "b9"]];
    table($("tblPopdv"), ["box", "descr", "base", "vat"],
      keys.map(([n, k]) => ({ box: `<strong class="mono">${n}</strong>`, descr: L[k], base: money(cur.b[k][0]), vat: money(cur.b[k][1]) })),
      ["base", "vat"], { box: L.box, descr: L.descr, base: L.base, vat: L.vat });
  }

  function counts() {
    const v = Object.values(decisions);
    const approved = v.filter((d) => d === "approved").length;
    const rejected = v.filter((d) => d === "rejected").length;
    return { approved, rejected, pending: DIFFS.length - approved - rejected };
  }

  function renderResult() {
    const L = t();
    const c = counts();
    const mTot = CLIENTS.reduce((s, x) => s + manualMin(x), 0);
    const aTot = CLIENTS.reduce((s, x) => s + autoMin(x), 0);
    const savedPct = Math.round((1 - aTot / mTot) * 100);
    kpis($("kpiResult"), [
      [L.kDiffsAll, DIFFS.length],
      [L.kApproved, `${c.approved} / ${DIFFS.length}`, "ai"],
      [L.kOpen, c.rejected + c.pending, "warn"],
      [L.kCheck, DIFFS.filter((d) => d.conf < AI_SETUP.threshold).length, "warn"],
      [L.kSaved, `${savedPct}%`, "good"],
    ]);
    const fmt = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
    const fl = (n) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 1 }).format(n);
    $("timeBars").innerHTML = CLIENTS.map((x) =>
      `<div class="bar"><label>${esc(tx(x.name))}</label><div><span class="b-auto" style="width:${(autoMin(x) / manualMin(x)) * 100}%"></span></div><b>${fmt(manualMin(x))} → ${fmt(autoMin(x))}</b></div>`).join("") +
      `<p class="per-month">${L.perMonth(fl((mTot - aTot) / 60), fl((mTot - aTot) / 60 / CLIENTS.length))}</p>`;

    $("ready").innerHTML = CLIENTS.map((cl) => {
      const open = openOf(cl.id).length;
      const pct = ready(cl);
      return `<div class="bar"><label>${esc(tx(cl.name))}</label><div><span class="${open ? "b-ai" : "b-auto"}" style="width:${pct}%"></span></div><b>${pct}%${open ? ` · ${open}` : " ✓"}</b></div>`;
    }).join("");

    $("caught").innerHTML = DIFFS.filter((d) => d.conf < AI_SETUP.threshold || d.type === "rc" || d.type === "ms")
      .map((d) => `<li><strong>${L.types[d.type]}</strong> · ${esc(tx(client(d.client).name))}, ${esc(tx(d.party))}${d.conf < AI_SETUP.threshold ? ` <span class="tag warn">⚠ ${L.check}</span>` : ""}</li>`).join("");

    $("audit").innerHTML = auditLog.length
      ? auditLog.map((e) => {
        const a = DIFFS.find((x) => x.id === e.id);
        const label = e.action === "undo" ? L.undone : L[e.action];
        return `<li><time class="mono">${clock(e.at)}</time><span class="tag ${e.action === "undo" ? "" : e.action}">${label}</span>` +
          `<span class="aud-who">${esc(tx(USER))}</span><span class="aud-what"><strong>${esc(tx(client(a.client).name))}</strong> · <span class="mono">${esc(a.doc)}</span> · ${L.types[a.type]}</span></li>`;
      }).join("")
      : `<li class="empty muted">${L.auditEmpty}</li>`;
    $("flow").innerHTML = FLOW[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
    $("rai").innerHTML = RAI[lang === "sr" ? "sr" : "en"].map((s) => `<li>${esc(tx(s))}</li>`).join("");
  }

  function renderNeed() {
    const L = t(), N = NEED[lang === "sr" ? "sr" : "en"];
    const list = (arr) => "<ul>" + arr.map((x) => `<li>${esc(tx(x))}</li>`).join("") + "</ul>";
    $("needBody").innerHTML =
      `<h3 class="sh">${L.needNeed}</h3><p>${esc(tx(N.need))}</p>` +
      `<h3 class="sh">${L.needStories}</h3><ol class="stories">` + N.stories.map((s) =>
        `<li><b>${esc(tx(s.s))}</b><dl class="gwt"><dt>${L.gGiven}</dt><dd>${esc(tx(s.g))}</dd><dt>${L.gWhen}</dt><dd>${esc(tx(s.w))}</dd><dt>${L.gThen}</dt><dd>${esc(tx(s.t))}</dd></dl></li>`).join("") + "</ol>" +
      `<div class="grid2 io"><div><h3 class="sh">${L.needIn}</h3>${list(N.inputs)}</div><div><h3 class="sh">${L.needOut}</h3>${list(N.outputs)}</div></div>` +
      `<h3 class="sh">${L.needLayout}</h3><div class="tblwrap" tabindex="0"><table class="fields-tbl"><thead><tr><th>${L.fldName}</th><th>${L.fldType}</th><th>${L.fldEx}</th></tr></thead><tbody>` +
      NEED.fields.map(([n, ty, ex]) => `<tr><td class="mono">${n}</td><td class="mono">${esc(ty)}</td><td class="mono">${esc(ex)}</td></tr>`).join("") + "</tbody></table></div>" +
      `<p class="replaces"><b>${L.needReplaces}:</b> ${esc(tx(N.replaces))}</p>`;
  }

  function renderAiSetup() {
    const L = t(), S = AI_SETUP, k = S.test;
    const pct = (n) => new Intl.NumberFormat(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format((n / k.cases) * 100) + "%";
    const row = (label, n, cls) => `<div class="bar"><label>${label}</label><div><span class="${cls}" style="width:${(n / k.cases) * 100}%"></span></div><b>${n} · ${pct(n)}</b></div>`;
    $("aiSetBody").innerHTML =
      `<h3 class="sh">${L.promptTitle}</h3><blockquote class="prompt">${esc(tx(S.prompt[lang === "sr" ? "sr" : "en"]))}</blockquote>` +
      `<div class="testcard"><span class="tag info">${L.testTitle}</span><p class="muted small">${L.testNote}</p>` +
      `<div class="kpis"><div class="kpi"><span>${k.cases}</span><small>${L.tCases}</small></div><div class="kpi good"><span>${pct(k.correct)}</span><small>${L.tAcc}</small></div></div>` +
      `<div class="bars">${row(L.tCorrect, k.correct, "b-auto")}${row(L.tFP, k.fp, "b-manual")}${row(L.tFN, k.fn, "b-bad")}</div>` +
      `<p class="thr"><b>${L.tThr(S.threshold)}</b></p></div>`;
  }

  function spark(m) {
    const max = Math.max(...m.vals), w = 18, g = 6;
    const bars = m.vals.map((v, i) => `<rect x="${i * (w + g)}" y="${32 - (v / max) * 30}" width="${w}" height="${(v / max) * 30}" rx="2"${i === m.vals.length - 1 ? ' class="last"' : ""}/>`).join("");
    return `<svg viewBox="0 0 ${m.vals.length * (w + g) - g} 32" preserveAspectRatio="none" aria-hidden="true" focusable="false">${bars}</svg>`;
  }

  function renderImpact() {
    const L = t(), lg = lang === "sr" ? "sr" : "en", mo = IMPACT.months[lg];
    const fl = (n) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 1 }).format(n);
    const u = (m, v) => (m.unit === "h" ? `${fl(v)} h` : `${fl(v)}%`);
    $("impact").innerHTML = IMPACT.metrics.map((m) => {
      const first = m.vals[0], last = m.vals[m.vals.length - 1];
      return `<div class="imp"><span class="imp-l">${esc(tx(m[lg]))}</span><span class="imp-g">${spark(m)}</span>` +
        `<b class="imp-v">${u(m, first)} → ${u(m, last)}</b><small class="imp-m">${esc(tx(mo[0]))}–${esc(tx(mo[mo.length - 1]))}: ${m.vals.map((v) => fl(v)).join(" · ")}</small></div>`;
    }).join("");
    table($("tblReasons"), ["reason", "n", "fix"],
      IMPACT.reasons.map((r) => ({ reason: esc(tx(r[lg])), n: r.n, fix: esc(tx(lg === "sr" ? r.fixSr : r.fixEn)) })),
      ["n"], { reason: L.impReason, n: L.impCount, fix: L.impFix });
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
    renderOverview();
    renderMatching();
    renderAi();
    renderDraft();
    renderResult();
    renderNeed();
    renderAiSetup();
    renderImpact();
  }

  function exportCsv() {
    const en = T.en;
    const rows = [["client", "document", "party", "type", "side", "confidence", "suggestion", "status"]];
    DIFFS.forEach((d) => rows.push([client(d.client).name, d.doc, d.party, en.types[d.type], d.side === "p" ? "purchase" : "sales", d.conf + "%", d.en.suggestion, decisions[d.id] || "pending"]));
    rows.push([]);
    rows.push(["client", "readiness", "output_vat", "input_vat", "payable_or_refund", "status"]);
    CLIENTS.forEach((c) => { const r = calc(c.id, true); rows.push([c.name, ready(c) + "%", r.out.toFixed(2), r.inp.toFixed(2), r.net.toFixed(2), "DRAFT for review, never filed"]); });
    rows.push([]);
    rows.push(["client", "document", "", "", "", "action", "user", "timestamp"]);
    auditLog.slice().reverse().forEach((e) => {
      const a = DIFFS.find((x) => x.id === e.id);
      const stamp = e.at.toISOString().replace("T", " ").slice(0, 19);
      rows.push([client(a.client).name, a.doc, "", "", "", e.action === "undo" ? en.undone : en[e.action], USER, stamp]);
    });
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "vat-readiness-2026-11.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.lang) { lang = b.dataset.lang; store.set("demo-lang", lang); render(); }
    else if (b.dataset.go !== undefined) { screen = +b.dataset.go; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.client) { selClient = b.dataset.client; renderDraft(); }
    else if (b.dataset.approve) { decide(b.dataset.approve, "approved"); }
    else if (b.dataset.reject) { decide(b.dataset.reject, "rejected"); }
    else if (b.dataset.undo) { decide(b.dataset.undo, "undo"); }
    else if (b.id === "exportBtn") exportCsv();
  });

  // Deep links from help.html: index.html#step-3 opens the third screen.
  function fromHash() {
    const m = /^#step-([1-5])$/.exec(location.hash);
    if (m) { screen = +m[1] - 1; render(); }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
  render();
})();
