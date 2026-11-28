// All data is invented for demonstration purposes.

const T = {
  sr: {
    appName: "Ulazne fakture",
    appSub: "Računovodstvena agencija · demo automatizacije",
    steps: ["Prijem", "AI čitanje", "Provere", "Izuzeci", "Rezultat"],
    s1Title: "1. Prijem faktura za sve klijente",
    s1Lead: "Agencija vodi knjige za više klijenata. Ulazne fakture stižu kroz SEF, mejlom kao PDF i kao skenirani papir. Pre PDV prijave (rok 15.12.2026) sve novembarske fakture moraju biti proknjižene i proverene.",
    kClients: "Klijenata", kInvoices: "Faktura u novembru", kSef: "Iz SEF-a", kEmail: "PDF mejlom", kScan: "Skenirano",
    inboxTitle: "Fakture po klijentu",
    runBtn: "Pokreni obradu →",
    s2Title: "2. AI čita fakture",
    s2Lead: "E-fakture iz SEF-a se čitaju direktno, bez AI-ja. Za PDF i skenirane fakture AI izdvaja polja i za svako polje daje pouzdanost.",
    sampleSef: "SEF e-faktura", sampleEmail: "PDF iz mejla", sampleScan: "Skeniran papir",
    fieldsTitle: "Izdvojena polja",
    srcSef: "Pročitano iz SEF XML-a (UBL), pouzdanost 100%",
    srcAi: "Izdvojio AI iz dokumenta",
    lowNote: "Polje ispod 75% ide na proveru, ne knjiži se automatski.",
    f: { supplier: "Dobavljač", pib: "PIB", invoice: "Broj fakture", date: "Datum prometa", due: "Valuta", net: "Osnovica", vat: "PDV", total: "Ukupno", ref: "Referenca" },
    buyer: "Kupac", item: "Stavka", qty: "Kol.", price: "Cena", sum: "Iznos",
    s3Title: "3. Automatske provere",
    s3Lead: "Pravila proveravaju svaku fakturu. Provere su predvidive i iste za sve klijente; ono što prođe sve provere knjiži se bez ručnog rada.",
    rulesTitle: "Pravila",
    rule1: "PIB: ispravna kontrolna cifra (MOD 11,10) i dobavljač postoji u matičnim podacima",
    rule2: "PDV: iznos PDV-a odgovara osnovici i stopi (20% ili 10%)",
    rule3: "Duplikat: isti dobavljač, iznos i datum, broj fakture bez razmaka i crtica",
    rule4: "SEF: domaća faktura postoji u SEF-u (uslov za odbitak prethodnog PDV-a)",
    rule5: "Narudžbenica: količina i cena odgovaraju narudžbenici i prijemnici",
    passAll: (a, b) => `${a} od ${b} faktura je prošlo sve provere. Prikazan je uzorak sa izuzecima.`,
    chk: { ok: "✓", fail: "✗", na: "–", warn: "!" },
    s4Title: "4. Izuzeci: AI predlaže, računovođa odlučuje",
    s4Lead: "Za fakture koje nisu prošle proveru AI predlaže rešenje, navodi razlog i pouzdanost. Ništa se ne knjiži bez odobrenja.",
    guard: "AI samo predlaže. Svaka odluka se beleži: ko, kada i zašto.",
    approve: "Odobri", reject: "Odbij", approved: "Odobreno", rejected: "Odbijeno", undo: "Poništi",
    auditTitle: "Evidencija odluka", auditLead: "Svaka odluka se beleži: vreme, korisnik, klijent i faktura. AI nikad ne knjiži sam.", auditEmpty: "Još nema odluka. Odobrite ili odbijte predlog na prethodnom ekranu.", undone: "Poništeno", auditTime: "Vreme", auditUser: "Korisnik", auditAction: "Odluka",
    confidence: "Pouzdanost", suggestion: "Predlog",
    manualTitle: "Ručna obrada",
    manualLead: "Ovo ni pravila ni AI ne mogu pouzdano da reše. Ide čoveku, sa kontekstom na jednom mestu.",
    s5Title: "5. Rezultat",
    s5Lead: "Merimo efekat za celu agenciju: koliko je urađeno automatski, koliko vremena je ušteđeno, koje greške su uhvaćene i koliko je svaki klijent spreman za PDV prijavu.",
    kAuto: "Automatski", kApproved: "Odobreno", kManual: "Otvoreno", kSaved: "Ušteđeno vremena",
    timeTitle: "Vreme za novembar (6 klijenata)", timeManual: "Ručno", timeAuto: "Sa automatizacijom",
    timeNote: "Procena: ~6 min po ručno unetoj fakturi; ~0,5 min po automatskoj (kontrola uzorka), ~3 min po AI predlogu, ~8 min po ručnom izuzetku.",
    perMonth: (h, c) => `≈ ${h} h mesečno, ≈ ${c} h po klijentu`,
    readyTitle: "Spremnost za PDV prijavu (rok 15.12.)",
    caughtTitle: "Uhvaćene greške",
    postTitle: "Knjiženje koje odobrenje kreira",
    postLead: "Primer: Hotel Obala, faktura VB-2026-0871, podeljena stopa PDV-a.",
    postStatus: { pending: "Čeka odobrenje", approved: "Biće proknjiženo", rejected: "Neće biti proknjiženo" },
    acct: "Konto", debit: "Duguje", credit: "Potražuje",
    flowTitle: "Isti tok u Power Automate",
    raiTitle: "Odgovorna upotreba AI-ja",
    export: "Izvezi u Excel (CSV)",
    back: "← Nazad", next: "Dalje →",
    footer: "Demo: Valentina Jemuović, Optivem",
    nextLink: "Sledeće: spremnost PDV prijave →",
    helpLink: "Kako se koristi",
    cols: { client: "Klijent", industry: "Delatnost", invoices: "Faktura", sef: "SEF", email: "PDF", scan: "Sken", supplier: "Dobavljač", invoice: "Faktura", total: "Ukupno", pib: "PIB", vat: "PDV", dup: "Dupl.", po: "Nar.", reason: "Razlog", owner: "Dodeljeno", channel: "Kanal" },
  },
  en: {
    appName: "Supplier invoices",
    appSub: "Accounting firm · automation demo",
    steps: ["Intake", "AI reading", "Checks", "Exceptions", "Result"],
    s1Title: "1. Invoice intake for all clients",
    s1Lead: "The firm keeps the books for several clients. Supplier invoices arrive through SEF (the national e-invoicing system), by email as PDF and as scanned paper. Before the VAT return (due 15 Dec 2026) every November invoice must be posted and checked.",
    kClients: "Clients", kInvoices: "Invoices in November", kSef: "From SEF", kEmail: "PDF by email", kScan: "Scanned",
    inboxTitle: "Invoices per client",
    runBtn: "Start processing →",
    s2Title: "2. AI reads the invoices",
    s2Lead: "SEF e-invoices are read directly, without AI. For PDFs and scans AI extracts the fields and gives a confidence level for each field.",
    sampleSef: "SEF e-invoice", sampleEmail: "PDF from email", sampleScan: "Scanned paper",
    fieldsTitle: "Extracted fields",
    srcSef: "Read from the SEF XML (UBL), confidence 100%",
    srcAi: "Extracted by AI from the document",
    lowNote: "A field below 75% goes to review and is not posted automatically.",
    f: { supplier: "Supplier", pib: "Tax ID (PIB)", invoice: "Invoice no.", date: "Supply date", due: "Due date", net: "Net", vat: "VAT", total: "Total", ref: "Reference" },
    buyer: "Buyer", item: "Item", qty: "Qty", price: "Price", sum: "Amount",
    s3Title: "3. Automatic checks",
    s3Lead: "Rules check every invoice. They are predictable and the same for all clients; whatever passes every check is posted with no manual work.",
    rulesTitle: "Rules",
    rule1: "Tax ID: valid check digit (MOD 11,10) and the supplier exists in master data",
    rule2: "VAT: the VAT amount matches the net amount and the rate (20% or 10%)",
    rule3: "Duplicate: same supplier, amount and date, invoice number ignoring spaces and dashes",
    rule4: "SEF: a domestic invoice exists in SEF (required to deduct input VAT)",
    rule5: "Purchase order: quantity and price match the PO and the goods receipt",
    passAll: (a, b) => `${a} of ${b} invoices passed every check. A sample with the exceptions is shown.`,
    chk: { ok: "✓", fail: "✗", na: "–", warn: "!" },
    s4Title: "4. Exceptions: AI suggests, the accountant decides",
    s4Lead: "For invoices that failed a check AI suggests a resolution, with the reason and a confidence level. Nothing is posted without approval.",
    guard: "AI only suggests. Every decision is logged: who, when and why.",
    approve: "Approve", reject: "Reject", approved: "Approved", rejected: "Rejected", undo: "Undo",
    auditTitle: "Audit log", auditLead: "Every decision is recorded: time, user, client and invoice. AI never posts on its own.", auditEmpty: "No decisions yet. Approve or reject a suggestion on the previous screen.", undone: "Undone", auditTime: "Time", auditUser: "User", auditAction: "Decision",
    confidence: "Confidence", suggestion: "Suggestion",
    manualTitle: "Manual handling",
    manualLead: "Neither rules nor AI can resolve these reliably. They go to a person, with the context in one place.",
    s5Title: "5. Result",
    s5Lead: "We measure the effect for the whole firm: how much was done automatically, how much time was saved, which errors were caught and how ready each client is for the VAT return.",
    kAuto: "Automatic", kApproved: "Approved", kManual: "Open", kSaved: "Time saved",
    timeTitle: "Time for November (6 clients)", timeManual: "Manual", timeAuto: "With automation",
    timeNote: "Estimate: ~6 min per manually entered invoice; ~0.5 min per automatic one (sample check), ~3 min per AI suggestion, ~8 min per manual exception.",
    perMonth: (h, c) => `≈ ${h} h per month, ≈ ${c} h per client`,
    readyTitle: "Ready for the VAT return (due 15 Dec)",
    caughtTitle: "Errors caught",
    postTitle: "Posting that approval creates",
    postLead: "Example: Hotel Obala, invoice VB-2026-0871, split VAT rate.",
    postStatus: { pending: "Awaiting approval", approved: "Will be posted", rejected: "Will not be posted" },
    acct: "Account", debit: "Debit", credit: "Credit",
    flowTitle: "The same flow in Power Automate",
    raiTitle: "Responsible use of AI",
    export: "Export to Excel (CSV)",
    back: "← Back", next: "Next →",
    footer: "Demo: Valentina Jemuović, Optivem",
    nextLink: "Next: VAT readiness →",
    helpLink: "How to use this",
    cols: { client: "Client", industry: "Industry", invoices: "Invoices", sef: "SEF", email: "PDF", scan: "Scan", supplier: "Supplier", invoice: "Invoice", total: "Total", pib: "Tax ID", vat: "VAT", dup: "Dup.", po: "PO", reason: "Reason", owner: "Assigned to", channel: "Channel" },
  },
};

