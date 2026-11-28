// Per-client status strip. All data is invented; the client firms are the same six as in the month-end close demo.
// Serbian strings are written in Latin script and shown in Cyrillic (shared/cyrillic.js).
(function () {
  const TXT = {
    en: { title: "Client work this month", lead: "Status, hours against budget and who is responsible, per client.",
      st: { prog: "In progress", review: "In review", wait: "Waiting for client", done: "Done" },
      near: "Near budget", over: (h) => `Over budget by ${h} h`, h: "h", budget: "of budget", assignee: "Assignee" },
    sr: { title: "Rad po klijentima u ovom mesecu", lead: "Status, sati u odnosu na budžet i ko je zadužen, po klijentu.",
      st: { prog: "U toku", review: "Na pregledu", wait: "Čeka klijenta", done: "Završeno" },
      near: "Blizu budžeta", over: (h) => `Preko budžeta za ${h} ч`, h: "ч", budget: "budžeta", assignee: "Zadužen" },
  };
  // status, budget hours, actual hours, assignee (initials + name). Invented.
  const DATA = {
    c1: { st: "prog", budget: 40, actual: 32, who: "Ana Petrović" },
    c2: { st: "review", budget: 36, actual: 34, who: "Marko Ilić" },
    c3: { st: "wait", budget: 24, actual: 27, who: "Jelena Savić" },
    c4: { st: "done", budget: 30, actual: 22, who: "Ana Petrović" },
    c5: { st: "prog", budget: 48, actual: 31, who: "Marko Ilić" },
    c6: { st: "review", budget: 20, actual: 20, who: "Jelena Savić" },
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cy = (lang, s) => (lang === "sr" && window.toCyrillic ? window.toCyrillic(s) : s);
  const initials = (n) => n.split(" ").map((w) => w[0]).join("");

  // clients: [{id, name}] already translated for display. Returns an <ul> string; opts.name false hides the client name.
  function html(clients, lang, opts) {
    const L = TXT[lang] || TXT.en, o = opts || {};
    const items = clients.filter((c) => DATA[c.id]).map((c) => {
      const d = DATA[c.id], pct = (d.actual / d.budget) * 100;
      const state = pct > 100 ? "over" : pct >= 90 ? "near" : "";
      const flag = state === "over" ? L.over(d.actual - d.budget) : state === "near" ? L.near : "";
      const who = cy(lang, d.who), ini = cy(lang, initials(d.who));
      return `<li class="cs ${state}">${o.name === false ? "" : `<span class="cs-name">${esc(c.name)}</span>`}` +
        `<span class="cs-chip">${esc(cy(lang, L.st[d.st]))}</span>` +
        `<div class="cs-hours"><div class="cs-line"><span class="cs-num">${d.actual} / ${d.budget} ${L.h}</span>` +
        `<span>${Math.round(pct)}% ${esc(cy(lang, L.budget))}</span>${flag ? `<span class="cs-flag">${esc(cy(lang, flag))}</span>` : ""}</div>` +
        `<span class="cs-bar" aria-hidden="true"><span style="width:${Math.min(100, Math.round(pct))}%"></span></span></div>` +
        `<div class="cs-who"><span class="cs-av" aria-hidden="true">${esc(ini)}</span><span>${esc(who)}</span></div></li>`;
    });
    return `<ul class="cs-list">${items.join("")}</ul>`;
  }
  window.ClientStrip = { html, title: (lang) => cy(lang, (TXT[lang] || TXT.en).title), lead: (lang) => cy(lang, (TXT[lang] || TXT.en).lead) };
})();
