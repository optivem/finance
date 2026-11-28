// Shared "Data protection" panel. Usage: <div id="privacy" data-fields="name,iban,pib"></div>
// and <script src="../shared/privacy.js"></script> after shell.js. Re-renders on language change.
(function () {
  const TXT = {
    en: {
      title: "Data protection: what the AI sees",
      leaves: "What leaves the firm", leavesText: "Only pseudonymised fields go to the AI step. Source documents, bank files and ledgers stay in the firm's systems.",
      masked: "Masked before the AI step",
      where: "Where it runs", whereText: "In the firm's own cloud tenant in the EU. AI inputs are not kept and are not used for training.",
      retention: "Retention", retentionText: "The decision log is kept for the statutory retention period, then deleted.",
      access: "Who can see the decision log", accessText: "The client lead and the reviewer. The client gets an export on request.",
      rule: "The AI never posts. Every posting is approved by a person and logged.",
      f: { name: "Names of people and companies → a code", iban: "Account numbers (IBAN) → last 4 digits only", pib: "Tax IDs (PIB, JMBG) → a code", email: "Email addresses → removed", address: "Addresses → city only", salary: "Amounts per person → ranges" },
    },
    sr: {
      title: "Zaštita podataka: šta AI vidi",
      leaves: "Šta napušta kancelariju", leavesText: "AI koraku idu samo pseudonimizovana polja. Izvorni dokumenti, izvodi i knjige ostaju u sistemima kancelarije.",
      masked: "Maskirano pre AI koraka",
      where: "Gde se obrađuje", whereText: "U sopstvenom cloud okruženju kancelarije u EU. AI ulazi se ne čuvaju i ne koriste za obuku.",
      retention: "Čuvanje", retentionText: "Dnevnik odluka se čuva u zakonskom roku, zatim se briše.",
      access: "Ko vidi dnevnik odluka", accessText: "Odgovorni za klijenta i kontrolor. Klijent dobija izvoz na zahtev.",
      rule: "AI nikad ne knjiži. Svako knjiženje odobrava čovek i ono se beleži.",
      f: { name: "Imena osoba i firmi → šifra", iban: "Brojevi računa (IBAN) → samo poslednje 4 cifre", pib: "Poreski identifikatori (PIB, JMBG) → šifra", email: "Email adrese → uklonjene", address: "Adrese → samo grad", salary: "Iznosi po osobi → rasponi" },
    },
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function render() {
    const lang = window.Shell ? window.Shell.lang() : "en";
    const L = TXT[lang], t = (s) => esc(lang === "sr" && window.toCyrillic ? window.toCyrillic(s) : s);
    document.querySelectorAll("[data-privacy], #privacy").forEach((el) => {
      const keys = (el.dataset.fields || "name,iban,pib").split(",").map((k) => k.trim()).filter((k) => L.f[k]);
      const open = el.querySelector("details") ? el.querySelector("details").open : false;
      el.innerHTML = `<details class="privacy"${open ? " open" : ""}><summary>${t(L.title)}</summary><div class="privacy-body">` +
        `<dl class="privacy-list">` +
        `<div><dt>${t(L.leaves)}</dt><dd>${t(L.leavesText)}</dd></div>` +
        `<div><dt>${t(L.masked)}</dt><dd><ul>${keys.map((k) => `<li>${t(L.f[k])}</li>`).join("")}</ul></dd></div>` +
        `<div><dt>${t(L.where)}</dt><dd>${t(L.whereText)}</dd></div>` +
        `<div><dt>${t(L.retention)}</dt><dd>${t(L.retentionText)}</dd></div>` +
        `<div><dt>${t(L.access)}</dt><dd>${t(L.accessText)}</dd></div>` +
        `</dl><p class="privacy-rule">${t(L.rule)}</p></div></details>`;
    });
  }
  document.addEventListener("shell-lang", render);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
