(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  const fromHash = () => { const m = /^#step-([1-4])$/.exec(location.hash); return m ? +m[1] - 1 : null; };
  if (fromHash() !== null) screen = fromHash();
  let cur = 0; // client being reviewed
  let showAll = false; // step 2: all entries or the first few
  let hideDone = false; // step 3: hide decided flags
  let openForm = null; // { id, kind }: the flag whose decision form is open
  const decisions = {}; // flag id -> { kind: "finding" | "clear", note }
  const auditLog = []; // newest first: { at, id, action, before, after, note }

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
  const int = (n) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 0 }).format(n);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dateStr = (d, lg) => ((lg || lang) === "sr" ? `${d}.11.2026.` : `${d} Nov 2026`);
  const $ = (id) => document.getElementById(id);
  const stOf = (f) => (decisions[f.id] ? decisions[f.id].kind : "open");

  function table(el, cols, rows, numCols) {
    const c = t().cols;
    el.innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${numCols.includes(k) ? "num" : ""}">${c[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${numCols.includes(k) ? "num" : ""}" data-label="${c[k]}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }
  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }

  // Figures for one client (ci number) or for all clients (ci null).
  function stats(ci) {
    const es = ENTRIES.filter((e) => ci === null || e.client === ci);
    const fl = FLAGS.filter((f) => ci === null || f.entry.client === ci);
    const finds = fl.filter((f) => stOf(f) === "finding");
    const decided = fl.filter((f) => stOf(f) !== "open").length;
    return {
      entries: es.length, value: es.reduce((s, e) => s + e.amount, 0), flags: fl.length, flagged: es.filter((e) => e.flags.length).length,
      decided, open: fl.length - decided, findings: finds.length, cleared: decided - finds.length,
      findingsValue: [...new Set(finds.map((f) => f.entry))].reduce((s, e) => s + e.amount, 0),
    };
  }
  const manualMin = CLIENTS.length * MANUAL_SAMPLE * 8;
  const autoMin = CLIENTS.length * 5 + FLAGS.length * 3;
  const sampled = CLIENTS.reduce((s, c, i) => s + Math.min(MANUAL_SAMPLE, ENTRIES.filter((e) => e.client === i).length), 0);
  const samplePct = Math.round((sampled / ENTRIES.length) * 100);

  function flagDetail(f, e) {
    const L = t();
    if (f.rule === "wk") return f.kind === "holiday" ? L.dHoliday(dateStr(e.d)) : L.dWeekend(L.days[new Date(2026, 10, e.d).getDay()], dateStr(e.d));
    if (f.rule === "rd") return L.dRound(money(e.amount));
    if (f.rule === "pr") return L.dPair(e.dr, e.cr);
    if (f.rule === "rp") return L.dRare(tx(e.user), f.n);
    return L.dClose(dateStr(e.d));
  }
  const flagTags = (e) => (e.flags.length ? e.flags.map((f) => `<span class="tag warn">${esc(t().rule[f.rule])}</span>`).join(" ") : `<span class="tag">${t().noFlags}</span>`);
  const acctLine = (e) => `${t().dr} <span class="mono">${e.dr}</span> ${esc(tx(ACCT[e.dr][lang]))} · ${t().cr} <span class="mono">${e.cr}</span> ${esc(tx(ACCT[e.cr][lang]))}`;

  function renderSelects() {
    document.querySelectorAll("select[data-client]").forEach((s) => {
      s.innerHTML = CLIENTS.map((c, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${esc(tx(c.name))}</option>`).join("");
    });
  }

  function renderOverview() {
    const L = t();
    const all = stats(null);
    kpis($("kpiClients"), [[L.kClients, CLIENTS.length], [L.kEntries, all.entries, "good"], [L.kFlags, all.flags, "warn"], [L.kDecided, `${all.decided} / ${all.flags}`, "ai"]]);
    const k = L.cCols;
    const cell = (label, v, cls) => `<td class="${cls || ""}" data-label="${label}">${v}</td>`;
    $("tblClients").innerHTML =
      "<thead><tr>" + ["client", "entries", "flagged", "decided", "coverage", "findings"].map((h) => `<th class="${h === "client" || h === "decided" ? "" : "num"}">${k[h]}</th>`).join("") + "<th></th></tr></thead><tbody>" +
      CLIENTS.map((c, i) => {
        const s = stats(i);
        const cls = s.open === 0 ? "approved" : s.decided ? "" : "";
        return "<tr>" + cell(k.client, `<strong>${esc(tx(c.name))}</strong>`) + cell(k.entries, s.entries, "num") + cell(k.flagged, s.flags, "num") +
          cell(k.decided, `<span class="tag ${cls}">${s.decided} / ${s.flags}</span>`) + cell(k.coverage, "100%", "num") + cell(k.findings, s.findings, "num") +
          `<td class="cact"><button class="mini" data-open-client="${i}">${L.openBtnShort}</button></td></tr>`;
      }).join("") + "</tbody>";
  }

  function renderRules() {
    const L = t(), s = stats(cur);
    kpis($("kpiRules"), [[L.kEntriesC, s.entries], [L.kValue, int(s.value), "good"], [L.kFlaggedE, s.flagged, "warn"], [L.kFlagsC, s.flags, "warn"]]);
    const mine = FLAGS.filter((f) => f.entry.client === cur);
    $("rulesList").innerHTML = RULES.map((r) =>
      `<li><div class="rl-head"><strong>${esc(L.rule[r])}</strong><span class="tag warn">${esc(L.ruleCount(mine.filter((f) => f.rule === r).length))}</span></div><p class="muted small">${esc(L.ruleDesc[r])}</p></li>`).join("");
    const es = ENTRIES.filter((e) => e.client === cur);
    const shown = showAll ? es : es.slice(0, 10);
    table($("tblEntries"), ["doc", "text", "date", "amount", "accts", "user", "flags"],
      shown.map((e) => ({ doc: `<span class="mono">${e.doc}</span>`, text: esc(tx(e[lang])), date: dateStr(e.d), amount: money(e.amount),
        accts: `<span class="mono">${e.dr} / ${e.cr}</span>`, user: `${esc(tx(e.user))} <small class="muted">${e.manual ? L.manual : L.auto}</small>`, flags: flagTags(e) })), ["amount"]);
    $("entMore").textContent = L.shownOf(shown.length, es.length);
    const b = $("allBtn");
    b.textContent = showAll ? L.showFirst : L.showAll;
    b.setAttribute("aria-expanded", showAll);
  }

  function flagRow(f, e) {
    const L = t(), d = decisions[f.id];
    let act;
    if (d) {
      act = `<div class="fl-res"><span class="tag ${d.kind}">${d.kind === "finding" ? L.tFinding : L.tClear}</span><span class="fl-note">${esc(d.note)}</span>` +
        `<button class="link" data-undo="${f.id}">${L.undo}</button></div>`;
    } else if (openForm && openForm.id === f.id) {
      const fid = "f-" + f.id.replace(":", "-");
      act = `<div class="fl-form">` + (openForm.kind === "finding"
        ? `<label for="${fid}">${L.noteLabel}</label><input id="${fid}" type="text" maxlength="160" placeholder="${esc(L.notePh)}" autocomplete="off"><p class="why small" id="${fid}-err" role="alert" hidden>${L.noteErr}</p>`
        : `<label for="${fid}">${L.reasonLabel}</label><select id="${fid}">${L.clearReasons.map((r, i) => `<option value="${i}">${esc(r)}</option>`).join("")}</select>`) +
        `<div class="fl-btns"><button class="ok" data-save="${f.id}" data-kind="${openForm.kind}">${L.save}</button><button data-cancel="${f.id}" data-kind="${openForm.kind}">${L.cancel}</button></div></div>`;
    } else {
      act = `<div class="fl-btns"><button class="no" data-open="${f.id}" data-kind="finding">${L.btnFinding}</button><button class="ok" data-open="${f.id}" data-kind="clear">${L.btnClear}</button></div>`;
    }
    return `<li class="fl ${d ? d.kind : ""}"><div class="fl-top"><span class="tag warn">${esc(L.rule[f.rule])}</span> <span class="fl-detail">${esc(flagDetail(f, e))}</span></div>${act}</li>`;
  }

  function renderReview() {
    const L = t();
    const es = ENTRIES.filter((e) => e.client === cur && e.flags.length).sort((a, b) => b.score - a.score);
    const open = FLAGS.filter((f) => f.entry.client === cur && stOf(f) === "open").length;
    const done = $("doneCard");
    done.hidden = open > 0;
    done.className = open > 0 ? "" : "done-card";
    done.innerHTML = open > 0 ? "" : `<h3><span aria-hidden="true">✓</span> ${L.doneTitle}</h3><p>${L.doneText}</p><button class="link" data-go="3">${L.doneGo} →</button>`;
    const hb = $("hideBtn");
    hb.textContent = hideDone ? L.showDone : L.hideDone;
    hb.setAttribute("aria-pressed", hideDone);
    const list = hideDone ? es.filter((e) => e.flags.some((f) => stOf(f) === "open")) : es;
    $("jeList").innerHTML = list.map((e) => {
      const low = e.conf < AI_LOW;
      const level = e.conf >= 90 ? "high" : low ? "low" : "mid";
      const why = L.riskReason(e.flags.map((f) => L.why[f.rule]).join(", "));
      const allDone = e.flags.every((f) => stOf(f) !== "open");
      return `<article class="je ${low ? "lowc" : ""} ${allDone ? "done" : ""}" data-e="${e.id}">
        <div class="je-head">
          <div class="je-main"><span class="mono">${e.doc}</span> · ${dateStr(e.d)} · ${esc(tx(e.user))}<div class="je-line"><strong>${esc(tx(e[lang]))}</strong></div><div class="je-acc">${acctLine(e)}</div></div>
          <div class="je-amt">${money(e.amount)} <small>RSD</small></div>
        </div>
        <div class="je-ai">
          <div class="je-score"><b>${L.risk} ${e.score}/100</b>${Queue.chip(e.conf, lang)}</div>
          <div class="conf ${level}"><span style="width:${e.score}%"></span></div>
          <p class="muted small">${esc(why)} <span class="mono">${L.confidence} ${e.conf}%</span></p>
          ${low ? `<p class="lowwarn small">${L.lowConf}</p>` : ""}
        </div>
        <ul class="flags">${e.flags.map((f) => flagRow(f, e)).join("")}</ul>
      </article>`;
    }).join("");
  }

  function renderResult() {
    const L = t(), s = stats(null);
    const saved = Math.round((1 - autoMin / manualMin) * 100);
    kpis($("kpiResult"), [
      [L.kTested, s.entries], [L.kTestedV, int(s.value), "good"], [L.kFlagsR, s.flags, "warn"], [L.kDecidedR, `${s.decided} / ${s.flags}`, "ai"],
      [L.kFindings, s.findings, "warn"], [L.kFindingsV, int(s.findingsValue), "warn"], [L.kOpenR, s.open, s.open ? "warn" : "good"], [L.kSaved, `${saved}%`, "good"],
    ]);
    const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
    $("covBars").innerHTML =
      `<div class="bar"><label>${L.covThis}</label><div><span class="b-auto" style="width:100%"></span></div><b>100%</b></div>` +
      `<div class="bar"><label>${L.covManual}</label><div><span class="b-manual" style="width:${samplePct}%"></span></div><b>${samplePct}%</b></div>`;
    $("covNote").textContent = L.covNote(s.entries, samplePct);
    $("timeBars").innerHTML =
      `<div class="bar"><label>${L.timeManual}</label><div><span class="b-manual" style="width:100%"></span></div><b>${fmt(manualMin)}</b></div>` +
      `<div class="bar"><label>${L.timeAuto}</label><div><span class="b-auto" style="width:${(autoMin / manualMin) * 100}%"></span></div><b>${fmt(autoMin)}</b></div>` +
      `<p class="per-month">${L.perMonth(Math.round((manualMin - autoMin) / 60))}</p>`;
    const r = L.rCols;
    $("tblRules").innerHTML = "<thead><tr>" + ["rule", "flagged", "findings", "cleared", "open"].map((h) => `<th class="${h === "rule" ? "" : "num"}">${r[h]}</th>`).join("") + "</tr></thead><tbody>" +
      RULES.map((ru) => {
        const fl = FLAGS.filter((f) => f.rule === ru), fi = fl.filter((f) => stOf(f) === "finding").length, cl = fl.filter((f) => stOf(f) === "clear").length, op = fl.length - fi - cl;
        return `<tr><td data-label="${r.rule}"><strong>${esc(L.rule[ru])}</strong></td><td class="num" data-label="${r.flagged}">${fl.length}</td><td class="num" data-label="${r.findings}">${fi}</td><td class="num" data-label="${r.cleared}">${cl}</td><td class="num" data-label="${r.open}"><span class="tag ${op ? "" : "approved"}">${op}</span></td></tr>`;
      }).join("") + "</tbody>";
    $("rai").innerHTML = L.rai.map((x) => `<li>${esc(x)}</li>`).join("");
    const fmtT = (d) => d.toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    $("auditLog").innerHTML = auditLog.length
      ? auditLog.map((e) => {
          const f = FLAGS.find((x) => x.id === e.id), en = f.entry;
          return `<li><span class="mono">${fmtT(e.at)}</span> <span class="tag ${e.action === "undone" ? "" : e.action}">${L.auditAct[e.action]}</span> <strong>${en.doc}</strong> · ${esc(L.rule[f.rule])} · ${esc(tx(CLIENTS[en.client].name))}, ${money(en.amount)} RSD ` +
            `<small class="muted">${esc(L.auditUser)}</small> <span class="aud-chg">${stName(e.before)} → ${stName(e.after)}</span>${e.note ? ` <span class="aud-note">${esc(e.note)}</span>` : ""}</li>`;
        }).join("")
      : `<li class="muted">${L.auditEmpty}</li>`;
  }
  const stName = (k) => ({ open: t().tOpen, finding: t().tFinding, clear: t().tClear }[k]);

  // Pre-written insight lines for the result screen; the figures come from the same data as the tiles.
  function insightItems(lg) {
    const L = DICT[lg], f = lg === "sr" ? toCyrillic : (s) => s, s = stats(null);
    const n = (x) => new Intl.NumberFormat(lg === "sr" ? "sr-Cyrl-RS" : "en-GB", { maximumFractionDigits: 0 }).format(x);
    const B = L.insBasis;
    return [
      { id: "coverage", label: L.insLabel.coverage, text: L.ins.coverage(s.entries, n(s.value), samplePct),
        basis: [[B.entries, s.entries], [B.value, n(s.value)], [B.sample, `${MANUAL_SAMPLE} / ${lg === "sr" ? f("klijent") : "client"} = ${samplePct}%`]] },
      { id: "flags", label: L.insLabel.flags, text: L.ins.flags(s.flags, s.flagged, s.decided, s.open),
        basis: [[B.flags, s.flags], [B.ent, s.flagged], [B.dec, s.decided], [B.open, s.open]] },
      { id: "findings", label: L.insLabel.findings, text: L.ins.findings(s.findings, n(s.findingsValue)),
        basis: [[B.find, s.findings], [B.fv, n(s.findingsValue)]] },
    ];
  }
  let ins = null;

  function render() {
    const L = t();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.appName} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    $("steps").innerHTML = L.steps.map((s, i) => `<button class="${i === screen ? "on" : i < screen ? "done" : ""}" data-go="${i}"><i>${i + 1}</i>${s}</button>`).join("");
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", +el.dataset.screen === screen));
    const on = document.querySelector("#steps button.on");
    if (on) { const s = $("steps"); s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }
    renderSelects(); renderOverview(); renderRules(); renderReview(); renderResult();
    if (ins) ins.render(); else ins = window.Insight.mount($("insights"), insightItems);
  }

  function logDecision(id, action, before, after, note) {
    auditLog.unshift({ at: new Date(), id, action, before, after, note });
  }
  function decide(id, kind, note) {
    const before = decisions[id] ? decisions[id].kind : "open";
    decisions[id] = { kind, note };
    openForm = null;
    logDecision(id, kind, before, kind, note);
    render();
    const u = document.querySelector(`[data-undo="${id}"]`); if (u) u.focus();
  }
  function undo(id) {
    const before = decisions[id].kind;
    delete decisions[id];
    logDecision(id, "undone", before, "open", "");
    render();
    const b = document.querySelector(`[data-open="${id}"]`); if (b) b.focus();
  }
  function save(id, kind) {
    const el = document.getElementById("f-" + id.replace(":", "-"));
    if (!el) return;
    if (kind === "finding") {
      const v = el.value.trim();
      if (!v) { document.getElementById(el.id + "-err").hidden = false; el.setAttribute("aria-invalid", "true"); el.focus(); return; }
      decide(id, "finding", v);
    } else decide(id, "clear", T.en.clearReasons[+el.value]);
  }

  function exportCsv() {
    const rows = [["source", "client", "entry", "date", "debit", "credit", "amount_rsd", "rule", "ai_risk", "ai_confidence", "status", "note", "decided_at", "decided_by"]];
    const stamp = (d) => d.toISOString().replace("T", " ").slice(0, 19);
    const iso = (d) => `2026-11-${String(d).padStart(2, "0")}`;
    const at = {}; auditLog.slice().reverse().forEach((e) => { at[e.id] = e; });
    FLAGS.forEach((f) => {
      const e = f.entry, d = decisions[f.id], a = at[f.id];
      rows.push(["flag", CLIENTS[e.client].name, e.doc, iso(e.d), e.dr, e.cr, e.amount.toFixed(2), T.en.rule[f.rule], e.score, e.conf, d ? d.kind : "open", d ? d.note : "", d && a ? stamp(auditLog.find((x) => x.id === f.id).at) : "", d ? T.en.auditUser : ""]);
    });
    auditLog.slice().reverse().forEach((x) => {
      const f = FLAGS.find((y) => y.id === x.id), e = f.entry;
      rows.push(["audit_log", CLIENTS[e.client].name, e.doc, iso(e.d), e.dr, e.cr, e.amount.toFixed(2), T.en.rule[f.rule], e.score, e.conf, `${x.action} (${x.before} -> ${x.after})`, x.note, stamp(x.at), T.en.auditUser]);
    });
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "testiranje-knjizenja-2026-11.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const go = (n) => { screen = n; render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.go !== undefined) go(+d.go);
    else if (d.openClient !== undefined) { cur = +d.openClient; openForm = null; go(1); }
    else if (b.id === "startBtn") { cur = 0; go(1); }
    else if (b.id === "allBtn") { showAll = !showAll; renderRules(); }
    else if (b.id === "hideBtn") { hideDone = !hideDone; renderReview(); }
    else if (d.open) {
      openForm = { id: d.open, kind: d.kind }; renderReview();
      const el = document.getElementById("f-" + d.open.replace(":", "-")); if (el) el.focus();
    }
    else if (d.cancel) { const id = d.cancel, k = d.kind; openForm = null; renderReview(); const o = document.querySelector(`[data-open="${id}"][data-kind="${k}"]`); if (o) o.focus(); }
    else if (d.save) save(d.save, d.kind);
    else if (d.undo) undo(d.undo);
    else if (b.id === "exportBtn") exportCsv();
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("select[data-client]")) { cur = +e.target.value; openForm = null; render(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches && e.target.matches(".fl-form input") && openForm) { e.preventDefault(); save(openForm.id, openForm.kind); }
    else if (e.key === "Escape" && openForm) { const o = openForm; openForm = null; renderReview(); const b = document.querySelector(`[data-open="${o.id}"][data-kind="${o.kind}"]`); if (b) b.focus(); }
  });
  document.addEventListener("shell-lang", () => { lang = window.Shell.lang() === "sr" ? "sr" : "en"; render(); });
  window.addEventListener("hashchange", () => { const h = fromHash(); if (h !== null) { screen = h; render(); window.scrollTo(0, 0); } });
  render();
})();
