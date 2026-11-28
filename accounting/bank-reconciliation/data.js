// All data is invented for demonstration purposes.

const T = {
  sr: {
    appName: "Usklađivanje izvoda",
    appSub: "Demo automatizacije finansijskih procesa",
    s0Title: "Izvodi po klijentima",
    s0Lead: "Kancelarija vodi knjige za više klijenata. Svakog jutra stižu izvodi, a svaki ima rok do kog mora biti usklađen pre zatvaranja meseca i PDV prijave.",
    clientsTitle: "Izvodi za usklađivanje, 27.11.2026",
    kClients: "Klijenata", kStatements: "Izvoda", kOpen: "Stavki za pregled", kDue: "Najbliži rok",
    cCols: { client: "Klijent", bank: "Banka", stmt: "Izvod", tx: "Transakcija", status: "Status", open: "Za pregled", due: "Rok" },
    st: { done: "Završeno", review: "U pregledu", ready: "Spremno za pokretanje", waiting: "Čeka izvod" },
    openBtn: "Otvori izvod br. 214 →",
    beforeShow: "Kako se to radi danas (Excel)", beforeHide: "Sakrij prikaz Excela",
    beforeTitle: "Pre: Excel tabela sa ručnim štikliranjem",
    beforeLead: "Izvod br. 214 u Excelu. Računovođa red po red upoređuje uplate sa otvorenim stavkama i štiklira.",
    beforeTime: "Ručno: oko 2 h 48 min po izvodu (42 transakcije × 4 min), po jednom klijentu, svakog dana.",
    shCols: ["Datum", "Uplatilac", "Iznos", "Faktura", "Štiklirano", "Napomena"],
    openBtnShort: "Otvori",
    postShow: "Prikaži knjiženje", postHide: "Sakrij knjiženje",
    postTitle: "Knjiženje koje odobrenje kreira",
    postStatus: { pending: "Čeka odobrenje", approved: "Biće proknjiženo", rejected: "Neće biti proknjiženo" },
    postNone: "Nema knjiženja dok se predlog ne potvrdi sa kupcem.",
    acct: "Konto", debit: "Duguje", credit: "Potražuje",
    auditTitle: "Dnevnik odluka", auditLead: "Svako odobravanje, odbijanje i poništavanje beleži se sa vremenom, korisnikom i stavkom. Najnovije je prvo.",
    auditEmpty: "Još nema odluka. Odobrite ili odbijte predlog u koraku 4.",
    auditAct: { approved: "Odobreno", rejected: "Odbijeno", undone: "Poništeno" },
    auditUser: "Jovana Ilić (računovođa)",
    banner: "Statički demo sa izmišljenim podacima. Prikazuje tok, a ne stvarnu obradu.",
    steps: ["Klijenti", "Uvoz", "Automatska uparivanja", "AI predlozi", "Ručna obrada", "Rezultat"],
    s1Title: "2. Uvoz izvoda i otvorenih stavki",
    s1Lead: "Svakog jutra stiže izvod banke, a iz ERP-a se izvoze otvorene stavke kupaca. Ručno uparivanje je spor i ponavljajući posao.",
    bankBadge: "Banka", bankTitle: "Izvod br. 214", bankMeta: "27.11.2026 · 42 transakcije · CSV",
    erpBadge: "ERP", erpTitle: "Otvorene stavke kupaca", erpMeta: "Izvoz 27.11.2026 · 58 stavki · SAP format",
    runBtn: "Pokreni usklađivanje →",
    s2Title: "3. Automatska uparivanja",
    s2Lead: "Jasni slučajevi se uparuju pravilima, bez AI-ja. Pravila su predvidiva i lako se proveravaju.",
    rulesTitle: "Pravila uparivanja",
    rule1: "Isti poziv na broj (model 97) i isti iznos",
    rule2: "Isti kupac (PIB), isti iznos, jedina otvorena faktura tog iznosa",
    rule3: "Kamata i provizija banke knjiže se na unapred definisana konta",
    shownOf: (a, b) => `Prikazano ${a} od ${b} uparivanja.`,
    s3Title: "4. AI predlozi — čovek odlučuje",
    s3Lead: "Za nejasne slučajeve AI predlaže uparivanje, navodi razlog i nivo pouzdanosti. Ništa se ne knjiži bez odobrenja.",
    guard: "AI samo predlaže. Svaka odluka se beleži: ko, kada i zašto.",
    approve: "Odobri", reject: "Odbij", approved: "Odobreno", rejected: "Odbijeno", undo: "Poništi",
    confidence: "Pouzdanost",
    s4Title: "5. Ručna obrada",
    s4Lead: "Ono što ni pravila ni AI ne mogu pouzdano da reše ide računovođi, sa svim kontekstom na jednom mestu.",
    s5Title: "6. Rezultat",
    s5Lead: "Merimo efekat: koliko je urađeno automatski, koliko vremena je ušteđeno i koje greške su uhvaćene.",
    kTx: "Transakcija", kAuto: "Automatski", kAi: "AI predloga", kApproved: "Odobreno", kManual: "Ručno", kSaved: "Ušteđeno vremena",
    timeTitle: "Vreme po izvodu", timeManual: "Ručno", timeAuto: "Sa automatizacijom",
    timeNote: "Procena: ~4 min po ručno uparenoj stavci, ~2 min po pregledu predloga.",
    caughtTitle: "Uhvaćene greške",
    flowTitle: "Isti tok u Power Automate",
    raiTitle: "Odgovorna upotreba AI-ja",
    export: "Izvezi u Excel (CSV)",
    back: "← Nazad", next: "Dalje →",
    footer: "Demo: Valentina Jemuović, Optivem",
    allDemos: "Računovodstvo",
    cols: { date: "Datum", payer: "Uplatilac", ref: "Poziv na broj", amount: "Iznos", doc: "Br. dokumenta", customer: "Kupac", invoice: "Faktura", due: "Dospeće", rule: "Pravilo", status: "Status", reason: "Razlog", owner: "Dodeljeno" },
    perMonth: (h) => `≈ ${h} h mesečno`,
  },
  en: {
    appName: "Bank reconciliation",
    appSub: "Finance process automation demo",
    s0Title: "Statements per client",
    s0Lead: "The firm keeps the books for several clients. Statements arrive every morning, and each has a deadline: it must be reconciled before month-end close and the VAT return.",
    clientsTitle: "Statements to reconcile, 27 Nov 2026",
    kClients: "Clients", kStatements: "Statements", kOpen: "Items to review", kDue: "Nearest deadline",
    cCols: { client: "Client", bank: "Bank", stmt: "Statement", tx: "Transactions", status: "Status", open: "To review", due: "Deadline" },
    st: { done: "Done", review: "In review", ready: "Ready to run", waiting: "Waiting for statement" },
    openBtn: "Open statement no. 214 →",
    beforeShow: "How it is done today (Excel)", beforeHide: "Hide the Excel view",
    beforeTitle: "Before: an Excel sheet with manual ticks",
    beforeLead: "Statement no. 214 in Excel. The accountant compares payments with open items row by row and ticks them off.",
    beforeTime: "By hand: about 2 h 48 min per statement (42 transactions × 4 min), per client, every day.",
    shCols: ["Date", "Payer", "Amount", "Invoice", "Ticked", "Note"],
    openBtnShort: "Open",
    postShow: "Show posting", postHide: "Hide posting",
    postTitle: "Posting that approval creates",
    postStatus: { pending: "Awaiting approval", approved: "Will be posted", rejected: "Will not be posted" },
    postNone: "Nothing is posted until the suggestion is confirmed with the customer.",
    acct: "Account", debit: "Debit", credit: "Credit",
    auditTitle: "Decision log", auditLead: "Every approve, reject and undo is recorded with time, user and item. Newest first.",
    auditEmpty: "No decisions yet. Approve or reject a suggestion in step 4.",
    auditAct: { approved: "Approved", rejected: "Rejected", undone: "Undone" },
    auditUser: "Jovana Ilić (accountant)",
    banner: "Static demo with invented data. It shows the flow, not real processing.",
    steps: ["Clients", "Import", "Automatic matches", "AI suggestions", "Manual handling", "Result"],
    s1Title: "2. Import statement and open items",
    s1Lead: "Every morning a bank statement arrives and open customer items are exported from the ERP. Matching them by hand is slow, repetitive work.",
    bankBadge: "Bank", bankTitle: "Statement no. 214", bankMeta: "27 Nov 2026 · 42 transactions · CSV",
    erpBadge: "ERP", erpTitle: "Open customer items", erpMeta: "Export 27 Nov 2026 · 58 items · SAP format",
    runBtn: "Run reconciliation →",
    s2Title: "3. Automatic matches",
    s2Lead: "Clear cases are matched by rules, without AI. Rules are predictable and easy to check.",
    rulesTitle: "Matching rules",
    rule1: "Same payment reference (model 97) and same amount",
    rule2: "Same customer (tax ID), same amount, only open invoice of that amount",
    rule3: "Bank interest and fees go to predefined GL accounts",
    shownOf: (a, b) => `Showing ${a} of ${b} matches.`,
    s3Title: "4. AI suggestions — a person decides",
    s3Lead: "For unclear cases AI suggests a match, gives the reason and a confidence level. Nothing is posted without approval.",
    guard: "AI only suggests. Every decision is logged: who, when and why.",
    approve: "Approve", reject: "Reject", approved: "Approved", rejected: "Rejected", undo: "Undo",
    confidence: "Confidence",
    s4Title: "5. Manual handling",
    s4Lead: "What neither rules nor AI can resolve reliably goes to an accountant, with all the context in one place.",
    s5Title: "6. Result",
    s5Lead: "We measure the effect: how much was done automatically, how much time was saved and which errors were caught.",
    kTx: "Transactions", kAuto: "Automatic", kAi: "AI suggestions", kApproved: "Approved", kManual: "Manual", kSaved: "Time saved",
    timeTitle: "Time per statement", timeManual: "Manual", timeAuto: "With automation",
    timeNote: "Estimate: ~4 min per manually matched item, ~2 min per reviewed suggestion.",
    caughtTitle: "Errors caught",
    flowTitle: "The same flow in Power Automate",
    raiTitle: "Responsible use of AI",
    export: "Export to Excel (CSV)",
    back: "← Back", next: "Next →",
    footer: "Demo: Valentina Jemuović, Optivem",
    allDemos: "Accounting",
    cols: { date: "Date", payer: "Payer", ref: "Reference", amount: "Amount", doc: "Doc. no.", customer: "Customer", invoice: "Invoice", due: "Due", rule: "Rule", status: "Status", reason: "Reason", owner: "Assigned to" },
    perMonth: (h) => `≈ ${h} h per month`,
  },
};