const USER = "Ana Petrović"; // invented accountant

const CLIENTS = [
  { id: "c1", name: "Agro Ravnica d.o.o.", sr: "Poljoprivreda", en: "Agriculture", sef: 30, email: 9, scan: 3 },
  { id: "c2", name: "Medika Nova d.o.o.", sr: "Zdravstvo", en: "Healthcare", sef: 22, email: 8, scan: 1 },
  { id: "c3", name: "Hotel Obala d.o.o.", sr: "Turizam", en: "Hospitality", sef: 25, email: 9, scan: 4 },
  { id: "c4", name: "Solar Istok d.o.o.", sr: "Energetika", en: "Energy", sef: 15, email: 4, scan: 0 },
  { id: "c5", name: "Gradnja Plus d.o.o.", sr: "Građevina", en: "Construction", sef: 23, email: 8, scan: 3 },
  { id: "c6", name: "Farma Lab d.o.o.", sr: "Farmacija", en: "Pharma", sef: 14, email: 6, scan: 2 },
];

// Three sample documents for the "AI reading" screen.
const SAMPLES = [
  {
    key: "sampleSef", channel: "sef", client: "c4",
    supplier: "Elektro Servis Niš d.o.o.", pib: "104827356", invoice: "ES-2026-1190",
    date: "18.11.2026", due: "18.12.2026", net: 45000, vat: 9000, ref: "Ugovor 14/2026",
    lines: [["Održavanje solarne elektrane, novembar", 1, 45000]],
    conf: { supplier: 100, pib: 100, invoice: 100, date: 100, due: 100, net: 100, vat: 100, total: 100, ref: 100 },
  },
  {
    key: "sampleEmail", channel: "email", client: "c6",
    supplier: "Kancelarija Plus d.o.o.", pib: "105637181", invoice: "KP-3307",
    date: "20.11.2026", due: "05.12.2026", net: 28500, vat: 5700, ref: "—",
    lines: [["Papir A4, 80 g (kutija)", 15, 1300], ["Toner, crni", 3, 3000]],
    conf: { supplier: 99, pib: 99, invoice: 98, date: 97, due: 96, net: 99, vat: 98, total: 99, ref: 90 },
  },
  {
    key: "sampleScan", channel: "scan", client: "c2",
    supplier: "Lab Oprema d.o.o.", pib: "108284938", invoice: "LO-11-2026-36",
    date: "21.11.2026", due: "21.12.2026", net: 49500, vat: 9900, ref: "NAR-0219",
    lines: [["Epruvete, set 500 kom", 9, 5500]],
    conf: { supplier: 96, pib: 64, invoice: 93, date: 89, due: 88, net: 95, vat: 95, total: 96, ref: 82 },
  },
];

