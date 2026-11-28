// "About these topics" info panel (#28): native <dialog> with a vertical topic menu and plain-language explainers.
// Loaded by shell.js. Serbian is written in Latin script and shown in Cyrillic via window.toCyrillic.
(function () {
  const src = document.currentScript && document.currentScript.src;
  const root = src ? src.replace(/shared\/topics\.js.*$/, "") : "/";
  const SEC = {
    en: { what: "What it is", auto: "What gets automated", value: "Value of automating it", ai: "How AI is used", open: "Open the demo", who: "Who does what", process: "Process", title: "About these topics", close: "Close", menu: "Topics" },
    sr: { what: "Šta je to", auto: "Šta se automatizuje", value: "Vrednost automatizacije", ai: "Kako se koristi AI", open: "Otvori demo", who: "Ko šta radi", process: "Proces", title: "O ovim temama", close: "Zatvori", menu: "Teme" },
  };
  const AI_COMMON = {
    en: "AI only suggests, and shows how sure it is (a confidence level). A person approves or rejects every suggestion, and each decision is written to the audit log.",
    sr: "AI samo predlaže i pokazuje koliko je siguran (nivo pouzdanosti). Čovek odobrava ili odbija svaki predlog, a svaka odluka se upisuje u evidenciju izmena.",
  };
  // Each topic: seg = page folder it belongs to; sections hold arrays of strings per language.
  const TOPICS = [
    { id: "supplier-invoices", seg: "supplier-invoices", href: "supplier-invoices/",
      t: { en: "Supplier invoices", sr: "Ulazne fakture" },
      what: { en: ["Every supplier sends invoices, and someone has to read them, check them against the order and enter them in the books. A clerk usually does this by hand.", "It matters because an invoice that is late can cost a discount or a penalty, and one that is wrong can mean paying twice or paying too much."],
        sr: ["Svaki dobavljač šalje fakture, a neko mora da ih pročita, uporedi sa narudžbinom i unese u knjige. Obično to ručno radi referent.", "Važno je jer faktura koja kasni može da košta popust ili kaznu, a pogrešna faktura može da znači dvostruko plaćanje ili preplatu."] },
      auto: { en: ["Software: reads e-invoices straight from the state system (SEF), reads PDFs and scans, and checks each one against the order and the VAT rate.", "Person: decides the unclear cases, such as an amount that differs from the order, and releases the payment."],
        sr: ["Softver: čita e-fakture direktno iz državnog sistema (SEF), čita PDF-ove i skenove i proverava svaku prema narudžbini i stopi PDV-a.", "Čovek: odlučuje o nejasnim slučajevima, na primer kada se iznos razlikuje od narudžbine, i pušta plaćanje."] },
      value: { en: ["Entering an invoice by hand takes about 6 minutes; checking an automatic one takes about half a minute. For a firm with about 120 hours of invoice work a month, most of that time comes back.", "Fewer typing mistakes, and problems such as a wrong quantity show up the day the invoice arrives, not at month-end."],
        sr: ["Ručni unos fakture traje oko 6 minuta, a provera automatske oko pola minuta. Kod kancelarije sa oko 120 sati rada na fakturama mesečno, najveći deo tog vremena se vraća.", "Manje grešaka pri kucanju, a problemi poput pogrešne količine se vide istog dana kad faktura stigne, a ne na kraju meseca."] } },
    { id: "bank-reconciliation", seg: "bank-reconciliation", href: "bank-reconciliation/",
      t: { en: "Bank reconciliation", sr: "Usklađivanje izvoda" },
      what: { en: ["Each day the bank statement is compared with what the books say: which payment belongs to which invoice. Whoever does it ticks lines off one by one.", "It matters because a missed or double payment stays hidden until someone compares the two, and by then the month may already be closed."],
        sr: ["Svakog dana se bankovni izvod poredi sa onim što piše u knjigama: koja uplata pripada kojoj fakturi. Ko to radi, štriklira stavku po stavku.", "Važno je jer propuštena ili dupla uplata ostaju skrivene dok neko ne uporedi oba spiska, a tada je mesec možda već zatvoren."] },
      auto: { en: ["Software: matches the clear lines by reference and amount, and lists what is left over.", "Person: looks at the leftovers and decides, for example a payment that covers two invoices."],
        sr: ["Softver: uparuje jasne stavke po pozivu na broj i iznosu i izlistava ono što ostane.", "Čovek: pregleda ostatak i odlučuje, na primer o uplati koja pokriva dve fakture."] },
      value: { en: ["By hand, one statement with 42 lines takes about 2 hours 48 minutes, per client, every day. Automatic matching leaves only the odd lines for a person.", "Unmatched money is flagged the same morning, so errors are caught early and the month-end close is calmer."],
        sr: ["Ručno, jedan izvod sa 42 stavke traje oko 2 sata i 48 minuta, po klijentu, svakog dana. Automatsko uparivanje ostavlja čoveku samo retke stavke.", "Neuparen novac se označi isto jutro, pa se greške hvataju rano, a zatvaranje meseca je mirnije."] } },
    { id: "vat-readiness", seg: "vat-readiness", href: "vat-readiness/",
      t: { en: "VAT readiness (PDV)", sr: "Spremnost PDV prijave" },
      what: { en: ["VAT (PDV in Serbia) is the sales tax the firm collects and pays on. Each month the return must be filed by the 15th, and its figures must match the invoices.", "If the return is late or wrong, the tax office can charge a penalty, and a wrong deduction can be refused."],
        sr: ["PDV je porez na promet koji firma obračunava i plaća. Svakog meseca prijava mora da se preda do 15. i njeni iznosi moraju da se slažu sa fakturama.", "Ako je prijava zakasnila ili je pogrešna, poreska uprava može da naplati kaznu, a pogrešan odbitak može da bude odbijen."] },
      auto: { en: ["Software: compares the books with the return figures, lists each difference, and prepares a draft of the return.", "Person: the accountant decides each difference and files the return."],
        sr: ["Softver: poredi knjige sa iznosima u prijavi, izlistava svaku razliku i priprema nacrt prijave.", "Čovek: računovođa odlučuje o svakoj razlici i podnosi prijavu."] },
      value: { en: ["Doing it by hand takes about 2.5 minutes per invoice. With the differences already found, the time goes to decisions, not searching.", "You see weeks ahead which clients are ready and which are not, instead of finding out on the 14th."],
        sr: ["Ručno je to oko 2,5 minuta po fakturi. Kad su razlike već pronađene, vreme ide na odluke, a ne na traženje.", "Nedeljama unapred se vidi koji klijenti su spremni, a koji nisu, umesto da se to otkrije 14. u mesecu."] } },
    { id: "month-end-close", seg: "month-end-close", href: "month-end-close/",
      t: { en: "Month-end close", sr: "Zatvaranje meseca" },
      what: { en: ["At the end of each month the books must be closed: every bank line matched, every invoice posted, VAT checked. A tracker shows, per client, which tasks are done and what is stuck.", "It matters because one open blocker delays the whole close, and reports and tax figures wait for it."],
        sr: ["Na kraju svakog meseca knjige moraju da se zatvore: svaka stavka izvoda uparena, svaka faktura proknjižena, PDV proveren. Praćenje po klijentu pokazuje koji zadaci su gotovi i šta zastaje.", "Važno je jer jedna otvorena prepreka odlaže celo zatvaranje, a izveštaji i porezi čekaju na njega."] },
      auto: { en: ["Software: pulls task status from the other demos, lists the open blockers and forecasts the working day the month will close.", "Person: decides how to clear each blocker and confirms the close."],
        sr: ["Softver: preuzima status zadataka iz drugih demoa, izlistava otvorene prepreke i predviđa radni dan zatvaranja meseca.", "Čovek: odlučuje kako se otklanja svaka prepreka i potvrđuje zatvaranje."] },
      value: { en: ["Before automation the close ran to working day 9; the target is working day 5. Blockers are seen on day one, not on the last day.", "The team spends the days on decisions, not on chasing status."],
        sr: ["Pre automatizacije zatvaranje je trajalo do 9. radnog dana, a cilj je 5. Prepreke se vide prvog dana, a ne poslednjeg.", "Tim troši dane na odluke, a ne na jurenje statusa."] } },
    { id: "journal-entry-testing", seg: "journal-entry-testing", href: "journal-entry-testing/",
      t: { en: "Journal entry testing", sr: "Testiranje knjiženja" },
      what: { en: ["Before the audit, the finance team checks every entry of the journal against a few rules, such as round amounts, weekend postings or missing approval.", "It matters because the auditor will ask about unusual entries, and it is better to find and explain them first. The audit itself stays independent."],
        sr: ["Pre revizije finansijski tim proverava svako knjiženje u dnevniku prema nekoliko pravila, na primer okrugli iznosi, knjiženja vikendom ili odsustvo odobrenja.", "Važno je jer će revizor pitati za neobična knjiženja, a bolje je da ih tim prvi nađe i objasni. Sama revizija ostaje nezavisna."] },
      auto: { en: ["Software: runs the rules on every entry and AI adds a risk score to each flag.", "Person: reviews each flag and approves or rejects any correction."],
        sr: ["Softver: pokreće pravila nad svakim knjiženjem, a AI dodaje ocenu rizika svakoj oznaci.", "Čovek: pregleda svaku oznaku i odobrava ili odbija ispravku."] },
      value: { en: ["Testing a sample by hand misses most entries. Testing all of them takes minutes, and the person only looks at the flags.", "Findings arrive before the audit, not during it."],
        sr: ["Ručno testiranje uzorka propušta većinu knjiženja. Testiranje svih traje minute, a čovek gleda samo oznake.", "Nalazi stižu pre revizije, a ne tokom nje."] } },
    { id: "expense-checks", seg: "expense-checks", href: "expense-checks/",
      t: { en: "Expense report checks", sr: "Provera izveštaja o troškovima" },
      what: { en: ["Employees travel for work and claim back the costs on a travel order (putni nalog): a daily allowance (dnevnica), mileage for a private car, hotel, meals and receipts. Someone has to check each line before it is paid.", "It matters because an allowance above the tax-free limit, a missing receipt or a private purchase slipped into a claim creates tax and audit problems later. This is about employees' own claims, not about invoices from suppliers."],
        sr: ["Zaposleni putuju službeno i traže povraćaj troškova putnim nalogom: dnevnica, kilometraža privatnim automobilom, hotel, obroci i računi. Neko mora da proveri svaku stavku pre isplate.", "Važno je jer dnevnica iznad neoporezivog limita, račun koji nedostaje ili privatna kupovina u zahtevu kasnije prave poreske probleme i probleme u reviziji. Ovde su zahtevi zaposlenih, a ne fakture dobavljača."] },
      auto: { en: ["Software: checks every line against six rules (allowance limit, mileage rate, receipt dates, missing receipts, duplicates, the client's policy limits). AI only flags purchases that look private or unclear, with a reason and a confidence.", "Person: the approver returns a line, accepts it with a reason, or confirms the AI suggestion. Every decision is logged."],
        sr: ["Softver: proverava svaku stavku prema šest pravila (limit dnevnica, cena kilometra, datumi računa, računi koji nedostaju, duplikati, limiti politike klijenta). AI samo označava kupovine koje izgledaju privatno ili nejasno, uz razlog i pouzdanost.", "Čovek: odobravalac vraća stavku, prihvata je uz razlog ili potvrđuje AI predlog. Svaka odluka se beleži."] },
      value: { en: ["By hand a travel order takes about 12 minutes to check. Here it is about 1 minute plus 2.5 minutes for each flag, so most of the time comes back every month, per client.", "Mistakes are found before the payment, not during the audit."],
        sr: ["Ručno provera jednog putnog naloga traje oko 12 minuta. Ovde je to oko 1 minut plus 2,5 minuta po oznaci, pa se većina vremena vraća svakog meseca, po klijentu.", "Greške se hvataju pre isplate, a ne tokom revizije."] } },
    { id: "cfo-dashboard", seg: "cfo-dashboard", href: "cfo-dashboard/",
      t: { en: "CFO dashboard", sr: "Dashboard za CFO" },
      what: { en: ["A monthly management view per client: the main figures against budget and against last month, with a traffic light for each.", "It matters because the owner needs to see in minutes what changed and why, without reading the whole ledger."],
        sr: ["Mesečni pregled za upravu po klijentu: glavni iznosi prema budžetu i prema prošlom mesecu, sa semaforom za svaki.", "Važno je jer vlasnik želi za nekoliko minuta da vidi šta se promenilo i zašto, bez čitanja cele glavne knjige."] },
      auto: { en: ["Software: compares the figures and AI drafts a comment for each large variance.", "Person: the accountant accepts, edits or rejects each comment before the pack goes to the owner."],
        sr: ["Softver: poredi iznose, a AI piše nacrt komentara za svako veliko odstupanje.", "Čovek: računovođa prihvata, menja ili odbija svaki komentar pre nego što paket ode vlasniku."] },
      value: { en: ["Writing the variance notes by hand is the slow part of the monthly pack. A draft that is only checked saves hours each month.", "Owners see the numbers and the reasons on one page."],
        sr: ["Ručno pisanje beleški o odstupanjima je spori deo mesečnog paketa. Nacrt koji se samo proverava štedi sate svakog meseca.", "Vlasnici vide brojke i razloge na jednoj strani."] } },
    { id: "automation-map", seg: "automation-map", href: "automation-map/",
      t: { en: "Automation map", sr: "Mapa automatizacije" },
      what: { en: ["A short list of every finance routine in the firm, with a rough score for how much time it takes, how often it goes wrong and how ready its data is.", "It matters because the budget is limited. Starting with the wrong process wastes months."],
        sr: ["Kratak spisak svih finansijskih rutina u kancelariji, sa okvirnom ocenom koliko vremena troše, koliko često greše i koliko su im podaci spremni.", "Važno je jer je budžet ograničen. Početak sa pogrešnim procesom troši mesece."] },
      auto: { en: ["Software: ranks the processes by benefit against effort.", "Person: chooses which to build first, based on the firm's own priorities."],
        sr: ["Softver: rangira procese po koristi u odnosu na trud.", "Čovek: bira šta se gradi prvo, prema prioritetima kancelarije."] },
      value: { en: ["In the demo, supplier invoices (about 120 hours a month), bank reconciliation (about 80) and VAT (about 50) come first, because they combine many hours with errors and good data.", "You spend money where it returns the most."],
        sr: ["U demou su ulazne fakture (oko 120 sati mesečno), usklađivanje izvoda (oko 80) i PDV (oko 50) na prvom mestu, jer spajaju mnogo sati, greške i dobre podatke.", "Novac se troši tamo gde se najviše vraća."] } },
    { id: "roles", seg: "roles", href: "roles/",
      t: { en: "Roles and approval limits", sr: "Uloge i limiti odobravanja" },
      what: { en: ["Who in the firm may enter, approve or export what. For example, one person may release payments only up to a set amount.", "It matters because without clear limits one mistake, or one bad actor, can move a lot of money."],
        sr: ["Ko u kancelariji sme da unese, odobri ili izveze šta. Na primer, jedna osoba sme da pusti plaćanja samo do određenog iznosa.", "Važno je jer bez jasnih limita jedna greška, ili jedna loša namera, može da pomeri mnogo novca."] },
      auto: { en: ["Software: blocks an action the role is not allowed to do, and says why. Above the limit it asks for a second approver.", "Person: the owner decides the roles and the limits."],
        sr: ["Softver: blokira radnju koju uloga ne sme da radi i kaže zašto. Iznad limita traži drugog odobravaoca.", "Čovek: vlasnik određuje uloge i limite."] },
      value: { en: ["In the demo the limit is 200,000 RSD per payment. Checking it takes no time at all and nobody has to remember it.", "Risky payments get a second pair of eyes before the money leaves."],
        sr: ["U demou je limit 200.000 RSD po plaćanju. Provera ne oduzima vreme i niko ne mora da pamti limit.", "Rizična plaćanja dobijaju drugi par očiju pre nego što novac ode."] } },
    { id: "overview", seg: "", href: "automation-map/",
      t: { en: "The whole picture", sr: "Celina" },
      what: { en: ["The demos fit into five areas of a finance office: payables, cash and bank, tax, close and controlling. The diagram shows who uses each one and where AI helps.", "AI is always a helper on the side: it suggests, and a person decides."],
        sr: ["Demoi se uklapaju u pet oblasti finansijske kancelarije: obaveze prema dobavljačima, novac i banka, porezi, zatvaranje i kontroling. Dijagram pokazuje ko šta koristi i gde AI pomaže.", "AI je uvek pomoćnik sa strane: predlaže, a čovek odlučuje."] } },
    { id: "ai", seg: "", href: "supplier-invoices/",
      t: { en: "How AI is used here", sr: "Kako se ovde koristi AI" },
      what: { en: ["AI is a helper that reads documents and spots patterns. In these demos it reads invoices and scans, proposes a match or a fix, and explains its reason in a sentence.", "It is not a decision maker. It can be wrong, which is why a person stays in charge."],
        sr: ["AI je pomoćnik koji čita dokumenta i uočava obrasce. U ovim demoima čita fakture i skenove, predlaže uparivanje ili ispravku i objašnjava razlog u jednoj rečenici.", "On ne odlučuje. Može da pogreši, zato čovek ostaje odgovoran."] },
      auto: { en: ["AI: reads, suggests, gives a confidence level such as 92%, and flags anything under 70% for a closer look.", "Person: approves or rejects. AI never posts, pays or files anything by itself."],
        sr: ["AI: čita, predlaže, daje nivo pouzdanosti, na primer 92%, i označava sve ispod 70% za pažljiviju proveru.", "Čovek: odobrava ili odbija. AI nikad sam ne knjiži, ne plaća i ne podnosi ništa."] },
      value: { en: ["It handles the unclear cases that plain rules cannot, so a person reviews a suggestion in about 2 to 3 minutes instead of working it out from scratch in 8.", "Because every decision is logged, the firm can show an auditor who approved what, and why."],
        sr: ["Rešava nejasne slučajeve koje obična pravila ne mogu, pa čovek pregleda predlog za oko 2 do 3 minuta umesto da ga rešava ispočetka za 8.", "Pošto se svaka odluka beleži, kancelarija može da pokaže revizoru ko je šta odobrio i zašto."] } },
  ];

  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } } };
  const lang = () => (window.Shell ? window.Shell.lang() : store.get("demo-lang") === "sr" ? "sr" : "en");
  const tx = (s) => (lang() === "sr" && window.toCyrillic ? window.toCyrillic(s) : s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const seg = location.pathname.split("/").filter(Boolean).filter((s) => s !== "index.html")[0] || "";
  const forPage = () => (TOPICS.find((t) => t.seg && t.seg === seg) || TOPICS[0]).id;

  let dlg = null, cur = null, opener = null;
  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "tp-dialog";
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-modal", "true");
    dlg.setAttribute("aria-labelledby", "tpTitle");
    dlg.addEventListener("keydown", trap);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); dlg.close(); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", onClose);
    document.body.appendChild(dlg);
  }
  // WAI-ARIA modal dialog: Tab / Shift+Tab stay inside, Esc closes, focus returns to the info button, the page behind is inert.
  const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input, select, textarea, summary';
  function trap(e) {
    if (e.key !== "Tab") return;
    const f = [...dlg.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || !dlg.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !dlg.contains(a))) { e.preventDefault(); first.focus(); }
  }
  const behind = () => [...document.body.children].filter((n) => n !== dlg && n.nodeName !== "SCRIPT");
  function draw() {
    const l = lang(), S = SEC[l], t = TOPICS.find((x) => x.id === cur) || TOPICS[0];
    const li = (a) => `<ul>${a.map((s) => `<li>${esc(tx(s))}</li>`).join("")}</ul>`;
    const ps = (a) => a.map((s) => `<p>${esc(tx(s))}</p>`).join("");
    dlg.setAttribute("lang", l === "sr" ? "sr-Cyrl" : "en");
    const lb = (k, txt, aria, hl) => `<button type="button" data-lang="${k}" lang="${hl}" aria-label="${aria}" aria-pressed="${l === k}"${l === k ? ' class="on"' : ""}>${window.Shell && window.Shell.flag ? window.Shell.flag(k) : ""}<span>${txt}</span></button>`;
    const langSw = `<div class="shell-lang tp-lang" role="group" aria-label="Language">${lb("en", "EN", "EN English", "en")}${lb("sr", "SR", "SR Српски", "sr-Cyrl")}</div>`;
    dlg.innerHTML = `<div class="tp-head"><h2 id="tpTitle">${esc(tx(S.title))}</h2><div class="tp-tools">${langSw}<button type="button" class="tp-close" data-tp-close aria-label="${esc(tx(S.close))}">✕</button></div></div>` +
      `<div class="tp-body"><nav class="tp-menu" aria-label="${esc(tx(S.menu))}">${TOPICS.map((x) => `<button type="button" data-tp="${x.id}"${x.id === t.id ? ' class="on" aria-current="true"' : ""}>${esc(tx(x.t[l]))}</button>`).join("")}</nav>` +
      `<article class="tp-content" tabindex="-1"><h3>${esc(tx(t.t[l]))}</h3>` +
      `<section><h4>${esc(tx(S.what))}</h4>${ps(t.what[l])}</section>` +
      (window.UseCase && window.UseCase.has(t.id) ? `<section><h4>${esc(tx(S.who))}</h4>${window.UseCase.svg(t.id, l, tx)}</section>` : "") +
      (window.UseCase && window.UseCase.hasProcess && window.UseCase.hasProcess(t.id) ? `<section><h4>${esc(tx(S.process))}</h4>${window.UseCase.process(t.id, l, tx)}</section>` : "") +
      (t.auto ? `<section><h4>${esc(tx(S.auto))}</h4>${li(t.auto[l])}</section>` : "") +
      (t.value ? `<section><h4>${esc(tx(S.value))}</h4>${ps(t.value[l])}</section>` : "") +
      `<section><h4>${esc(tx(S.ai))}</h4><p>${esc(tx(AI_COMMON[l]))}</p></section>` +
      `<a class="tp-open" href="${root}${t.href}">${esc(tx(S.open))} →</a></article></div>`;
    const on = dlg.querySelector(".tp-menu .on");
    if (on) { const m = dlg.querySelector(".tp-menu"); m.scrollLeft = Math.max(0, on.offsetLeft - 12); }
  }
  function show(id) {
    if (!dlg) build();
    cur = TOPICS.some((t) => t.id === id) ? id : forPage();
    draw();
    if (!dlg.open) {
      document.documentElement.classList.add("tp-lock");
      if (!opener || !document.contains(opener)) opener = document.querySelector(".shell-bar .shell-info") || document.querySelector("[data-topics]");
      behind().forEach((n) => n.setAttribute("inert", ""));
      dlg.showModal();
      const first = dlg.querySelector(FOCUSABLE);
      if (first) first.focus();
    }
    try { history.replaceState(null, "", "#topics/" + cur); } catch { /* ignore */ }
  }
  function onClose() {
    document.documentElement.classList.remove("tp-lock");
    behind().forEach((n) => n.removeAttribute("inert"));
    if (/^#topics\//.test(location.hash)) { try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ } }
    const back = opener && document.contains(opener) ? opener : document.querySelector(".shell-bar .shell-info");
    if (back) back.focus();
  }
  function fromHash() { const m = /^#topics\/([\w-]+)/.exec(location.hash); if (m) show(m[1]); }

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-topics], [data-tp], [data-tp-close]");
    if (!t) return;
    if (t.matches("[data-tp-close]")) dlg.close();
    else if (t.dataset.tp) { show(t.dataset.tp); const b = dlg.querySelector(`[data-tp="${t.dataset.tp}"]`); if (b) b.focus(); }
    else { opener = t; show(forPage()); }
  });
  document.addEventListener("shell-lang", () => {
    if (!dlg || !dlg.open) return;
    const d = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset : {};
    draw();
    const b = d.tp ? dlg.querySelector(`[data-tp="${d.tp}"]`) : d.lang ? dlg.querySelector(`.tp-lang [data-lang="${d.lang}"]`) : null;
    if (b) b.focus();
  });
  document.addEventListener("diagrams-ready", () => { if (dlg && dlg.open) draw(); });
  window.addEventListener("hashchange", fromHash);
  window.Topics = { open: show };
  fromHash();
})();