const CUSTOMERS = [
  "Mlekara Sunce d.o.o.", "Gradnja Plus d.o.o.", "Medic Line d.o.o.", "Agro Nova d.o.o.", "Tekstil Morava a.d.",
  "Pekara Zlatni Klas", "Elektro Vat d.o.o.", "Prevoz Brzi d.o.o.", "Vinarija Fruška", "Kancelarija Lux d.o.o.",
  "Auto Centar Ibar", "Print Studio Dunav",
];

// 31 rule-based matches, generated deterministically.
const AUTO = Array.from({ length: 31 }, (_, i) => {
  const inv = String(100 + i * 7).padStart(4, "0");
  const amount = Math.round((((i * 7919) % 230) + 12) * 1000 + ((i * 37) % 100) * 10);
  return {
    payer: CUSTOMERS[i % CUSTOMERS.length],
    ref: `97 12-2026-${inv}`,
    invoice: `2026-${inv}`,
    doc: `18000${String(3100 + i * 3).padStart(5, "0")}`,
    amount,
    rule: i % 5 === 4 ? 2 : 1,
  };
});

const BANK_PREVIEW = [
  { date: "27.11.", payer: "Mlekara Sunce d.o.o.", ref: "97 12-2026-0451", amount: 120000 },
  { date: "27.11.", payer: "Gradnja Plus d.o.o.", ref: "97 12-2026-0502", amount: 315600 },
  { date: "27.11.", payer: "Medic Line d.o.o.", ref: "97 12-2026-0612", amount: 64800 },
  { date: "27.11.", payer: "Medic Line d.o.o.", ref: "97 12-2026-0612", amount: 64800 },
  { date: "27.11.", payer: "Agro Nova Holding", ref: "—", amount: 54000 },
];

