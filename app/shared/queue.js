// Confidence bands and bulk approve for AI suggestion queues (#23).
// Bands: high >= 90, medium 70-89, low < 70. Strings are Serbian Latin, shown in Cyrillic like the rest of the demos.
(function () {
  const S = {
    en: { high: "High", med: "Medium", low: "Low", conf: "confidence", pending: "Pending", approved: "Approved", rejected: "Rejected",
      bulk: "Bulk", review: (n) => `Review and confirm ${n}`, confirm: (n) => `Confirm: approve ${n}`, cancel: "Cancel",
      title: (n, noun, total) => `${n} high-confidence ${n === 1 ? noun[0] : noun[1]}, total ${total}`,
      sumTitle: (n, total) => `You are about to approve ${n} ${n === 1 ? "item" : "items"}, total ${total}.`,
      sumNote: "Only high-confidence items are included. Medium and low items stay for one-by-one review. Each item is logged separately and can be undone.",
      bar: "Bulk approve high-confidence items",
      held: (n) => `${n} high-confidence ${n === 1 ? "item" : "items"} held back: flagged, review one by one.`,
      clearTitle: "All clear", clearChecked: (n, a, r) => `Checked: ${n} AI ${n === 1 ? "suggestion" : "suggestions"}, ${a} approved and ${r} rejected by a person. Nothing was posted without one.`,
      clearWhen: (t) => `Cleared at ${t}.`, clearNext: "Next", sample: "Load a sample item", sampleNote: "Adds one invented suggestion so you can try the queue again.",
      clearLog: (n, a, r) => `Queue cleared: all ${n} suggestions decided (${a} approved, ${r} rejected).`, cleared: "All clear" },
    sr: { high: "Visoka", med: "Srednja", low: "Niska", conf: "pouzdanost", pending: "Na čekanju", approved: "Odobreno", rejected: "Odbijeno",
      bulk: "Grupno", review: (n) => `Pregledaj i potvrdi ${n}`, confirm: (n) => `Potvrdi: odobri ${n}`, cancel: "Odustani",
      title: (n, noun, total) => `${n} ${noun[2]} visoke pouzdanosti, ukupno ${total}`,
      sumTitle: (n, total) => `Odobravate stavki: ${n}, ukupno ${total}.`,
      sumNote: "Uključene su samo stavke visoke pouzdanosti. Srednje i niske ostaju za pojedinačnu proveru. Svaka stavka se posebno beleži i može se poništiti.",
      bar: "Grupno odobravanje stavki visoke pouzdanosti",
      held: (n) => `Zadržano stavki visoke pouzdanosti: ${n}. Označene su, pregledajte ih pojedinačno.`,
      clearTitle: "Sve je rešeno", clearChecked: (n, a, r) => `Provereno: AI predloga ${n}, od toga ${a} odobreno i ${r} odbijeno od strane čoveka. Ništa nije knjiženo bez čoveka.`,
      clearWhen: (t) => `Rešeno u ${t}.`, clearNext: "Sledeće", sample: "Učitaj primer stavke", sampleNote: "Dodaje jedan izmišljen predlog da red možete ponovo da probate.",
      clearLog: (n, a, r) => `Red je rešen: svih ${n} predloga ima odluku (${a} odobreno, ${r} odbijeno).`, cleared: "Sve je rešeno" },
  };
  const cyr = (s) => (window.toCyrillic ? window.toCyrillic(s) : s);
  const str = (lang, k, ...a) => { const v = S[lang][k]; const r = typeof v === "function" ? v(...a) : v; return lang === "sr" ? cyr(r) : r; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const band = (c) => (c >= 90 ? "high" : c >= 70 ? "med" : "low");
  const GLYPH = { high: "▲", med: "◆", low: "▼" };

  function chip(conf, lang) {
    const b = band(conf);
    return `<span class="band band-${b}"><i aria-hidden="true">${GLYPH[b]}</i>${esc(str(lang, b))} ${esc(str(lang, "conf"))}</span>`;
  }
  const statusName = (s, lang) => str(lang, s || "pending");
  const change = (before, after, lang) => `${statusName(before, lang)} → ${statusName(after, lang)}`;

  // el: container; o = { lang, noun: [singular, plural, Serbian genitive plural], items: [{ id, label, amount }], total, onConfirm(ids) }
  function bulkBar(el, o) {
    el._q = el._q || { open: false };
    el._q.o = o;
    const render = () => {
      const q = el._q, p = q.o, L = p.lang, k = p.items.length;
      const held = p.held || 0;
      el.hidden = !k && !held && !p.note;
      if (!k && !held && !p.note) { el.innerHTML = ""; q.open = false; return; }
      if (!k) q.open = false;
      el.className = "bulk-bar";
      el.setAttribute("role", "region");
      el.setAttribute("aria-label", str(L, "bar"));
      const head = `<p class="bulk-text"><span class="band band-high"><i aria-hidden="true">${GLYPH.high}</i>${esc(str(L, "high"))}</span> <strong>${esc(str(L, "title", k, p.noun, p.total))}</strong></p>`;
      const sum = q.open
        ? `<div class="bulk-sum" role="group" aria-live="polite"><h4 tabindex="-1">${esc(str(L, "sumTitle", k, p.total))}</h4>` +
          `<ul>${p.items.map((x) => `<li><span>${esc(x.label)}</span><b>${esc(x.amount)}</b></li>`).join("")}</ul>` +
          `<p class="small muted">${esc(str(L, "sumNote"))}</p>` +
          `<div class="bulk-btns"><button class="ok" data-q="confirm">${esc(str(L, "confirm", k))}</button><button class="no" data-q="cancel">${esc(str(L, "cancel"))}</button></div></div>`
        : `<div class="bulk-btns"><button class="ok${p.blocked ? " blocked" : ""}" data-q="open"${p.blocked ? ' aria-disabled="true"' : ""}>${esc(str(L, "review", k))}</button></div>` +
          (p.blocked ? `<p class="why small">${esc(p.blocked)}</p>` : "");
      const note = (held ? `<p class="bulk-held small">${esc(str(L, "held", held))}</p>` : "") + (p.note ? `<p class="bulk-held small">${esc(p.note)}</p>` : "");
      el.innerHTML = (k ? head + sum : "") + note;
    };
    if (!el._q.bound) {
      el._q.bound = true;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-q]"); if (!b) return;
        const q = el._q;
        if (b.dataset.q === "open") { if (q.o.blocked) { if (q.o.onRefuse) q.o.onRefuse(); return; } q.open = true; render(); const h = el.querySelector(".bulk-sum h4"); if (h) h.focus(); }
        else if (b.dataset.q === "cancel") { q.open = false; render(); const r = el.querySelector("[data-q=open]"); if (r) r.focus(); }
        else if (b.dataset.q === "confirm") { q.open = false; q.o.onConfirm(q.o.items.map((x) => x.id)); }
      });
      el.addEventListener("keydown", (e) => { if (e.key === "Escape" && el._q.open) { el._q.open = false; render(); } });
    }
    render();
  }

  // All-clear empty state (#25). o = { lang, show, n, approved, rejected, at, next: { label, go }, onSample }
  function allClear(el, o) {
    el.hidden = !o.show;
    if (!o.show) { el.innerHTML = ""; return; }
    const L = o.lang;
    const t = o.at ? o.at.toLocaleTimeString(L === "sr" ? "sr-Cyrl-RS" : "en-GB", { hour12: false }) : "";
    el.className = "clear-card";
    el.setAttribute("role", "status");
    el.innerHTML = `<h3><span aria-hidden="true">✓</span> ${esc(str(L, "clearTitle"))}</h3>` +
      `<p>${esc(str(L, "clearChecked", o.n, o.approved, o.rejected))} ${t ? esc(str(L, "clearWhen", t)) : ""}</p>` +
      `<p>${esc(str(L, "clearNext"))}: <button type="button" class="link" data-go="${o.next.go}">${esc(o.next.label)}</button></p>` +
      `<div class="bulk-btns"><button type="button" class="no" data-q="sample">${esc(str(L, "sample"))}</button></div><p class="muted small">${esc(str(L, "sampleNote"))}</p>`;
    if (!el._cl) { el._cl = true; el.addEventListener("click", (e) => { if (e.target.closest("button[data-q=sample]")) el._o.onSample(); }); }
    el._o = o;
  }

  // Audit-log line for entries without a suggestion behind them: "clear" (queue reached all clear) or "refused" (role check failed).
  const clock = (d, lang) => d.toLocaleTimeString(lang === "sr" ? "sr-Cyrl-RS" : "en-GB", { hour12: false });
  function sysText(e, lang) {
    if (e.sys === "clear") return str(lang, "clearLog", e.n, e.approved, e.rejected);
    return window.Roles ? window.Roles.refusedText(e, lang) : "";
  }
  function sysLine(e, lang) {
    const refused = e.sys === "refused";
    const label = refused ? (window.Roles ? window.Roles.str(lang, "refused") : "") : str(lang, "cleared");
    return `<li class="sys"><time class="mono">${esc(clock(e.at, lang))}</time><span class="tag ${refused ? "rejected" : "approved"}">${esc(label)}</span><span class="aud-what">${esc(sysText(e, lang))}</span></li>`;
  }

  window.Queue = { band, chip, change, statusName, str, bulkBar, allClear, sysLine, sysText };
})();