// Sample of checked invoices. PIB and VAT checks are computed in app.js; the rest come from lookups.
// sef: true = found, false = missing, null = not applicable (foreign); po: ok | fail | na
const CHECKED = [
  { id: "a1", client: "c3", supplier: "Veletrgovina Banat d.o.o.", invoice: "VB-2026-0871", pib: "106552192", net: 120000, vat: 21600, sef: true, dup: false, po: "na" },
  { id: "a2", client: "c1", supplier: "Agrohemija Sombor d.o.o.", invoice: "F1043", pib: "110483720", net: 70000, vat: 14000, sef: true, dup: true, po: "na" },
  { id: "a3", client: "c5", supplier: "Betonjerka Srem d.o.o.", invoice: "BS-5521", pib: "103995812", net: 360000, vat: 72000, sef: false, dup: false, po: "ok" },
  { id: "a4", client: "c2", supplier: "Lab Oprema d.o.o.", invoice: "LO-11-2026-36", pib: "108284938", net: 49500, vat: 9900, sef: true, dup: false, po: "ok" },
  { id: "a5", client: "c6", supplier: "Labortechnik Weber GmbH", invoice: "2026-4418", pib: null, net: 3850, vat: 0, cur: "EUR", sef: null, dup: false, po: "ok" },
  { id: "a6", client: "c5", supplier: "Armatura Kragujevac d.o.o.", invoice: "AK-778", pib: "111720469", net: 180000, vat: 36000, sef: true, dup: false, po: "fail" },
  { id: "o1", client: "c4", supplier: "Elektro Servis Niš d.o.o.", invoice: "ES-2026-1190", pib: "104827356", net: 45000, vat: 9000, sef: true, dup: false, po: "na" },
  { id: "o2", client: "c2", supplier: "Medicinski Materijal d.o.o.", invoice: "MM-9921", pib: "109173645", net: 120000, vat: 24000, sef: true, dup: false, po: "ok" },
  { id: "o3", client: "c6", supplier: "Kancelarija Plus d.o.o.", invoice: "KP-3307", pib: "105637181", net: 28500, vat: 5700, sef: true, dup: false, po: "na" },
  { id: "o4", client: "c1", supplier: "Gorivo Promet d.o.o.", invoice: "GP-55120", pib: "112304583", net: 62000, vat: 12400, sef: true, dup: false, po: "na" },
];

