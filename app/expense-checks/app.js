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
  let hideDone = false; // step 3: hide decided flags
  let openForm = null; // { id, kind }: the flag whose decision form is open (return | accept | confirm | other)
  const decisions = {}; // flag id -> { kind, note, how }
  const auditLog = []; // newest first: { at, id, action, before, after, note, how }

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
  const nf = (lg, d) => new Intl.NumberFormat(lg === "sr" ? "sr-Cyrl-RS" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const money = (n) => nf(lang, 0).format(n);
  const dec1 = (n, lg) => nf(lg || lang, 1).format(n);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dateStr = (d, lg) => ((lg || lang) === "sr" ? `${d}.11.2026.` : `${d} Nov 2026`);
  const range = (a, b) => (lang === "sr" ? `${a}–${b}.11.2026.` : `${a}–${b} Nov 2026`);
  const $ = (id) => document.getElementById(id);
  const fid = (id) => "f-" + id.replace(/[^\w-]/g, "-");
  const stOf = (f) => (decisions[f.id] ? decisions[f.id].kind : "open");
  const catOf = (s) => (s === "unclear" ? "query" : s); // AI "unclear" maps to "ask the employee"

  function table(el, cols, rows, numCols, labels) {
    el.innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${numCols.includes(k) ? "num" : ""}">${labels[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + rows.map((r) => "<tr>" + cols.map((k) => `<td class="${numCols.includes(k) ? "num" : ""}" data-label="${labels[k]}">${r[k]}</td>`).join("") + "</tr>").join("") + "</tbody>";
  }
  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }

  // Money that a decision holds back from reimbursement.
  function held(f) {
    const d = decisions[f.id];
    if (!d) return 0;
    if (d.kind === "returned") return f.excess !== undefined ? f.excess : f.line.amount;
    if (d.kind === "private" || d.kind === "query") return f.line.amount;
    return 0;
  }

  // Figures for one client (ci number) or for all clients (ci null).
  function stats(ci) {
    const os = ORDERS.filter((o) => ci === null || o.client === ci);
    const ls = LINES.filter((l) => ci === null || l.client === ci);
    const fl = FLAGS.filter((f) => ci === null || f.line.client === ci);
    const decided = fl.filter((f) => stOf(f) !== "open").length;
    const manual = os.length * MIN_MANUAL, auto = os.length * MIN_ORDER + fl.length * MIN_FLAG;
    return {
      orders: os.length, lines: ls.length, claimed: ls.reduce((s, l) => s + l.amount, 0), flags: fl.length, decided, open: fl.length - decided,
      held: fl.reduce((s, f) => s + held(f), 0), manual, auto, savedMin: manual - auto,
    };
  }

  function flagDetail(f) {
    const L = t(), l = f.line, o = l.order;
    if (f.rule === "da") return L.dr.da(l.days, l.rate, money);
    if (f.rule === "km") return L.dr.km(money(l.km), l.rate, money);
    if (f.rule === "od") return L.dr.od(dateStr(l.d), dateStr(o.d0), dateStr(o.d1));
    if (f.rule === "mr") return L.dr.mr();
    if (f.rule === "du") return L.dr.du();
    return L.dr.pl(L[f.what], f.v, f.cap, money);
  }
  // Tags for an order: one per rule that fired; amber only while a flag of that rule is open.
  function orderTags(o) {
    const fl = o.lines.flatMap((l) => l.rflags);
    if (!fl.length) return `<span class="tag">${t().noFlags}</span>`;
    return RULES.filter((r) => fl.some((f) => f.rule === r)).map((r) => {
      const open = fl.some((f) => f.rule === r && stOf(f) === "open");
      return `<span class="tag ${open ? "warn" : ""}">${esc(t().rule[r])}</span>`;
    }).join(" ");
  }

  function renderSelects() {
    document.querySelectorAll("select[data-client]").forEach((s) => {
      s.innerHTML = CLIENTS.map((c, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${esc(tx(c.name))}</option>`).join("");
    });
  }

  function renderOverview() {
    const L = t(), all = stats(null);
    kpis($("kpiClients"), [[L.kClients, CLIENTS.length], [L.kOrders, all.orders, "good"], [L.kFlags, all.flags, "warn"], [L.kDecided, `${all.decided} / ${all.flags}`, "ai"]]);
    const k = L.cCols;
    const cell = (label, v, cls) => `<td class="${cls || ""}" data-label="${label}">${v}</td>`;
    $("tblClients").innerHTML =
      "<thead><tr>" + ["client", "orders", "claimed", "decided", "saved", "flags"].map((h) => `<th class="${h === "client" || h === "decided" ? "" : "num"}">${k[h]}</th>`).join("") + "<th></th></tr></thead><tbody>" +
      CLIENTS.map((c, i) => {
        const s = stats(i);
        return "<tr>" + cell(k.client, `<strong>${esc(tx(c.name))}</strong>`) + cell(k.orders, s.orders, "num") + cell(k.claimed, money(s.claimed), "num") +
          cell(k.decided, `<span class="tag ${s.open === 0 ? "approved" : ""}">${s.decided} / ${s.flags}</span>`) + cell(k.saved, `${dec1(s.savedMin / 60)} h`, "num") + cell(k.flags, s.flags, "num") +
          `<td class="cact"><button class="mini" data-open-client="${i}">${L.openBtnShort}</button></td></tr>`;
      }).join("") + "</tbody>";
  }

  function renderRules() {
    const L = t(), s = stats(cur), c = CLIENTS[cur];
    kpis($("kpiRules"), [[L.kOrdersC, s.orders], [L.kLines, s.lines, "good"], [L.kClaimed, money(s.claimed)], [L.kFlagsC, s.flags, "warn"]]);
    const mine = FLAGS.filter((f) => f.line.client === cur);
    $("rulesList").innerHTML = RULES.map((r) =>
      `<li><div class="rl-head"><strong>${esc(L.rule[r])}</strong><span class="tag warn">${esc(L.ruleCount(mine.filter((f) => f.rule === r).length))}</span></div><p class="muted small">${esc(L.ruleDesc[r](c, money))}</p></li>`).join("");
    table($("tblOrders"), ["no", "who", "trip", "dates", "allow", "total", "flags"],
      ORDERS.filter((o) => o.client === cur).map((o) => ({
        no: `<span class="mono">${o.id}</span>`, who: esc(tx(o.who)), trip: `${esc(tx(o.city))} <small class="muted">${esc(L.nights(o.nights))}</small>`,
        dates: range(o.d0, o.d1), allow: money(o.lines[0].amount), total: money(o.lines.reduce((x, l) => x + l.amount, 0)), flags: orderTags(o),
      })), ["allow", "total"], L.cols);
  }

  function aiBlock(f) {
    const L = t(), a = f.ai, low = a.conf < AI_LOW, level = a.conf >= 90 ? "high" : low ? "low" : "mid";
    const open = stOf(f) === "open";
    return `<div class="je-ai"><div class="je-score"><b>${esc(L.aiSays(L.sugg[a.sugg], L.aiWhy[a.key]))}</b>${Queue.chip(a.conf, lang)}</div>` +
      `<div class="conf ${level}"><span style="width:${a.conf}%"></span></div>` +
      `<p class="muted small"><span class="mono">${L.confidence} ${a.conf}%</span></p>` +
      (low && open ? `<p class="lowwarn small">${L.lowConf}</p>` : "") + `</div>`;
  }

  function flagRow(f) {
    const L = t(), d = decisions[f.id], isAi = f.rule === "ai", id = fid(f.id);
    let act;
    if (d) {
      const cls = d.kind === "accepted" || d.kind === "business" ? "clear" : "dec";
      const how = d.how === "confirmed" ? L.tConfirmed : d.how === "changed" ? L.tChanged : "";
      act = `<div class="fl-res"><span class="tag ${cls}">${stName(d.kind)}</span>${how ? `<span class="tag">${how}</span>` : ""}<span class="fl-note">${esc(d.note)}</span>` +
        `<button class="link" data-undo="${f.id}">${L.undo}</button></div>`;
    } else if (openForm && openForm.id === f.id) {
      let form;
      if (openForm.kind === "return") {
        form = `<label for="${id}">${L.noteLabel}</label><input id="${id}" type="text" maxlength="160" placeholder="${esc(L.notePh)}" autocomplete="off"><p class="why small" id="${id}-err" role="alert" hidden>${L.noteErr}</p>`;
      } else if (openForm.kind === "accept") {
        form = `<label for="${id}">${L.reasonLabel}</label><select id="${id}">${L.acceptReasons.map((r, i) => `<option value="${i}">${esc(r)}</option>`).join("")}</select>`;
      } else {
        const pre = openForm.kind === "confirm" ? catOf(f.ai.sugg) : "";
        form = `<label for="${id}">${L.catLabel}</label><select id="${id}"><option value=""${pre ? "" : " selected"}>${esc(L.catPh)}</option>` +
          ["business", "private", "query"].map((c) => `<option value="${c}"${c === pre ? " selected" : ""}>${esc(L.cat[c])}</option>`).join("") + `</select>` +
          `<p class="why small" id="${id}-err" role="alert" hidden></p>` +
          `<label for="${id}-n">${L.noteDiffLabel}</label><input id="${id}-n" type="text" maxlength="160" autocomplete="off">`;
      }
      act = `<div class="fl-form">${form}<div class="fl-btns"><button class="ok" data-save="${f.id}" data-kind="${openForm.kind}">${L.save}</button><button data-cancel="${f.id}" data-kind="${openForm.kind}">${L.cancel}</button></div></div>`;
    } else if (isAi) {
      act = `<div class="fl-btns"><button class="cta" data-open="${f.id}" data-kind="confirm">${L.btnConfirm}</button><button data-open="${f.id}" data-kind="other">${L.btnOther}</button></div>`;
    } else {
      act = `<div class="fl-btns"><button class="no" data-open="${f.id}" data-kind="return">${L.btnReturn}</button><button class="ok" data-open="${f.id}" data-kind="accept">${L.btnAccept}</button></div>`;
    }
    return `<li class="fl ${d ? "decided" : ""}"><div class="fl-top"><span class="tag ${d ? "" : "warn"}">${esc(L.rule[f.rule])}</span> ${isAi ? "" : `<span class="fl-detail">${esc(flagDetail(f))}</span>`}</div>${isAi && !d ? aiBlock(f) : ""}${act}</li>`;
  }

  function renderReview() {
    const L = t();
    const ls = LINES.filter((l) => l.client === cur && l.rflags.length);
    const open = FLAGS.filter((f) => f.line.client === cur && stOf(f) === "open").length;
    const done = $("doneCard");
    done.hidden = open > 0;
    done.className = open > 0 ? "" : "done-card";
    done.innerHTML = open > 0 ? "" : `<h3><span aria-hidden="true">✓</span> ${L.doneTitle}</h3><p>${L.doneText}</p><button class="link" data-go="3">${L.doneGo} →</button>`;
    const hb = $("hideBtn");
    hb.textContent = hideDone ? L.showDone : L.hideDone;
    hb.setAttribute("aria-pressed", hideDone);
    const list = hideDone ? ls.filter((l) => l.rflags.some((f) => stOf(f) === "open")) : ls;
    $("jeList").innerHTML = list.map((l) => {
      const allDone = l.rflags.every((f) => stOf(f) !== "open");
      const low = l.rflags.some((f) => f.rule === "ai" && f.ai.conf < AI_LOW && stOf(f) === "open");
      return `<article class="je ${low ? "lowc" : ""} ${allDone ? "done" : ""}">
        <div class="je-head">
          <div class="je-main"><span class="mono">${l.order.id}</span> · ${dateStr(l.d)} · ${esc(tx(l.order.who))}<div class="je-line"><strong>${esc(tx(l[lang]))}</strong></div><div class="je-acc">${esc(tx(l.order.city))}, ${esc(range(l.order.d0, l.order.d1))}</div></div>
          <div class="je-amt">${money(l.amount)} <small>RSD</small></div>
        </div>
        <ul class="flags">${l.rflags.map(flagRow).join("")}</ul>
      </article>`;
    }).join("");
  }

  function renderResult() {
    const L = t(), s = stats(null);
    const saved = Math.round((s.savedMin / s.manual) * 100);
    kpis($("kpiResult"), [
      [L.kChecked, s.orders], [L.kClaimedR, money(s.claimed), "good"], [L.kFlagsR, s.flags, "warn"], [L.kDecidedR, `${s.decided} / ${s.flags}`, "ai"],
      [L.kHeld, money(s.held)], [L.kOpenR, s.open, s.open ? "warn" : "good"], [L.kSaved, `${saved}%`, "good"], [L.kHours, dec1(s.savedMin / 60), "good"],
    ]);
    const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`);
    $("timeBars").innerHTML =
      `<div class="bar"><label>${L.timeManual}</label><div><span class="b-manual" style="width:100%"></span></div><b>${fmt(s.manual)}</b></div>` +
      `<div class="bar"><label>${L.timeAuto}</label><div><span class="b-auto" style="width:${(s.auto / s.manual) * 100}%"></span></div><b>${fmt(s.auto)}</b></div>` +
      `<p class="per-month">${L.perMonth(dec1(s.savedMin / 60))}</p>`;
    const rows = CLIENTS.map((c, i) => { const x = stats(i); return { client: `<strong>${esc(tx(c.name))}</strong>`, orders: x.orders, manual: Math.round(x.manual), auto: Math.round(x.auto), saved: dec1(x.savedMin / 60) }; });
    table($("tblTime"), ["client", "orders", "manual", "auto", "saved"], rows, ["orders", "manual", "auto", "saved"], L.tCols);
    const r = L.rCols;
    const heldKinds = ["returned", "private", "query"];
    $("tblRules").innerHTML = "<thead><tr>" + ["rule", "flagged", "held", "accepted", "open"].map((h) => `<th class="${h === "rule" ? "" : "num"}">${r[h]}</th>`).join("") + "</tr></thead><tbody>" +
      RULES.map((ru) => {
        const fl = FLAGS.filter((f) => f.rule === ru), he = fl.filter((f) => heldKinds.includes(stOf(f))).length, ac = fl.filter((f) => ["accepted", "business"].includes(stOf(f))).length, op = fl.length - he - ac;
        return `<tr><td data-label="${r.rule}"><strong>${esc(L.rule[ru])}</strong></td><td class="num" data-label="${r.flagged}">${fl.length}</td><td class="num" data-label="${r.held}">${he}</td><td class="num" data-label="${r.accepted}">${ac}</td><td class="num" data-label="${r.open}"><span class="tag ${op ? "warn" : "approved"}">${op}</span></td></tr>`;
      }).join("") + "</tbody>";
    $("rai").innerHTML = L.rai.map((x) => `<li>${esc(x)}</li>`).join("");
    const fmtT = (d) => d.toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    $("auditLog").innerHTML = auditLog.length
      ? auditLog.map((e) => {
          const f = FLAGS.find((x) => x.id === e.id), l = f.line;
          const how = e.how ? L.auditHow[e.how] : "";
          return `<li><span class="mono">${fmtT(e.at)}</span> <span class="tag ${e.action === "undone" ? "" : "dec"}">${L.auditAct[e.action]}</span> <strong>${l.order.id}</strong> · ${esc(L.rule[f.rule])} · ${esc(tx(CLIENTS[l.client].name))}, ${money(l.amount)} RSD ` +
            `<small class="muted">${esc(L.auditUser)}</small> <span class="aud-chg">${stName(e.before)} → ${stName(e.after)}</span>${how ? ` <span class="aud-note">${esc(how)}</span>` : ""}${e.note ? ` <span class="aud-note">${esc(e.note)}</span>` : ""}</li>`;
        }).join("")
      : `<li class="muted">${L.auditEmpty}</li>`;
  }
  const stName = (k) => ({ open: t().tOpen, returned: t().tReturned, accepted: t().tAccepted, business: t().tBusiness, private: t().tPrivate, query: t().tQuery }[k]);

  // Pre-written insight lines for the result screen; the figures come from the same data as the tiles.
  function insightItems(lg) {
    const L = DICT[lg], s = stats(null), B = L.insBasis;
    const n = (x) => nf(lg, 0).format(x), h = dec1(s.savedMin / 60, lg);
    return [
      { id: "orders", label: L.insLabel.orders, text: L.ins.orders(s.orders, s.lines, n(s.claimed)), basis: [[B.orders, s.orders], [B.lines, s.lines], [B.value, n(s.claimed)]] },
      { id: "flags", label: L.insLabel.flags, text: L.ins.flags(s.flags, s.decided, s.open), basis: [[B.flags, s.flags], [B.dec, s.decided], [B.open, s.open]] },
      { id: "held", label: L.insLabel.held, text: L.ins.held(n(s.held), h), basis: [[B.held, n(s.held)], [B.hours, h]] },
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
    renderSelects(); renderOverview(); renderRules(); renderReview(); renderResult();
    if (ins) ins.render(); else ins = window.Insight.mount($("insights"), insightItems);
  }

  function logDecision(id, action, before, after, note, how) {
    auditLog.unshift({ at: new Date(), id, action, before, after, note, how });
  }
  function decide(id, kind, note, how) {
    const before = decisions[id] ? decisions[id].kind : "open";
    decisions[id] = { kind, note, how };
    openForm = null;
    logDecision(id, kind, before, kind, note, how);
    render();
    const u = document.querySelector(`[data-undo="${id}"]`); if (u) u.focus();
  }
  function undo(id) {
    const before = decisions[id].kind;
    delete decisions[id];
    logDecision(id, "undone", before, "open", "", "");
    render();
    const b = document.querySelector(`[data-open="${id}"]`); if (b) b.focus();
  }
  function save(id, kind) {
    const f = FLAGS.find((x) => x.id === id), el = $(fid(id));
    if (!el) return;
    if (kind === "return") {
      const v = el.value.trim();
      if (!v) { $(el.id + "-err").hidden = false; el.setAttribute("aria-invalid", "true"); el.focus(); return; }
      decide(id, "returned", v, "");
    } else if (kind === "accept") decide(id, "accepted", T.en.acceptReasons[+el.value], "");
    else {
      const err = $(el.id + "-err"), note = $(el.id + "-n").value.trim();
      const fail = (msg, node) => { err.textContent = msg; err.hidden = false; node.setAttribute("aria-invalid", "true"); node.focus(); };
      if (!el.value) { fail(t().catErr, el); return; }
      const same = el.value === catOf(f.ai.sugg);
      if (!same && !note) { fail(t().noteDiffErr, $(el.id + "-n")); return; }
      decide(id, el.value, note, same ? "confirmed" : "changed");
    }
  }

  function exportCsv() {
    const rows = [["source", "client", "travel_order", "employee", "date", "line", "amount_rsd", "check", "ai_suggestion", "ai_confidence", "status", "note", "decided_at", "decided_by"]];
    const stamp = (d) => d.toISOString().replace("T", " ").slice(0, 19);
    const iso = (d) => `2026-11-${String(d).padStart(2, "0")}`;
    const first = {}; auditLog.slice().reverse().forEach((e) => { if (!first[e.id]) first[e.id] = e; });
    const last = {}; auditLog.slice().reverse().forEach((e) => { last[e.id] = e; });
    const base = (f) => { const l = f.line; return [CLIENTS[l.client].name, l.order.id, l.order.who, iso(l.d), l.en, l.amount.toFixed(2), T.en.rule[f.rule], f.ai ? f.ai.sugg : "", f.ai ? f.ai.conf : ""]; };
    FLAGS.forEach((f) => {
      const d = decisions[f.id], a = last[f.id];
      rows.push(["flag", ...base(f), d ? d.kind : "open", d ? [d.how === "confirmed" ? "AI suggestion confirmed" : d.how === "changed" ? "decided differently" : "", d.note].filter(Boolean).join(": ") : "", d && a ? stamp(a.at) : "", d ? T.en.auditUser : ""]);
    });
    auditLog.slice().reverse().forEach((x) => {
      const f = FLAGS.find((y) => y.id === x.id);
      rows.push(["audit_log", ...base(f), `${x.action} (${x.before} -> ${x.after})`, [x.how ? T.en.auditHow[x.how] : "", x.note].filter(Boolean).join(": "), stamp(x.at), T.en.auditUser]);
    });
    const safe = (v) => { const s = String(v); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${safe(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "provera-troskova-2026-11.csv";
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
    else if (b.id === "hideBtn") { hideDone = !hideDone; renderReview(); }
    else if (d.open) {
      openForm = { id: d.open, kind: d.kind }; renderReview();
      const el = $(fid(d.open)); if (el) el.focus();
    }
    else if (d.cancel) { const id = d.cancel, k = d.kind; openForm = null; renderReview(); const o = document.querySelector(`[data-open="${id}"]`); if (o) o.focus(); }
    else if (d.save) save(d.save, d.kind);
    else if (d.undo) undo(d.undo);
    else if (b.id === "exportBtn") exportCsv();
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("select[data-client]")) { cur = +e.target.value; openForm = null; render(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches && e.target.matches(".fl-form input") && openForm) { e.preventDefault(); save(openForm.id, openForm.kind); }
    else if (e.key === "Escape" && openForm) { const o = openForm; openForm = null; renderReview(); const b = document.querySelector(`[data-open="${o.id}"]`); if (b) b.focus(); }
  });
  document.addEventListener("shell-lang", () => { lang = window.Shell.lang() === "sr" ? "sr" : "en"; render(); });
  window.addEventListener("hashchange", () => { const h = fromHash(); if (h !== null) { screen = h; render(); window.scrollTo(0, 0); } });
  render();
})();
