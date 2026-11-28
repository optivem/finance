(function () {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  let screen = 0;
  const fromHash = () => { const m = /^#step-([1-4])$/.exec(location.hash); return m ? +m[1] - 1 : null; };
  if (fromHash() !== null) screen = fromHash();
  let cur = 3; // the client with the most blockers is the most interesting default
  const dec = {};     // blocker id -> { d: "confirmed" | "rejected", reason }
  const log = [];     // newest first
  let rejecting = null; // blocker id whose reject form is open
  let ext = null;     // data of the other modules, null when it could not be loaded
  let BLK = [];
  let ins = null;

  const cyrDeep = (v) => typeof v === "string" ? toCyrillic(v)
    : Array.isArray(v) ? v.map(cyrDeep)
    : typeof v === "function" ? (...a) => toCyrillic(v(...a))
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cyrDeep(x)]))
    : v;
  const DICT = { en: T.en, sr: cyrDeep(T.sr) };
  const t = () => DICT[lang];
  const tx = (s) => (lang === "sr" ? toCyrillic(s) : s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => document.getElementById(id);
  const wd = (n) => t().wd(n);

  // ---- Data from the other modules (same invented story) ----
  async function load() {
    const get = async (m, ret) => new Function((await (await fetch(`../${m}/data.js`)).text()) + `\nreturn ${ret};`)();
    const [si, br, vat] = await Promise.all([
      get("supplier-invoices", "{ MANUAL }"), get("bank-reconciliation", "{ CLIENTS, AI, MANUAL }"), get("vat-readiness", "{ DIFFS }"),
    ]);
    return { si, br, vat };
  }

  // Per client: status of linked tasks and the blockers that follow from the same data.
  function derive() {
    const linked = {}; // clientIdx -> { b1, s1, v1 } base status
    const blk = [];
    CLIENTS.forEach((c, i) => {
      linked[i] = { b1: "todo", s1: "todo", v1: "todo" };
      if (!ext) return;
      const k = ext.br.CLIENTS[i];
      const open = k.active ? ext.br.AI.length + ext.br.MANUAL.length : k.open;
      if (k.status === "waiting") { linked[i].b1 = "todo"; blk.push({ client: c.id, tpl: "bank_wait", ctx: { bank: k.bank } }); }
      else if (k.status === "done" || (k.status === "ready" && open === 0)) linked[i].b1 = "done";
      else { linked[i].b1 = "progress"; if (open >= 12) blk.push({ client: c.id, tpl: "bank_open", ctx: { n: open } }); }
      const mine = ext.si.MANUAL.filter((m) => m.client === c.id);
      linked[i].s1 = "progress";
      const nClient = mine.filter((m) => m.en.owner === "Client").length;
      if (nClient) blk.push({ client: c.id, tpl: "si_client", ctx: { n: nClient } });
      if (mine.some((m) => m.en.owner === "Tax advisor")) blk.push({ client: c.id, tpl: "si_advisor", ctx: {} });
      linked[i].v1 = "progress";
      const low = ext.vat.DIFFS.filter((d) => d.client === c.id && d.conf < AI_LOW).length;
      if (low) blk.push({ client: c.id, tpl: "vat_low", ctx: { n: low } });
    });
    STATIC_BLK.forEach((s) => blk.push({ client: s.client, tpl: s.tpl, ctx: {} }));
    blk.forEach((b) => { b.id = `${b.client}-${b.tpl}`; b.task = BLK_TPL[b.tpl].task; b.conf = BLK_TPL[b.tpl].conf; });
    return { linked, blk };
  }
  let LINKED = {};

  const blockersOf = (ci) => BLK.filter((b) => b.client === CLIENTS[ci].id);
  const isOpen = (b) => !(dec[b.id] && dec[b.id].d === "confirmed");
  const forecast = (ci) => BASE_DAY + blockersOf(ci).filter(isOpen).reduce((s, b) => s + BLK_TPL[b.tpl].slip, 0);

  function taskStatus(task, ci) {
    const mine = blockersOf(ci).filter((b) => b.task === task.id);
    const base = task.link ? LINKED[ci][task.link === "br" ? "b1" : task.link === "si" ? "s1" : "v1"]
      : ({ d: "done", p: "progress", t: "todo" })[task.st[ci]];
    if (mine.some(isOpen)) return "blocked";
    if (mine.length && base === "todo") return "progress"; // an unblocked task starts
    return base;
  }
  const tasksDone = (ci) => TASKS.filter((x) => taskStatus(x, ci) === "done").length;
  const openCount = (ci) => blockersOf(ci).filter(isOpen).length;
  const pendingCount = () => BLK.filter((b) => !dec[b.id]).length;

  // ---- Small renderers ----
  function kpis(el, items) {
    el.innerHTML = items.map(([label, value, cls]) => `<div class="kpi ${cls || ""}"><span>${value}</span><small>${label}</small></div>`).join("");
  }
  const tag = (s) => `<span class="tag ${s === "done" ? "approved" : s === "blocked" ? "rejected" : s === "progress" ? "prog" : ""}">${t().st[s]}</span>`;
  const bar = (done, total) => `<span class="pbar" role="img" aria-label="${done} / ${total}"><span style="width:${Math.round((done / total) * 100)}%"></span></span> <span class="pnum">${done} / ${total}</span>`;

  function renderPickers() {
    document.querySelectorAll("[data-pick]").forEach((s) => {
      s.innerHTML = CLIENTS.map((c, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${esc(tx(c.name))}</option>`).join("");
    });
  }

  function renderOverview() {
    const L = t();
    const total = TASKS.length * CLIENTS.length;
    const done = CLIENTS.reduce((n, _, i) => n + tasksDone(i), 0);
    const open = CLIENTS.reduce((n, _, i) => n + openCount(i), 0);
    const fc = CLIENTS.map((_, i) => forecast(i));
    const onT = fc.filter((x) => x <= TARGET_DAY).length;
    kpis($("kpiOverview"), [[L.kTasks, `${done} / ${total}`, "good"], [L.kBlockers, open, "warn"], [L.kForecast, wd(Math.max(...fc)), "ai"], [L.kOnTarget, `${onT} / ${CLIENTS.length}`, "good"]]);
    const k = L.ovCols;
    const cell = (label, v, cls) => `<td class="${cls || ""}" data-label="${label}">${v}</td>`;
    $("tblOverview").innerHTML = "<thead><tr>" + ["client", "progress", "blockers", "forecast", "before", "status"].map((h) => `<th class="${h === "blockers" ? "num" : ""}">${k[h]}</th>`).join("") + "<th></th></tr></thead><tbody>" +
      CLIENTS.map((c, i) => {
        const f = fc[i], ok = f <= TARGET_DAY;
        return "<tr>" + cell(k.client, `<strong>${esc(tx(c.name))}</strong>`) + cell(k.progress, bar(tasksDone(i), TASKS.length)) +
          cell(k.blockers, openCount(i), "num") + cell(k.forecast, `<strong class="${ok ? "okday" : "lateday"}">${wd(f)}</strong>`) +
          cell(k.before, wd(BEFORE_DAY)) + cell(k.status, `<span class="tag ${ok ? "approved" : "rejected"}">${L.ovStatus[ok ? "track" : "risk"]}</span>`) +
          `<td class="cact"><button class="mini" data-open="${i}">${L.openBtn}</button></td></tr>`;
      }).join("") + "</tbody>";
  }

  function renderChecklist() {
    const L = t();
    const f = forecast(cur);
    kpis($("kpiClient"), [[L.kTasks, `${tasksDone(cur)} / ${TASKS.length}`, "good"], [L.kBlockers, openCount(cur), "warn"], [L.ovCols.forecast, wd(f), f <= TARGET_DAY ? "good" : "warn"], [L.kBefore, wd(BEFORE_DAY)]]);
    const c = L.cols;
    AREAS.forEach((a) => {
      $("ah_" + a).textContent = L.areas[a];
      const rows = TASKS.filter((x) => x.area === a).map((x) => {
        const st = taskStatus(x, cur);
        const hasB = blockersOf(cur).some((b) => b.task === x.id && isOpen(b));
        const acts = (x.link ? `<a class="mini" href="../${MODULE_PATH[x.link]}/">${L.linkOpen}</a>` : "") +
          (hasB ? `<button class="mini ghost" data-go="2">${L.seeBlocker}</button>` : "");
        return `<tr><td data-label="${c.task}"><strong>${esc(tx(x[lang]))}</strong></td><td data-label="${c.owner}">${esc(tx(x.owner[lang]))}</td>` +
          `<td data-label="${c.due}" class="mono">${wd(x.wd)}</td><td data-label="${c.status}">${tag(st)}</td><td class="cact">${acts}</td></tr>`;
      }).join("");
      $("tbl_" + a).innerHTML = `<thead><tr><th>${c.task}</th><th>${c.owner}</th><th>${c.due}</th><th>${c.status}</th><th></th></tr></thead><tbody>${rows}</tbody>`;
    });
  }

  function renderBlockers() {
    const L = t();
    const list = blockersOf(cur);
    const f = forecast(cur);
    kpis($("kpiBlock"), [[L.kBlockers, openCount(cur), "warn"], [L.ovCols.forecast, wd(f), f <= TARGET_DAY ? "good" : "warn"], [L.kBefore, wd(BEFORE_DAY)]]);
    if (!list.length) { $("blkList").innerHTML = `<div class="card clear"><h3><span aria-hidden="true">✓</span> ${L.noBlockers}</h3></div>`; return; }
    $("blkList").innerHTML = list.map((b) => {
      const tpl = BLK_TPL[b.tpl], x = tpl[lang], d = dec[b.id];
      const task = TASKS.find((q) => q.id === b.task);
      const level = Queue.band(b.conf);
      const low = b.conf < AI_LOW;
      const ctx = Object.assign({ n: 0, bank: "" }, b.ctx);
      const after = f - tpl.slip;
      let btns;
      if (d) btns = `<span class="tag ${d.d === "confirmed" ? "approved" : "rejected"}">${L[d.d]}</span><button class="link" data-undo="${b.id}">${L.undo}</button>`;
      else if (rejecting === b.id) btns = "";
      else btns = `<button class="ok" data-confirm="${b.id}">${L.confirm}</button><button class="no" data-reject="${b.id}">${L.reject}</button>`;
      const form = rejecting === b.id && !d
        ? `<div class="rej"><label for="rr-${b.id}">${L.rejectWhy}</label><select id="rr-${b.id}"><option value="">${L.rejectPick}</option>${L.rejectReasons.map((r, i) => `<option value="${i}">${esc(r)}</option>`).join("")}</select>` +
          `<div class="rej-btns"><button class="no" data-rejgo="${b.id}">${L.rejectGo}</button><button data-rejcancel="1">${L.cancel}</button></div></div>` : "";
      const impact = d ? (d.d === "confirmed" ? L.impactAfter(wd(f)) : L.rejectedNote + (d.reason !== undefined ? ` (${esc(L.rejectReasons[d.reason])})` : "")) : L.impact(wd(f), wd(after));
      return `<article class="ai ${d ? d.d : ""} ${low ? "flag" : ""}" id="b-${b.id}"><div class="ai-row">
        <div class="ai-main">
          <div class="ai-kind">${esc(L.areas[task.area])} · ${esc(L.taskLabel)}: ${esc(tx(task[lang]))}</div>
          <div class="ai-line"><strong>${esc(tx(x.title))}</strong></div>
          <p>${esc(tx(x.summary(ctx)))}</p>
          <p class="next"><b>${L.nextLabel}:</b> <span class="act">${esc(L.actions[tpl.action])}</span>. ${esc(tx(x.next))}</p>
          <p><b>${L.whyLabel}:</b> ${esc(tx(x.why))}</p>
          ${low ? `<p class="lowflag">${L.lowFlag}</p>` : ""}
          <p class="impact small">${impact}</p>
        </div>
        <div class="ai-side">
          ${Queue.chip(b.conf, lang)}
          <div class="conf ${level === "high" ? "high" : level === "med" ? "mid" : "low"}"><span style="width:${b.conf}%"></span></div>
          <small>${b.conf}% ${L.confidence}</small>
          <div class="ai-btns">${btns}</div>
        </div></div>${form}
      </article>`;
    }).join("");
  }

  function renderLog() {
    const L = t();
    const fmtT = (d) => d.toLocaleTimeString(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const html = log.length ? log.map((e) => {
      const c = CLIENTS.find((q) => q.id === e.client), x = BLK_TPL[e.tpl][lang];
      return `<li><span class="mono">${fmtT(e.at)}</span> <span class="tag ${e.action === "confirmed" ? "approved" : e.action === "rejected" ? "rejected" : ""}">${L.logAct[e.action]}</span> ` +
        `<strong>${esc(tx(x.title))}</strong> · ${esc(tx(c.name))} <small class="muted">${esc(tx(L.by))}</small> <span class="aud-chg">${esc(L.forecastChange(wd(e.before), wd(e.after)))}</span>` +
        `${e.reason !== undefined ? ` <small class="muted">${esc(L.rejectReasons[e.reason])}</small>` : ""}</li>`;
    }).join("") : `<li class="muted">${L.logEmpty}</li>`;
    $("logB").innerHTML = html; $("logR").innerHTML = html;
  }

  function renderResult() {
    const L = t();
    const fc = CLIENTS.map((_, i) => forecast(i));
    const saved = fc.map((f) => BEFORE_DAY - f);
    const totalSaved = saved.reduce((a, b) => a + b, 0);
    const decided = BLK.filter((b) => dec[b.id]).length;
    const avg = (fc.reduce((a, b) => a + b, 0) / fc.length);
    const nf = new Intl.NumberFormat(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    kpis($("kpiResult"), [[L.kDecided, `${decided} / ${BLK.length}`, "ai"], [L.kSaved, totalSaved, "good"], [L.kAvg, (lang === "sr" ? "РД" : "WD") + "+" + nf.format(avg), "warn"], [L.kOnTarget, `${fc.filter((x) => x <= TARGET_DAY).length} / ${CLIENTS.length}`, "good"]]);
    $("legend").innerHTML = `<li><i class="sw b-manual"></i>${L.legBefore}</li><li><i class="sw b-auto"></i>${L.legNow}</li><li><i class="sw tg"></i>${L.legTarget}</li>`;
    const pct = (d) => (d / BEFORE_DAY) * 100;
    $("chart").innerHTML = CLIENTS.map((c, i) =>
      `<div class="crow"><label>${esc(tx(c.name))}</label><div class="ctrack"><span class="tmark" style="left:${pct(TARGET_DAY)}%"></span>` +
      `<span class="cb b-manual" style="width:${pct(BEFORE_DAY)}%"></span><span class="cb b-auto" style="width:${pct(fc[i])}%"></span></div><b>${wd(fc[i])}</b></div>`).join("");
    $("perMonth").textContent = L.perMonth(totalSaved);
    const r = L.resCols;
    $("tblResult").innerHTML = `<thead><tr><th>${r.client}</th><th>${r.before}</th><th>${r.now}</th><th class="num">${r.saved}</th></tr></thead><tbody>` +
      CLIENTS.map((c, i) => `<tr><td data-label="${r.client}"><strong>${esc(tx(c.name))}</strong></td><td data-label="${r.before}">${wd(BEFORE_DAY)}</td><td data-label="${r.now}">${wd(fc[i])}</td><td class="num" data-label="${r.saved}">${esc(L.daysUnit(saved[i]))}</td></tr>`).join("") + "</tbody>";
    $("rai").innerHTML = L.rai.map((s) => `<li>${esc(s)}</li>`).join("");
  }

  function insightItems(lg) {
    const L = DICT[lg], f = lg === "sr" ? toCyrillic : (s) => s;
    const fc = CLIENTS.map((_, i) => forecast(i)), W = (n) => L.wd(n);
    const onT = fc.filter((x) => x <= TARGET_DAY).length, saved = fc.reduce((s, x) => s + BEFORE_DAY - x, 0);
    const open = BLK.filter(isOpen).length, pend = pendingCount();
    return [
      { id: "close", label: f(L.insClose), text: L.insCloseText(onT, W(Math.max(...fc)), saved),
        basis: [[L.insBasis.latest, W(Math.max(...fc))], [L.insBasis.target, W(TARGET_DAY)]] },
      { id: "block", label: f(L.insBlock), text: L.insBlockText(open, pend), basis: [[L.insBasis.open, open], [L.insBasis.pending, pend]] },
    ];
  }

  // ---- Decisions ----
  function decide(id, action, reason) {
    const b = BLK.find((x) => x.id === id), ci = CLIENTS.findIndex((c) => c.id === b.client);
    const before = forecast(ci);
    if (action === "undone") delete dec[id]; else dec[id] = { d: action, reason };
    log.unshift({ at: new Date(), client: b.client, tpl: b.tpl, id, action, reason, before, after: forecast(ci), conf: b.conf });
    rejecting = null;
    refresh();
  }
  function renderStrips() {
    const list = CLIENTS.map((c) => ({ id: c.id, name: tx(c.name) }));
    $("csAllTitle").textContent = ClientStrip.title(lang); $("csOneTitle").textContent = ClientStrip.title(lang);
    $("csAll").innerHTML = ClientStrip.html(list, lang);
    $("csOne").innerHTML = ClientStrip.html([list[cur]], lang, { name: false });
  }
  const refresh = () => { renderStrips(); renderOverview(); renderChecklist(); renderBlockers(); renderLog(); renderResult(); if (ins) ins.render(); };

  function render() {
    const L = t();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.appName} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
    $("steps").innerHTML = L.steps.map((s, i) => `<button class="${i === screen ? "on" : i < screen ? "done" : ""}" data-go="${i}"><i>${i + 1}</i>${s}</button>`).join("");
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", +el.dataset.screen === screen));
    const on = document.querySelector("#steps button.on");
    if (on) { const s = $("steps"); s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }
    renderPickers();
    refresh();
  }

  function exportCsv() {
    const L = T.en;
    const rows = [L.csvHead];
    log.slice().reverse().forEach((e) => {
      const c = CLIENTS.find((q) => q.id === e.client), x = BLK_TPL[e.tpl];
      rows.push([e.at.toISOString().replace("T", " ").slice(0, 19), c.name, x.en.title, L.actions[x.action], e.conf, e.action, e.reason !== undefined ? L.rejectReasons[e.reason] : "", "WD+" + e.before, "WD+" + e.after, L.by]);
    });
    const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "zatvaranje-meseca-odluke.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.lang) { lang = b.dataset.lang; store.set("demo-lang", lang); render(); }
    else if (b.dataset.open !== undefined) { cur = +b.dataset.open; screen = 1; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.go !== undefined) { screen = +b.dataset.go; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.confirm) decide(b.dataset.confirm, "confirmed");
    else if (b.dataset.reject) { rejecting = b.dataset.reject; renderBlockers(); const s = $("rr-" + rejecting); if (s) s.focus(); }
    else if (b.dataset.rejcancel) { const id = rejecting; rejecting = null; renderBlockers(); const r = document.querySelector(`[data-reject="${id}"]`); if (r) r.focus(); }
    else if (b.dataset.rejgo) {
      const s = $("rr-" + b.dataset.rejgo);
      if (!s.value) { s.setAttribute("aria-invalid", "true"); s.focus(); return; }
      decide(b.dataset.rejgo, "rejected", +s.value);
    }
    else if (b.dataset.undo) decide(b.dataset.undo, "undone");
    else if (b.id === "exportBtn") exportCsv();
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-pick]")) { cur = +e.target.value; rejecting = null; renderPickers(); refresh(); }
  });
  document.addEventListener("shell-lang", () => { lang = window.Shell.lang(); render(); });
  window.addEventListener("hashchange", () => { const h = fromHash(); if (h !== null) { screen = h; render(); window.scrollTo(0, 0); } });

  load().catch(() => null).then((x) => {
    ext = x;
    const d = derive(); LINKED = d.linked; BLK = d.blk;
    render();
    ins = window.Insight.mount($("insights"), insightItems);
  });
})();