// AI suggestions for the exceptions. flag = an error that would otherwise have been posted.
const AI = [
  {
    id: "a1", client: "c3", supplier: "Veletrgovina Banat d.o.o.", invoice: "VB-2026-0871", amount: 141600, conf: 88, flag: false,
    sr: { kind: "PDV ne odgovara stopi", suggestion: "Podeli osnovicu: 96.000 po stopi 20% i 24.000 po stopi 10%", reason: "Stavke 3–5 su prehrambeni proizvodi (posebna stopa 10%). Sa podelom se PDV tačno slaže: 19.200 + 2.400 = 21.600." },
    en: { kind: "VAT does not match the rate", suggestion: "Split the net amount: 96,000 at 20% and 24,000 at 10%", reason: "Lines 3–5 are food products (reduced 10% rate). With the split the VAT adds up exactly: 19,200 + 2,400 = 21,600." },
  },
  {
    id: "a2", client: "c1", supplier: "Agrohemija Sombor d.o.o.", invoice: "F1043", amount: 84000, conf: 94, flag: true,
    sr: { kind: "Moguć duplikat", suggestion: "Ne knjiži: duplikat fakture F-1043 proknjižene 12.11.", reason: "Isti dobavljač, isti iznos i datum; broj se razlikuje samo po crtici. Ista faktura je stigla i kroz SEF i mejlom." },
    en: { kind: "Possible duplicate", suggestion: "Do not post: duplicate of invoice F-1043 posted on 12 Nov", reason: "Same supplier, amount and date; the number differs only by a dash. The same invoice arrived through SEF and by email." },
  },
  {
    id: "a3", client: "c5", supplier: "Betonjerka Srem d.o.o.", invoice: "BS-5521", amount: 432000, conf: 97, flag: true,
    sr: { kind: "Nema u SEF-u", suggestion: "Zatraži od dobavljača da fakturu izda kroz SEF; do tada bez odbitka PDV-a", reason: "Domaći obveznik PDV-a, PDF je stigao mejlom, ali u SEF-u nema fakture s tim brojem. Bez e-fakture u SEF-u nema prava na odbitak prethodnog PDV-a." },
    en: { kind: "Not in SEF", suggestion: "Ask the supplier to issue the invoice through SEF; no VAT deduction until then", reason: "A domestic VAT payer; the PDF arrived by email but SEF has no invoice with that number. Without the e-invoice in SEF, input VAT cannot be deducted." },
  },
  {
    id: "a4", client: "c2", supplier: "Lab Oprema d.o.o.", invoice: "LO-11-2026-36", amount: 59400, conf: 91, flag: true,
    sr: { kind: "PIB ne prolazi kontrolnu cifru", suggestion: "Ispravi PIB u 108264938 (iz matičnih podataka dobavljača)", reason: "Skenirani PIB 108284938 nema ispravnu kontrolnu cifru. Naziv, adresa i tekući račun odgovaraju dobavljaču sa PIB-om 108264938; skener je verovatno pogrešno pročitao jednu cifru." },
    en: { kind: "Tax ID fails the check digit", suggestion: "Correct the tax ID to 108264938 (from supplier master data)", reason: "The scanned tax ID 108284938 has an invalid check digit. Name, address and bank account match the supplier with tax ID 108264938; the scan most likely misread one digit." },
  },
  {
    id: "a5", client: "c6", supplier: "Labortechnik Weber GmbH", invoice: "2026-4418", amount: 3850, cur: "EUR", conf: 86, flag: false,
    sr: { kind: "Strani dobavljač: interni obračun PDV-a", suggestion: "Knjiži uz interni obračun PDV-a 20%, srednji kurs NBS na dan prometa 117,15", reason: "Usluga servisa opreme iz inostranstva, bez PDV-a na fakturi. Poreski dužnik je primalac; AI predlaže kurs i konta, računovođa potvrđuje." },
    en: { kind: "Foreign supplier: reverse-charge VAT", suggestion: "Post with 20% reverse-charge VAT, NBS middle rate on the supply date 117.15", reason: "Equipment service from abroad, no VAT on the invoice. The recipient owes the VAT; AI proposes the rate and accounts, the accountant confirms." },
  },
  {
    id: "a6", client: "c5", supplier: "Armatura Kragujevac d.o.o.", invoice: "AK-778", amount: 216000, conf: 72, flag: true,
    sr: { kind: "Količina veća od narudžbenice", suggestion: "Odobri 100 t prema narudžbenici NAR-311, zatraži knjižno odobrenje za 20 t", reason: "Faktura glasi na 120 t, a narudžbenica i prijemnica na 100 t. Cena po toni odgovara ugovoru. Niska pouzdanost: moguće je da je razlika dogovorena usmeno." },
    en: { kind: "Quantity above the purchase order", suggestion: "Approve 100 t per PO NAR-311, request a credit note for 20 t", reason: "The invoice is for 120 t; the PO and goods receipt say 100 t. The price per tonne matches the contract. Low confidence: the difference may have been agreed verbally." },
  },
];