const ERP_PREVIEW = [
  { doc: "1800004512", customer: "10045 Mlekara Sunce", invoice: "2026-0451", amount: 240000, due: "25.11." },
  { doc: "1800004588", customer: "10112 Gradnja Plus", invoice: "2026-0502", amount: 100200, due: "20.11." },
  { doc: "1800004601", customer: "10112 Gradnja Plus", invoice: "2026-0519", amount: 95400, due: "24.11." },
  { doc: "1800004644", customer: "10112 Gradnja Plus", invoice: "2026-0533", amount: 120000, due: "28.11." },
  { doc: "1800004702", customer: "10230 Agro Nova Šabac", invoice: "2026-0640", amount: 54000, due: "26.11." },
];

const AI = [
  { id: "a1", conf: 96, payer: "Mlekara Sunce d.o.o.", amount: 120000, target: "2026-0451 (240.000,00)",
    sr: { kind: "Delimična uplata", reason: "Isti poziv na broj, iznos je tačno 50% fakture. Predlog: zatvoriti 120.000,00, ostatak ostaje otvoren." },
    en: { kind: "Partial payment", reason: "Same reference, amount is exactly 50% of the invoice. Suggestion: clear 120,000.00, the rest stays open." } },
  { id: "a2", conf: 93, payer: "Elektro Vat d.o.o.", amount: 87450, target: "2026-0871",
    sr: { kind: "Greška u pozivu na broj", reason: "Uplata navodi 2026-0817, a ta faktura ne postoji. Faktura 2026-0871 istog kupca ima isti iznos (zamenjene cifre)." },
    en: { kind: "Typo in reference", reason: "Payment says 2026-0817, which does not exist. Invoice 2026-0871 of the same customer has the same amount (swapped digits)." } },
  { id: "a3", conf: 91, payer: "Gradnja Plus d.o.o.", amount: 315600, target: "2026-0502 + 0519 + 0533",
    sr: { kind: "Jedna uplata, tri fakture", reason: "Zbir tri otvorene fakture kupca (100.200 + 95.400 + 120.000) jednak je uplati do dinara." },
    en: { kind: "One payment, three invoices", reason: "The three open invoices of this customer (100,200 + 95,400 + 120,000) add up exactly to the payment." } },
  { id: "a4", conf: 95, payer: "Pekara Zlatni Klas", amount: 132000, target: "2026-0688",
    sr: { kind: "Broj fakture u opisu", reason: "Poziv na broj je prazan, ali opis plaćanja glasi „uplata po fakt. 0688“. Iznos se poklapa." },
    en: { kind: "Invoice number in the note", reason: "Reference is empty, but the payment note says \"payment for inv. 0688\". The amount matches." } },
  { id: "a5", conf: 88, payer: "Vinarija Fruška (EUR)", amount: 290580, target: "2026-0702 (EUR 2.500,00)",
    sr: { kind: "Odbijena bankarska provizija", reason: "Devizna uplata EUR 2.480,00 za fakturu od EUR 2.500,00. Razlika od 20 EUR odgovara proviziji inostrane banke." },
    en: { kind: "Bank fee deducted", reason: "Foreign payment of EUR 2,480.00 for an invoice of EUR 2,500.00. The 20 EUR difference matches a foreign bank fee." } },
  { id: "a6", conf: 84, payer: "Agro Nova Holding", amount: 54000, target: "2026-0640 (Agro Nova Šabac)",
    sr: { kind: "Drugi uplatilac", reason: "Uplatilac nije kupac, ali je u matičnim podacima kupca naveden kao povezano lice. Iznos i rok se poklapaju." },
    en: { kind: "Different payer", reason: "The payer is not the customer, but is listed as a related party in the customer master data. Amount and due date match." } },
  { id: "a7", conf: 79, payer: "Medic Line d.o.o.", amount: 64800, target: "—", flag: true,
    sr: { kind: "Moguća dupla uplata", reason: "Ista uplata, isti iznos i poziv na broj stigli su dva puta istog dana. Predlog: knjižiti kao preplatu i obavestiti kupca." },
    en: { kind: "Possible double payment", reason: "The same payment, amount and reference arrived twice on the same day. Suggestion: post as overpayment and notify the customer." } },
  { id: "a8", conf: 62, payer: "Tekstil Morava a.d.", amount: 45000, target: "2026-0655 (54.000,00)", flag: true,
    sr: { kind: "Pogrešan iznos?", reason: "Poziv na broj je tačan, ali je uplaćeno 45.000 umesto 54.000 (zamenjene cifre). Niska pouzdanost — proveriti sa kupcem." },
    en: { kind: "Wrong amount?", reason: "Reference is correct, but 45,000 was paid instead of 54,000 (swapped digits). Low confidence — check with the customer." } },
];

