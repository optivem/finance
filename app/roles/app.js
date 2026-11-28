(function () {
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } } };
  let lang = store.get("demo-lang") === "sr" ? "sr" : "en";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const T = {
    en: { title: "Roles and approval limits", lead: "Who may do what in the finance demos. The roles and the limit are invented, and the AI assistant has no approval right at all.",
      note: "The role you pick is kept in this browser only. Supplier invoices and bank reconciliation read it, so you can see what each role can and cannot do.",
      helpSum: "How to read this page", matrixTitle: "Roles by action",
      help: ["Each row is a role, each column an action. A tick means the role may do it; a cross means it may not.",
        "Approving a payment has a limit per payment. Above it a second approver must also sign.",
        "Use Try it as, then open a demo: buttons the role may not use are greyed out with the reason beside them, and every refused attempt is written to the audit log.",
        "The AI assistant only suggests. It never approves, so every suggestion waits for a person."],
      open: "Open supplier invoices", open2: "Open bank reconciliation",
      aiNote: "The AI assistant holds no approval right. It proposes entries and matches; a person with the right role decides." },
    sr: { title: "Uloge i limiti odobravanja", lead: "Ko sme šta da radi u finansijskim demo prikazima. Uloge i limit su izmišljeni, a AI asistent uopšte nema pravo odobravanja.",
      note: "Uloga koju izaberete čuva se samo u ovom pregledaču. Ulazne fakture i usklađivanje izvoda je čitaju, pa vidite šta koja uloga sme, a šta ne.",
      helpSum: "Kako se čita ova stranica", matrixTitle: "Uloge po radnjama",
      help: ["Svaki red je uloga, svaka kolona radnja. Kvačica znači da uloga sme, a iks da ne sme.",
        "Odobravanje plaćanja ima limit po plaćanju. Iznad njega mora da potpiše i drugi odobravalac.",
        "Izaberite Probajte kao, pa otvorite demo: dugmad koju uloga ne sme da koristi je zasivljena, a razlog je pored nje, i svaki odbijeni pokušaj upisuje se u evidenciju odluka.",
        "AI asistent samo predlaže. Nikad ne odobrava, pa svaki predlog čeka čoveka."],
      open: "Otvori ulazne fakture", open2: "Otvori usklađivanje izvoda",
      aiNote: "AI asistent nema pravo odobravanja. Predlaže knjiženja i uparivanja, a odlučuje čovek sa odgovarajućom ulogom." },
  };
  const tx = (s) => (lang === "sr" ? toCyrillic(s) : s);
  const ACTS = ["post", "approve", "vat", "export"];
  const yn = (c) => `<span class="yn ${c.ok ? "y" : "n"}"><span aria-hidden="true">${c.ok ? "✓" : "✕"}</span>${esc(c.text)}</span>${c.sub ? `<small>${esc(c.sub)}</small>` : ""}`;

  function render() {
    const L = T[lang], R = window.Roles, cur = R.get();
    document.documentElement.lang = lang === "sr" ? "sr-Cyrl" : "en";
    $("title").textContent = tx(L.title); $("lead").textContent = tx(L.lead); $("tryNote").textContent = tx(L.note);
    document.title = tx(L.title) + " · demo";
    $("helpSum").textContent = tx(L.helpSum); $("matrixTitle").textContent = tx(L.matrixTitle); $("aiNote").textContent = tx(L.aiNote);
    $("helpBody").innerHTML = `<ul>${L.help.map((h) => `<li>${esc(tx(h))}</li>`).join("")}</ul>` +
      `<a href="../supplier-invoices/#step-4">${esc(tx(L.open))}</a><br><a href="../bank-reconciliation/#step-4">${esc(tx(L.open2))}</a>`;
    R.switcher($("trySwitch"), lang, render);
    const rows = R.ALL.map((r) => ({ r, cells: ACTS.map((a) => R.cell(r, a, lang)) }));
    $("matrix").innerHTML =
      `<table class="matrix-t"><thead><tr><th>${esc(R.str(lang, "role"))}</th>${ACTS.map((a) => `<th>${esc(R.act(a, lang))}</th>`).join("")}</tr></thead><tbody>` +
      rows.map(({ r, cells }) => `<tr class="${r === cur ? "cur" : ""}${r === "ai" ? " ai" : ""}"><th scope="row">${esc(R.name(r, lang))}<small>${esc(R.desc(r, lang))}</small></th>${cells.map((c) => `<td>${yn(c)}</td>`).join("")}</tr>`).join("") +
      `</tbody></table><div class="cards">` +
      rows.map(({ r, cells }) => `<article class="rcard ${r === cur ? "cur" : ""}${r === "ai" ? " ai" : ""}"><h3>${esc(R.name(r, lang))}</h3><p>${esc(R.desc(r, lang))}</p><dl>` +
        ACTS.map((a, i) => `<dt>${esc(R.act(a, lang))}</dt><dd>${yn(cells[i])}</dd>`).join("") + `</dl></article>`).join("") + `</div>`;
  }
  document.addEventListener("shell-lang", (e) => { lang = e.detail; render(); });
  render();
})();