const MANUAL = [
  { client: "c3", supplier: "Pekara Zora", amount: 18360, channel: "scan",
    sr: { reason: "Skeniran račun: datum i iznos PDV-a nisu čitljivi, potreban je original", owner: "Klijent" },
    en: { reason: "Scanned receipt: date and VAT amount are unreadable, the original is needed", owner: "Client" } },
  { client: "c1", supplier: "Servis Mehanizacija d.o.o.", amount: 66000, channel: "sef",
    sr: { reason: "Nije navedeno mesto troška; usluga može biti za bilo koju od dve farme", owner: "Klijent" },
    en: { reason: "No cost centre given; the service could be for either of two farms", owner: "Client" } },
  { client: "c4", supplier: "Inverter Tech d.o.o.", amount: 1200000, channel: "sef",
    sr: { reason: "Avansna faktura po ugovoru: PDV na avans, kasnije konačna faktura", owner: "Poreski savetnik" },
    en: { reason: "Advance invoice under a contract: VAT on the advance, final invoice later", owner: "Tax advisor" } },
];

// Posting created by approving a1 (split VAT rate).
const POSTING = [
  { acct: "5120", sr: "Troškovi materijala", en: "Material costs", d: 120000, c: 0 },
  { acct: "2700", sr: "PDV u primljenim fakturama, opšta stopa", en: "Input VAT, standard rate", d: 19200, c: 0 },
  { acct: "2710", sr: "PDV u primljenim fakturama, posebna stopa", en: "Input VAT, reduced rate", d: 2400, c: 0 },
  { acct: "4350", sr: "Dobavljači u zemlji", en: "Domestic suppliers", d: 0, c: 141600 },
];

const FLOW = {
  sr: [
    "Okidač: nova faktura u SEF-u (API) ili novi mejl u deljenom sandučetu",
    "SEF XML se čita direktno; PDF i sken idu na AI izdvajanje polja (Claude)",
    "Provere: PIB, PDV, duplikat, SEF, narudžbenica (Power Automate izrazi + matični podaci)",
    "Izuzeci idu računovođi na odobrenje u Teams (Approvals)",
    "Knjiženje u ERP klijenta + zapis u dnevnik odluka",
    "Pregled spremnosti za PDV prijavu po klijentu (Power BI)",
  ],
  en: [
    "Trigger: a new invoice in SEF (API) or a new email in a shared mailbox",
    "SEF XML is read directly; PDFs and scans go to AI field extraction (Claude)",
    "Checks: tax ID, VAT, duplicate, SEF, purchase order (Power Automate expressions + master data)",
    "Exceptions go to an accountant for approval in Teams (Approvals)",
    "Post to the client's ERP + write the decision log",
    "VAT-return readiness overview per client (Power BI)",
  ],
};

const RAI = {
  sr: [
    "AI ne knjiži: samo predlaže, odobrava računovođa",
    "SEF e-fakture ne idu na AI, čitaju se direktno",
    "Podaci jednog klijenta se nikad ne mešaju sa podacima drugog",
    "Svako polje i svaki predlog imaju pouzdanost; niska pouzdanost se posebno označava",
    "Dnevnik odluka: ko je odobrio, kada i šta je proknjiženo, spreman za reviziju",
  ],
  en: [
    "AI does not post: it only suggests, an accountant approves",
    "SEF e-invoices do not go to AI; they are read directly",
    "One client's data is never mixed with another client's",
    "Every field and every suggestion has a confidence level; low confidence is flagged",
    "Decision log: who approved, when and what was posted, ready for audit",
  ],
};

// Low-confidence threshold (percent): fields and suggestions below it go to a person (see app.js renderSample / renderAi).
const LOW_CONF = 75;