const MANUAL = [
  { payer: "Nepoznat uplatilac", amount: 18500, ref: "—",
    sr: { reason: "Nema poziva na broj, nema opisa, uplatilac nije u matičnim podacima.", owner: "Računovođa A" },
    en: { reason: "No reference, no note, payer not in master data.", owner: "Accountant A" } },
  { payer: "Kancelarija Lux d.o.o.", amount: 9900, ref: "povraćaj",
    sr: { reason: "Povraćaj od dobavljača, a ne uplata kupca. Potrebno je upariti sa knjižnim odobrenjem.", owner: "Računovođa B" },
    en: { reason: "A supplier refund, not a customer payment. Needs matching with a credit note.", owner: "Accountant B" } },
  { payer: "Auto Centar Ibar", amount: 76300, ref: "97 12-2026-0390",
    sr: { reason: "Faktura je stornirana prošle nedelje. Proveriti da li je izdata nova.", owner: "Računovođa A" },
    en: { reason: "The invoice was cancelled last week. Check whether a new one was issued.", owner: "Accountant A" } },
];

const FLOW = {
  sr: [
    "Okidač: novi izvod u SharePoint folderu",
    "Čitanje otvorenih stavki iz ERP-a (SAP OData ili izvoz)",
    "Pravila uparivanja (Excel / Power Automate izrazi)",
    "AI korak: predlozi za nejasne slučajeve (Claude)",
    "Odobrenje u Teams-u (Approvals)",
    "Knjiženje odobrenog u ERP + zapis u dnevnik",
    "Nedeljni izveštaj kontrolingu",
  ],
  en: [
    "Trigger: new statement in a SharePoint folder",
    "Read open items from the ERP (SAP OData or export)",
    "Matching rules (Excel / Power Automate expressions)",
    "AI step: suggestions for unclear cases (Claude)",
    "Approval in Teams (Approvals)",
    "Post approved items to the ERP + write the audit log",
    "Weekly report to controlling",
  ],
};

const RAI = {
  sr: [
    "AI ne knjiži — samo predlaže, odobrava čovek",
    "AI-ju se šalju samo polja potrebna za uparivanje (iznos, datum, poziv na broj, opis)",
    "Svaki predlog ima razlog i pouzdanost, pa se lako proverava",
    "Predlozi sa niskom pouzdanošću su posebno označeni",
    "Dnevnik odluka: ko je odobrio, kada i šta je knjiženo",
  ],
  en: [
    "AI does not post — it only suggests, a person approves",
    "Only the fields needed for matching are sent to the AI (amount, date, reference, note)",
    "Every suggestion has a reason and a confidence level, so it is easy to check",
    "Low-confidence suggestions are flagged",
    "Decision log: who approved, when and what was posted",
  ],
};

const MON = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Invented client companies. Statement 214 is the one the demo opens.
const CLIENTS = [
  { id: "k1", name: "Nova Trade d.o.o.", bank: "Banka A", stmt: "214", tx: 42, status: "review", d: 30, m: 11, active: true },
  { id: "k2", name: "Dunav Logistika d.o.o.", bank: "Banka B", stmt: "118", tx: 67, status: "ready", d: 30, m: 11, open: 0 },
  { id: "k3", name: "Kafe Centar d.o.o.", bank: "Banka A", stmt: "331", tx: 29, status: "done", d: 27, m: 11, open: 0 },
  { id: "k4", name: "Moravac Metal a.d.", bank: "Banka C", stmt: "92", tx: 118, status: "review", d: 2, m: 12, open: 14 },
  { id: "k5", name: "Bio Farma Zapad d.o.o.", bank: "Banka B", stmt: "—", tx: 0, status: "waiting", d: 3, m: 12, open: 0 },
  { id: "k6", name: "Studio Pixel d.o.o.", bank: "Banka A", stmt: "57", tx: 18, status: "ready", d: 4, m: 12, open: 0 },
];