// Issue #13: from need to requirement.
const NEED = {
  sr: {
    title: "Od potrebe do zahteva",
    need: "Računovođe agencije ručno prepisuju ulazne fakture iz tri kanala u tabelu i ERP, troše sate svakog meseca i greše; potrebno je da se fakture čitaju, proveravaju i knjiže uz odobrenje čoveka tamo gde nešto ne štima.",
    storiesTitle: "Korisničke priče",
    stories: [
      { who: "Kao računovođa želim da se SEF e-fakture čitaju bez prepisivanja.", given: "stigla je e-faktura u SEF-u", when: "pokrenem obradu", then: "sva polja su popunjena iz XML-a sa pouzdanošću 100% i nema ručnog unosa." },
      { who: "Kao računovođa želim da AI izdvoji polja iz PDF-a i skena.", given: "faktura je stigla kao PDF ili sken", when: "AI pročita dokument", then: "svako polje ima pouzdanost, a polje ispod 75% je označeno i ne knjiži se automatski." },
      { who: "Kao računovođa želim da pravila uhvate greške pre knjiženja.", given: "faktura ima neispravan PIB, PDV koji ne odgovara stopi ili je duplikat", when: "se pokrenu provere", then: "faktura se zaustavlja sa jasnim razlogom i ide na izuzetke." },
      { who: "Kao računovođa želim da odlučim o predlogu AI-ja.", given: "faktura je na listi izuzetaka sa predlogom", when: "kliknem Odobri ili Odbij", then: "odluka se beleži sa korisnikom i vremenom, može se poništiti, a knjiži se samo odobreno." },
      { who: "Kao voditelj agencije želim izvoz u ERP.", given: "su sve fakture obrađene", when: "izvezem rezultat", then: "dobijam datoteku za knjiženje u dogovorenom rasporedu polja." },
    ],
    ioTitle: "Ulazi i izlazi",
    inputs: "Ulazi: SEF e-fakture (XML, UBL), PDF iz zajedničkog sandučeta, skenirani papir, matični podaci dobavljača, narudžbenice i prijemnice.",
    outputs: "Izlazi: datoteka za knjiženje u ERP-u, dnevnik odluka, lista otvorenih stavki po klijentu.",
    layoutTitle: "Datoteka za knjiženje u ERP-u (jedan red po stavci knjiženja)",
    hField: "Polje", hType: "Tip", hExample: "Primer",
    excel: "Zamenjuje Excel radni list „Ulazne_nov“, kolone A–H: Datum, Dobavljač, PIB, Broj fakture, Osnovica, PDV, Konto, Napomena.",
    gwt: ["Dato", "Kada", "Onda"],
  },
  en: {
    title: "From need to requirement",
    need: "The firm's accountants retype supplier invoices from three channels into a spreadsheet and the ERP, spending hours every month and making mistakes; invoices must be read, checked and posted automatically, with a person approving wherever something does not fit.",
    storiesTitle: "User stories",
    stories: [
      { who: "As an accountant I want SEF e-invoices read without retyping.", given: "an e-invoice has arrived in SEF", when: "I start processing", then: "all fields are filled from the XML with 100% confidence and there is no manual entry." },
      { who: "As an accountant I want AI to extract the fields from PDFs and scans.", given: "an invoice arrived as a PDF or a scan", when: "AI reads the document", then: "every field has a confidence level, and a field below 75% is flagged and not posted automatically." },
      { who: "As an accountant I want rules to catch errors before posting.", given: "an invoice has an invalid tax ID, VAT that does not match the rate, or is a duplicate", when: "the checks run", then: "the invoice is stopped with a clear reason and goes to exceptions." },
      { who: "As an accountant I want to decide on the AI suggestion.", given: "an invoice is on the exceptions list with a suggestion", when: "I click Approve or Reject", then: "the decision is logged with user and time, it can be undone, and only approved items are posted." },
      { who: "As the firm's lead I want an export to the ERP.", given: "all invoices are processed", when: "I export the result", then: "I get a posting file in the agreed field layout." },
    ],
    ioTitle: "Inputs and outputs",
    inputs: "Inputs: SEF e-invoices (XML, UBL), PDFs from the shared mailbox, scanned paper, supplier master data, purchase orders and goods receipts.",
    outputs: "Outputs: a posting file for the ERP, the decision log, a list of open items per client.",
    layoutTitle: "ERP posting file (one row per posting line)",
    hField: "Field", hType: "Type", hExample: "Example",
    excel: "Replaces the Excel worksheet \"Invoices_Nov\", columns A–H: Date, Supplier, Tax ID, Invoice no., Net, VAT, Account, Note.",
    gwt: ["Given", "When", "Then"],
  },
};
// Language-neutral field layout: [field, type, example]
const ERP_LAYOUT = [
  ["doc_no", "string(30)", "VB-2026-0871"],
  ["client_id", "string(6)", "C3"],
  ["supplier_pib", "string(9)", "106552192"],
  ["doc_date", "date", "2026-11-18"],
  ["due_date", "date", "2026-12-18"],
  ["account", "string(4)", "5120"],
  ["debit", "decimal(14,2)", "120000.00"],
  ["credit", "decimal(14,2)", "0.00"],
  ["currency", "char(3)", "RSD"],
  ["vat_code", "string(3)", "S20"],
  ["approved_by", "string(40)", "AP"],
];