// Excel sheet "before": row-by-row manual matching with ticks.
const SHEET = [
  { date: "27.11.", payer: "Mlekara Sunce d.o.o.", amount: 120000, inv: "2026-0451", tick: true, sr: "50% fakture?", en: "50% of invoice?" },
  { date: "27.11.", payer: "Elektro Vat d.o.o.", amount: 87450, inv: "?", tick: false, sr: "nema fakture 0817, pitati", en: "no invoice 0817, ask" },
  { date: "27.11.", payer: "Gradnja Plus d.o.o.", amount: 315600, inv: "0502+0519+0533", tick: true, sr: "zbir 3 fakture", en: "sum of 3 invoices" },
  { date: "27.11.", payer: "Medic Line d.o.o.", amount: 64800, inv: "2026-0612", tick: true, sr: "dvaput?? proveriti", en: "twice?? check", hot: true },
  { date: "27.11.", payer: "Tekstil Morava a.d.", amount: 45000, inv: "", tick: false, sr: "nije 54.000", en: "not 54,000", hot: true },
  { date: "27.11.", payer: "Pekara Zlatni Klas", amount: 132000, inv: "", tick: false, sr: "", en: "" },
];

const ACCT = {
  2410: { sr: "Tekući račun", en: "Bank account" },
  2040: { sr: "Kupci u zemlji", en: "Domestic customers" },
  2050: { sr: "Kupci u inostranstvu", en: "Foreign customers" },
  4300: { sr: "Primljeni avansi i preplate", en: "Advances and overpayments received" },
  5570: { sr: "Troškovi platnog prometa", en: "Payment transaction fees" },
};

// Journal lines [account, debit, credit] that approving each AI suggestion would create.
const POSTING = {
  a1: [[2410, 120000, 0], [2040, 0, 120000]],
  a2: [[2410, 87450, 0], [2040, 0, 87450]],
  a3: [[2410, 315600, 0], [2040, 0, 315600]],
  a4: [[2410, 132000, 0], [2040, 0, 132000]],
  a5: [[2410, 290580, 0], [5570, 2340, 0], [2050, 0, 292920]],
  a6: [[2410, 54000, 0], [2040, 0, 54000]],
  a7: [[2410, 64800, 0], [4300, 0, 64800]],
  a8: [],
};