// Issue #14: how the AI is set up and tested (pre go-live test set, invented).
const AISETUP = {
  cases: 400, correct: 372, fp: 14, fn: 14, // correct + fp + fn = cases
  threshold: LOW_CONF,
  sr: {
    title: "Kako je AI podešen i testiran",
    promptTitle: "Uputstvo koje AI korak dobija",
    prompt: "Ti pomažeš računovođi da pročita ulaznu fakturu. Izdvoj polja: dobavljač, PIB, broj fakture, datum prometa, valutu, osnovicu, PDV, ukupno i referencu. Za svako polje navedi pouzdanost od 0 do 100. Ako nisi siguran, snizi pouzdanost; nemoj da pogađaš. Ako faktura ne prolazi proveru, predloži rešenje i obrazloži ga u jednoj rečenici. Nikad ne knjiži i ne menjaj matične podatke: odluku donosi računovođa.",
    testTitle: "Test pre puštanja u rad",
    testTag: "Testirano pre puštanja u rad (nije živ model)",
    testNote: "400 izmišljenih istorijskih slučajeva upoređeno sa odlukom računovođe.",
    kCases: "Slučajeva", kAcc: "Tačnost", kFp: "Lažno pozitivni", kFn: "Lažno negativni",
    fpNote: "AI je označio grešku, a računovođa je fakturu prihvatio.",
    fnNote: "AI je propustio grešku koju je računovođa uhvatio.",
    sum: (c, f, n, t) => `${c} tačno + ${f} lažno pozitivnih + ${n} lažno negativnih = ${t}`,
    thr: (p) => `Prag pouzdanosti: ispod ${p}% stavka ide čoveku na proveru.`,
  },
  en: {
    title: "How the AI is set up and tested",
    promptTitle: "The instruction the AI step receives",
    prompt: "You help an accountant read a supplier invoice. Extract these fields: supplier, tax ID, invoice number, supply date, currency, net amount, VAT, total and reference. Give each field a confidence from 0 to 100. If you are unsure, lower the confidence; do not guess. If the invoice fails a check, suggest a resolution and explain it in one sentence. Never post and never change master data: the accountant makes the decision.",
    testTitle: "Test before go-live",
    testTag: "Tested before go-live (not a live model)",
    testNote: "400 invented historical cases compared with the accountant's decision.",
    kCases: "Cases", kAcc: "Accuracy", kFp: "False positives", kFn: "False negatives",
    fpNote: "AI flagged an error, but the accountant accepted the invoice.",
    fnNote: "AI missed an error that the accountant caught.",
    sum: (c, f, n, t) => `${c} correct + ${f} false positives + ${n} false negatives = ${t}`,
    thr: (p) => `Confidence threshold: below ${p}% an item goes to a person for review.`,
  },
};

// Issue #18: impact since go-live (invented). Reusable: months + series per metric.
const IMPACT = {
  months: { en: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"], sr: ["Jun", "Jul", "Avg", "Sep", "Okt", "Nov"] },
  series: [
    { key: "hours", unit: " h", dec: 0, v: [7, 9, 11, 13, 15, 16] },
    { key: "errors", unit: "%", dec: 1, v: [3.8, 3.0, 2.3, 1.7, 1.4, 1.1] },
    { key: "auto", unit: "%", dec: 0, v: [78, 84, 88, 91, 93, 95] },
    { key: "override", unit: "%", dec: 0, v: [18, 16, 14, 12, 11, 9] },
  ],
  sr: {
    title: "Efekat od puštanja u rad (jun–nov 2026)",
    lead: "Izmišljeni podaci za pilot sa 6 klijenata, mesec po mesecu.",
    labels: { hours: "Ušteđeni sati", errors: "Stopa ručnih grešaka", auto: "Udeo automatski", override: "Stopa odbijanja (čovek odbije predlog AI-ja)" },
    reasonsTitle: "Tri najčešća razloga odbijanja",
    improveTitle: "Predloženo poboljšanje",
    reasons: [
      { r: "Pogrešan konto za usluge sa više namena", n: "38%", fix: "Dodati pravilo konta po dobavljaču i mestu troška." },
      { r: "Predloženi kurs nije na dan prometa", n: "27%", fix: "Uzimati srednji kurs NBS strogo na dan prometa." },
      { r: "Dobavljač pogrešno spojen sa sličnim nazivom", n: "21%", fix: "Spajati dobavljača samo po PIB-u, nikad po nazivu." },
    ],
  },
  en: {
    title: "Impact since go-live (Jun–Nov 2026)",
    lead: "Invented data for a pilot with 6 clients, month by month.",
    labels: { hours: "Hours saved", errors: "Manual error rate", auto: "Share automated", override: "Override rate (a person rejects the AI suggestion)" },
    reasonsTitle: "Top 3 override reasons",
    improveTitle: "Improvement proposed",
    reasons: [
      { r: "Wrong account for multi-purpose services", n: "38%", fix: "Add an account rule per supplier and cost centre." },
      { r: "Suggested rate was not on the supply date", n: "27%", fix: "Use the NBS middle rate strictly on the supply date." },
      { r: "Supplier matched to a similarly named one", n: "21%", fix: "Match suppliers by tax ID only, never by name." },
    ],
  },
};

// Issue #17: training and support content (rendered by help.html). deep = demo screen number (1-5).
const HELP = {
  sr: {
    title: "Kako se koristi: ulazne fakture",
    lead: "Šest koraka kroz demo. Svaki korak vodi na odgovarajući ekran.",
    openStep: "Otvori ekran",
    back: "← Nazad na demo",
    stepsTitle: "Koraci",
    steps: [
      { t: "Pregledaj prijem", d: "Vidi koliko je faktura stiglo za svakog klijenta i kojim kanalom (SEF, PDF, sken).", deep: 1 },
      { t: "Pogledaj kako AI čita", d: "Izaberi uzorak i pogledaj izdvojena polja. Polje ispod 75% je označeno.", deep: 2 },
      { t: "Pregledaj provere", d: "Pravila proveravaju PIB, PDV, duplikat, SEF i narudžbenicu. Kvačica znači da je prošlo.", deep: 3 },
      { t: "Odluči o izuzecima", d: "Pročitaj predlog i razlog, pa klikni Odobri ili Odbij. Ništa se ne knjiži bez odobrenja.", deep: 4 },
      { t: "Proveri rezultat i evidenciju", d: "Pogledaj ušteđeno vreme, efekat od puštanja u rad i evidenciju odluka.", deep: 5 },
      { t: "Izvezi", d: "Na ekranu Rezultat klikni „Izvezi u Excel (CSV)“ za datoteku sa tačkom i zarezom.", deep: 5 },
    ],
    cheatTitle: "Pregled na jednoj strani",
    cheat: [
      ["Boje pouzdanosti", "zeleno 90% i više, plavo 75–89%, žuto ispod 75% (ide čoveku)"],
      ["Oznake provera", "✓ prošlo, ✗ palo, ! pregledati, – nije primenljivo"],
      ["Odobri / Odbij", "Odobri prihvata predlog, Odbij ga ostavlja otvorenim"],
      ["Poništi", "Vraća odluku na čekanje; poništavanje se beleži"],
      ["Izvoz", "CSV sa tačkom i zarezom, otvara se u Excelu"],
      ["Rok", "PDV prijava do 15.12.2026"],
    ],
    faqTitle: "Česta pitanja",
    faq: [
      { q: "Šta da radim kad AI nije siguran?", a: "Stavka sa pouzdanošću ispod 75% je označena i ne knjiži se sama. Otvori originalni dokument, uporedi polje, pa odobri, ispravi ili odbij. Ako ne možeš da odlučiš, ostavi je otvorenom i dodeli je klijentu ili poreskom savetniku." },
      { q: "Kako da poništim odobrenje?", a: "Na kartici izuzetka klikni „Poništi“ pored oznake „Odobreno“. Stavka se vraća na čekanje, a poništavanje se upisuje u evidenciju odluka." },
      { q: "Može li AI da proknjiži fakturu sam?", a: "Ne. AI samo predlaže, a svako knjiženje odobrava računovođa." },
      { q: "Gde vidim ko je šta odobrio?", a: "Na ekranu Rezultat, u evidenciji odluka: vreme, korisnik, klijent i faktura." },
      { q: "Zašto se SEF fakture ne šalju AI-ju?", a: "Čitaju se direktno iz XML-a, pa su tačne i bez AI-ja." },
    ],
    print: "Odštampaj pregled",
  },
  en: {
    title: "How to use this: supplier invoices",
    lead: "Six steps through the demo. Each step opens the matching screen.",
    openStep: "Open this screen",
    back: "← Back to the demo",
    stepsTitle: "Steps",
    steps: [
      { t: "Review the intake", d: "See how many invoices arrived for each client and through which channel (SEF, PDF, scan).", deep: 1 },
      { t: "See how AI reads", d: "Pick a sample and look at the extracted fields. A field below 75% is flagged.", deep: 2 },
      { t: "Review the checks", d: "Rules check the tax ID, VAT, duplicates, SEF and the purchase order. A tick means passed.", deep: 3 },
      { t: "Decide on the exceptions", d: "Read the suggestion and the reason, then click Approve or Reject. Nothing is posted without approval.", deep: 4 },
      { t: "Check the result and the log", d: "See the time saved, the impact since go-live and the audit log.", deep: 5 },
      { t: "Export", d: "On the Result screen click \"Export to Excel (CSV)\" for a semicolon-separated file.", deep: 5 },
    ],
    cheatTitle: "One-page cheat sheet",
    cheat: [
      ["Confidence colours", "green 90% and above, blue 75–89%, amber below 75% (goes to a person)"],
      ["Check marks", "✓ passed, ✗ failed, ! review, – not applicable"],
      ["Approve / Reject", "Approve accepts the suggestion, Reject leaves it open"],
      ["Undo", "Returns the decision to pending; the undo is logged"],
      ["Export", "CSV with semicolons, opens in Excel"],
      ["Deadline", "VAT return due 15 Dec 2026"],
    ],
    faqTitle: "Frequently asked questions",
    faq: [
      { q: "What do I do when the AI is unsure?", a: "An item with confidence below 75% is flagged and is never posted on its own. Open the original document, compare the field, then approve, correct or reject. If you cannot decide, leave it open and assign it to the client or the tax advisor." },
      { q: "How do I undo an approval?", a: "On the exception card click \"Undo\" next to the \"Approved\" tag. The item goes back to pending and the undo is written to the audit log." },
      { q: "Can the AI post an invoice by itself?", a: "No. AI only suggests; an accountant approves every posting." },
      { q: "Where can I see who approved what?", a: "On the Result screen, in the audit log: time, user, client and invoice." },
      { q: "Why are SEF invoices not sent to the AI?", a: "They are read directly from the XML, so they are exact without AI." },
    ],
    print: "Print the cheat sheet",
  },
};
