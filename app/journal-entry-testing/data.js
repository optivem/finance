// All data is invented for demonstration purposes.
// Serbian strings are written in Latin script and shown in Cyrillic (shared/cyrillic.js).

const T = {
  en: {
    appName: "Journal entry testing", back: "Back", next: "Next",
    footer: "Demo with invented data. The finance team's pre-audit check; the audit itself stays independent.",
    helpLink: "How to use this demo",
    steps: ["Clients", "Rules", "Review flags", "Result"],
    s0Title: "Journal entry testing, November 2026",
    s0Lead: "Before the audit, the finance team tests every entry of the November journal against five rules. The AI adds a risk score. A person decides each flag.",
    frame: "This is the finance team's own pre-audit check. It does not replace the audit, which stays independent of the finance function.",
    clientsTitle: "Journals tested, 28 Nov 2026",
    kClients: "Clients", kEntries: "Entries tested", kFlags: "Flags raised", kDecided: "Flags decided",
    cCols: { client: "Client", entries: "Entries", flagged: "Flagged", decided: "Decided", coverage: "Coverage", findings: "Findings" },
    openBtnShort: "Open", openBtn: "Start with the first client →",
    s1Title: "2. Rules and journal",
    s1Lead: "Five plain rules run over every entry of the client's November journal. Nothing is sampled: all entries are tested.",
    clientLabel: "Client",
    kEntriesC: "Entries", kValue: "Value tested (RSD)", kFlaggedE: "Entries flagged", kFlagsC: "Flags",
    rulesTitle: "The five rules",
    rule: {
      wk: "Weekend or public holiday", rd: "Round amount", pr: "Unusual account pair", rp: "Rare poster, manual entry", cl: "Last 2 days before close",
    },
    ruleDesc: {
      wk: "Posting date is a Saturday, a Sunday or a Serbian public holiday (11 Nov, Armistice Day).",
      rd: "The amount is 50,000 RSD or more, is a whole number and ends in 0000.",
      pr: "The debit and credit accounts are a pair that this client's normal postings do not use.",
      rp: "A manual entry by a user who posted 2 entries or fewer this month.",
      cl: "Dated 27 or 28 Nov, the last 2 days before the 30 Nov close cut-off.",
    },
    ruleCount: (n) => `${n} flagged`,
    popTitle: "Journal entries",
    cols: { doc: "Entry", text: "Description", date: "Date", amount: "Amount (RSD)", accts: "Debit / credit", user: "Posted by", flags: "Flags" },
    noFlags: "No flags", manual: "manual", auto: "automatic",
    showAll: "Show all entries", showFirst: "Show fewer entries", shownOf: (a, b) => `Showing ${a} of ${b} entries.`,
    s2Title: "3. Review the flags",
    s2Lead: "Each flagged entry shows an AI risk score with a reason. Decide every flag: keep it as a finding with a note, or clear it with a reason.",
    guard: "The AI only scores and explains. It never changes or posts an entry. Low-confidence scores are marked: check the source documents.",
    hideDone: "Hide decided flags", showDone: "Show decided flags",
    risk: "AI risk score", confidence: "confidence", lowConf: "Low confidence: check the source documents before you decide.",
    riskReason: (list) => `Combined risk: ${list}.`,
    why: { wk: "posted outside working days", rd: "round amount", pr: "account pair not seen in normal postings", rp: "manual entry by a rare poster", cl: "posted just before close" },
    dr: "Dr", cr: "Cr",
    dWeekend: (day, date) => `Posted on a ${day}, ${date}.`,
    dHoliday: (date) => `Posted on ${date}, Armistice Day (public holiday).`,
    dRound: (a) => `${a} RSD is a whole round figure.`,
    dPair: (d, c) => `Debit ${d} against credit ${c} does not occur in this client's normal postings.`,
    dRare: (u, n) => `Manual entry by ${u}, who made ${n} ${n === 1 ? "entry" : "entries"} this month.`,
    dClose: (date) => `Dated ${date}; the close cut-off is 30 Nov.`,
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    btnFinding: "Keep as finding", btnClear: "Clear",
    noteLabel: "Note for the finding", notePh: "What is wrong and who follows up", noteErr: "Write a short note first.",
    reasonLabel: "Reason for clearing",
    clearReasons: ["Approved in writing by the owner", "Recurring posting on an agreed schedule", "Source document supports the amount", "Weekend or holiday work was planned", "Checked against the source by the accountant"],
    save: "Save decision", cancel: "Cancel", undo: "Undo",
    tFinding: "Finding", tClear: "Cleared", tOpen: "Open",
    doneTitle: "All flags decided", doneText: "Every flag of this client has a decision. Nothing is left to review here.",
    doneGo: "See the result", hasOpen: (n) => `${n} flags still open for this client.`,
    s3Title: "4. Result",
    s3Lead: "Coverage, findings by rule, time saved compared with manual sampling, and the decision log you can hand to the auditors.",
    kTested: "Entries tested", kTestedV: "Value tested (RSD)", kFlagsR: "Flags raised", kDecidedR: "Flags decided", kFindings: "Findings", kFindingsV: "Findings value (RSD)", kOpenR: "Flags still open", kSaved: "Time saved",
    covTitle: "Coverage",
    covThis: "This test: all entries", covManual: "Manual sample: 20 per client",
    covNote: (n, p) => `A manual sample of 20 entries per client would have looked at about ${p}% of the ${n} entries.`,
    ruleTitle: "Findings by rule",
    rCols: { rule: "Rule", flagged: "Flagged", findings: "Findings", cleared: "Cleared", open: "Open" },
    timeTitle: "Time compared with manual sampling",
    timeManual: "Manual sampling", timeAuto: "This test",
    timeNote: "Manual: 20 entries per client at 8 min each. Here: 5 min setup per client plus 3 min per flag.",
    perMonth: (h) => `About ${h} h saved on this month's close.`,
    raiTitle: "Responsible AI",
    rai: [
      "Rules decide what is flagged. The AI only adds a score and a reason.",
      "A person decides every flag. Nothing is changed or posted automatically.",
      "Low-confidence scores are marked and sent to the source documents.",
      "Only the fields needed for the score are sent to the AI: accounts, amount, date, user.",
      "Every decision is logged with the time, the user and the note.",
    ],
    auditTitle: "Decision log", auditLead: "Every decision and undo is logged with the time, the user and the note. Newest first. This log can be handed to the auditors.",
    auditEmpty: "No decisions yet. Decide a flag in step 3.",
    auditAct: { finding: "Finding", clear: "Cleared", undone: "Undone" },
    auditUser: "Jovana Ilić (accountant)",
    export: "Export decision log (CSV)",
    ins: {
      coverage: (n, v, p) => `All ${n} entries of the six clients, worth ${v} RSD, were tested. A manual sample would have covered about ${p}% of them.`,
      flags: (f, e, d, o) => `The rules raised ${f} flags on ${e} entries. ${d} are decided and ${o} are still open.`,
      findings: (k, v) => k ? `${k} flags were kept as findings, on entries worth ${v} RSD.` : "No flag has been kept as a finding yet.",
    },
    insLabel: { coverage: "Coverage", flags: "Flags", findings: "Findings" },
    insBasis: { entries: "Entries tested", value: "Value tested (RSD)", sample: "Manual sample", flags: "Flags raised", ent: "Entries flagged", dec: "Decided", open: "Open", find: "Findings", fv: "Findings value (RSD)" },
    help: {
      title: "How to use this",
      lead: "Four steps through the demo, a one-page cheat sheet and answers to common questions.",
      open: "Open the demo", back: "← Back to the demo",
      stepsTitle: "Steps", go: "Go to step",
      steps: [
        { t: "Pick a client", d: "The overview shows all six clients with entries, flags and decisions." },
        { t: "Look at the rules", d: "Five rules test every entry of the November journal. Check the entries and their flags." },
        { t: "Decide each flag", d: "Read the AI risk score and reason, then keep the flag as a finding with a note or clear it with a reason." },
        { t: "Check the result and export", d: "See coverage, findings by rule, the time saved and the decision log, then export the CSV." },
      ],
      cheatTitle: "One-page cheat sheet", print: "Print the cheat sheet",
      cheat: [
        "Rules flag, the AI scores, a person decides.",
        "One entry can carry several flags. Each flag gets its own decision.",
        "Keep as finding needs a note. Clear needs a reason.",
        "Low-confidence scores are marked: check the source documents.",
        "Undo puts the flag back to open and is logged.",
        "Export CSV: semicolon, UTF-8, opens in Excel.",
        "This is the finance team's pre-audit check, not the audit.",
      ],
      faqTitle: "Common questions",
      faq: [
        { q: "Does this replace the audit?", a: "No. It is the finance team's own check before the audit. The audit stays independent of the finance function." },
        { q: "What if the AI is not sure?", a: "Low-confidence scores are marked. Check the source documents before you decide, and do not clear a flag on a hunch." },
        { q: "Can the AI change an entry?", a: "No. It only scores and explains. Entries are never changed or posted here." },
        { q: "Where do I see who decided what?", a: "In step 4, in the decision log. The same data is in the CSV export." },
      ],
    },
  },
  sr: {
    appName: "Testiranje knjiženja", back: "Nazad", next: "Dalje",
    footer: "Demo sa izmišljenim podacima. Provera finansijskog tima pre revizije; sama revizija ostaje nezavisna.",
    helpLink: "Kako se koristi ovaj demo",
    steps: ["Klijenti", "Pravila", "Pregled oznaka", "Rezultat"],
    s0Title: "Testiranje knjiženja, novembar 2026",
    s0Lead: "Pre revizije finansijski tim testira svako knjiženje iz novembarskog dnevnika prema pet pravila. AI dodaje ocenu rizika. Svaku oznaku rešava čovek.",
    frame: "Ovo je sopstvena provera finansijskog tima pre revizije. Ne zamenjuje reviziju, koja ostaje nezavisna od finansijske funkcije.",
    clientsTitle: "Testirani dnevnici, 28.11.2026",
    kClients: "Klijenata", kEntries: "Testiranih knjiženja", kFlags: "Podignutih oznaka", kDecided: "Rešenih oznaka",
    cCols: { client: "Klijent", entries: "Knjiženja", flagged: "Označeno", decided: "Rešeno", coverage: "Pokrivenost", findings: "Nalazi" },
    openBtnShort: "Otvori", openBtn: "Počnite sa prvim klijentom →",
    s1Title: "2. Pravila i dnevnik",
    s1Lead: "Pet jednostavnih pravila prolazi kroz svako knjiženje novembarskog dnevnika klijenta. Nema uzorka: testira se sve.",
    clientLabel: "Klijent",
    kEntriesC: "Knjiženja", kValue: "Testirana vrednost (RSD)", kFlaggedE: "Označenih knjiženja", kFlagsC: "Oznaka",
    rulesTitle: "Pet pravila",
    rule: {
      wk: "Vikend ili državni praznik", rd: "Okrugao iznos", pr: "Neuobičajen par konta", rp: "Ručno knjiženje retkog korisnika", cl: "Poslednja 2 dana pre zatvaranja",
    },
    ruleDesc: {
      wk: "Datum knjiženja je subota, nedelja ili državni praznik u Srbiji (11. novembar, Dan primirja).",
      rd: "Iznos je 50.000 RSD ili veći, ceo broj i završava se sa 0000.",
      pr: "Konto duguje i konto potražuje čine par koji redovna knjiženja ovog klijenta ne koriste.",
      rp: "Ručno knjiženje korisnika koji je ovog meseca knjižio 2 puta ili manje.",
      cl: "Datirano 27. ili 28. novembra, poslednja 2 dana pre roka za zatvaranje 30. novembra.",
    },
    ruleCount: (n) => `označeno: ${n}`,
    popTitle: "Knjiženja u dnevniku",
    cols: { doc: "Knjiženje", text: "Opis", date: "Datum", amount: "Iznos (RSD)", accts: "Duguje / potražuje", user: "Knjižio", flags: "Oznake" },
    noFlags: "Bez oznaka", manual: "ručno", auto: "automatski",
    showAll: "Prikaži sva knjiženja", showFirst: "Prikaži manje knjiženja", shownOf: (a, b) => `Prikazano ${a} od ${b} knjiženja.`,
    s2Title: "3. Pregled oznaka",
    s2Lead: "Svako označeno knjiženje ima AI ocenu rizika sa razlogom. Odlučite o svakoj oznaci: zadržite je kao nalaz uz napomenu ili je razrešite uz razlog.",
    guard: "AI samo ocenjuje i objašnjava. Nikada ne menja i ne knjiži. Ocene niske pouzdanosti su označene: proverite izvorne dokumente.",
    hideDone: "Sakrij rešene oznake", showDone: "Prikaži rešene oznake",
    risk: "AI ocena rizika", confidence: "pouzdanost", lowConf: "Niska pouzdanost: proverite izvorne dokumente pre odluke.",
    riskReason: (list) => `Zbirni rizik: ${list}.`,
    why: { wk: "knjiženo van radnih dana", rd: "okrugao iznos", pr: "par konta koji se ne viđa u redovnim knjiženjima", rp: "ručno knjiženje retkog korisnika", cl: "knjiženo neposredno pre zatvaranja" },
    dr: "Dug.", cr: "Pot.",
    dWeekend: (day, date) => `Knjiženo u dan: ${day}, ${date}.`,
    dHoliday: (date) => `Knjiženo ${date}, na Dan primirja (državni praznik).`,
    dRound: (a) => `${a} RSD je ceo okrugao iznos.`,
    dPair: (d, c) => `Duguje ${d} prema potražuje ${c} ne javlja se u redovnim knjiženjima ovog klijenta.`,
    dRare: (u, n) => `Ručno knjiženje korisnika ${u}, koji je ovog meseca knjižio ${n} puta.`,
    dClose: (date) => `Datirano ${date}; rok za zatvaranje je 30. novembar.`,
    days: ["nedelja", "ponedeljak", "utorak", "sreda", "četvrtak", "petak", "subota"],
    btnFinding: "Zadrži kao nalaz", btnClear: "Razreši",
    noteLabel: "Napomena uz nalaz", notePh: "Šta nije u redu i ko preuzima", noteErr: "Prvo upišite kratku napomenu.",
    reasonLabel: "Razlog razrešenja",
    clearReasons: ["Vlasnik je pismeno odobrio", "Redovno knjiženje po dogovorenom rasporedu", "Izvorni dokument potvrđuje iznos", "Rad vikendom ili praznikom je bio planiran", "Računovođa je proverio prema izvoru"],
    save: "Sačuvaj odluku", cancel: "Odustani", undo: "Poništi",
    tFinding: "Nalaz", tClear: "Razrešeno", tOpen: "Otvoreno",
    doneTitle: "Sve oznake su rešene", doneText: "Svaka oznaka ovog klijenta ima odluku. Ovde nema ništa više za pregled.",
    doneGo: "Pogledaj rezultat", hasOpen: (n) => `Još otvorenih oznaka za ovog klijenta: ${n}.`,
    s3Title: "4. Rezultat",
    s3Lead: "Pokrivenost, nalazi po pravilu, ušteda vremena u odnosu na ručno uzorkovanje i dnevnik odluka koji možete predati revizorima.",
    kTested: "Testiranih knjiženja", kTestedV: "Testirana vrednost (RSD)", kFlagsR: "Podignutih oznaka", kDecidedR: "Rešenih oznaka", kFindings: "Nalaza", kFindingsV: "Vrednost nalaza (RSD)", kOpenR: "Još otvorenih oznaka", kSaved: "Ušteda vremena",
    covTitle: "Pokrivenost",
    covThis: "Ovaj test: sva knjiženja", covManual: "Ručni uzorak: 20 po klijentu",
    covNote: (n, p) => `Ručni uzorak od 20 knjiženja po klijentu pokrio bi oko ${p}% od ${n} knjiženja.`,
    ruleTitle: "Nalazi po pravilu",
    rCols: { rule: "Pravilo", flagged: "Označeno", findings: "Nalazi", cleared: "Razrešeno", open: "Otvoreno" },
    timeTitle: "Vreme u odnosu na ručno uzorkovanje",
    timeManual: "Ručno uzorkovanje", timeAuto: "Ovaj test",
    timeNote: "Ručno: 20 knjiženja po klijentu po 8 min. Ovde: 5 min pripreme po klijentu plus 3 min po oznaci.",
    perMonth: (h) => `Oko ${h} h uštede na zatvaranju ovog meseca.`,
    raiTitle: "Odgovorna upotreba AI",
    rai: [
      "Pravila odlučuju šta se označava. AI samo dodaje ocenu i razlog.",
      "Svaku oznaku rešava čovek. Ništa se ne menja i ne knjiži automatski.",
      "Ocene niske pouzdanosti su označene i šalju se na izvorne dokumente.",
      "AI-ju se šalju samo polja potrebna za ocenu: konta, iznos, datum, korisnik.",
      "Svaka odluka se beleži sa vremenom, korisnikom i napomenom.",
    ],
    auditTitle: "Dnevnik odluka", auditLead: "Svaka odluka i poništavanje beleži se sa vremenom, korisnikom i napomenom. Najnovije je prvo. Ovaj dnevnik možete predati revizorima.",
    auditEmpty: "Još nema odluka. Odlučite o oznaci u koraku 3.",
    auditAct: { finding: "Nalaz", clear: "Razrešeno", undone: "Poništeno" },
    auditUser: "Jovana Ilić (računovođa)",
    export: "Izvezi dnevnik odluka (CSV)",
    ins: {
      coverage: (n, v, p) => `Testirano je svih ${n} knjiženja šest klijenata, vrednosti ${v} RSD. Ručni uzorak pokrio bi oko ${p}% njih.`,
      flags: (f, e, d, o) => `Pravila su podigla ${f} oznaka na ${e} knjiženja. Rešeno je ${d}, a otvoreno ${o}.`,
      findings: (k, v) => k ? `Kao nalaz je zadržano oznaka: ${k}, na knjiženjima vrednosti ${v} RSD.` : "Još nijedna oznaka nije zadržana kao nalaz.",
    },
    insLabel: { coverage: "Pokrivenost", flags: "Oznake", findings: "Nalazi" },
    insBasis: { entries: "Testiranih knjiženja", value: "Testirana vrednost (RSD)", sample: "Ručni uzorak", flags: "Podignutih oznaka", ent: "Označenih knjiženja", dec: "Rešeno", open: "Otvoreno", find: "Nalaza", fv: "Vrednost nalaza (RSD)" },
    help: {
      title: "Kako se koristi",
      lead: "Četiri koraka kroz demo, kratak podsetnik za štampu i odgovori na česta pitanja.",
      open: "Otvori demo", back: "← Nazad na demo",
      stepsTitle: "Koraci", go: "Idi na korak",
      steps: [
        { t: "Izaberite klijenta", d: "Pregled prikazuje svih šest klijenata sa knjiženjima, oznakama i odlukama." },
        { t: "Pogledajte pravila", d: "Pet pravila testira svako knjiženje novembarskog dnevnika. Proverite knjiženja i njihove oznake." },
        { t: "Odlučite o svakoj oznaci", d: "Pročitajte AI ocenu rizika i razlog, pa oznaku zadržite kao nalaz uz napomenu ili je razrešite uz razlog." },
        { t: "Proverite rezultat i izvezite", d: "Pogledajte pokrivenost, nalaze po pravilu, uštedu vremena i dnevnik odluka, pa izvezite CSV." },
      ],
      cheatTitle: "Podsetnik na jednoj strani", print: "Štampaj podsetnik",
      cheat: [
        "Pravila označavaju, AI ocenjuje, osoba odlučuje.",
        "Jedno knjiženje može imati više oznaka. Svaka oznaka ima svoju odluku.",
        "Zadrži kao nalaz traži napomenu. Razreši traži razlog.",
        "Ocene niske pouzdanosti su označene: proverite izvorne dokumente.",
        "Poništi vraća oznaku na otvoreno i beleži se u dnevniku.",
        "Izvoz CSV: tačka-zarez, UTF-8, otvara se u Excelu.",
        "Ovo je provera finansijskog tima pre revizije, nije revizija.",
      ],
      faqTitle: "Česta pitanja",
      faq: [
        { q: "Da li ovo zamenjuje reviziju?", a: "Ne. To je sopstvena provera finansijskog tima pre revizije. Revizija ostaje nezavisna od finansijske funkcije." },
        { q: "Šta ako AI nije siguran?", a: "Ocene niske pouzdanosti su označene. Proverite izvorne dokumente pre odluke i ne razrešavajte oznaku po osećaju." },
        { q: "Može li AI da izmeni knjiženje?", a: "Ne. Samo ocenjuje i objašnjava. Knjiženja se ovde nikada ne menjaju i ne knjiže." },
        { q: "Gde vidim ko je šta odlučio?", a: "U koraku 4, u dnevniku odluka. Isti podaci idu u izvoz CSV." },
      ],
    },
  },
};

// ---- Chart of accounts (Serbian kontni okvir, invented selection) ----
const ACCT = {
  "0290": { en: "Accumulated depreciation, equipment", sr: "Ispravka vrednosti opreme" },
  "2040": { en: "Customers in the country", sr: "Kupci u zemlji" },
  "2050": { en: "Receivables from employees", sr: "Potraživanja od zaposlenih" },
  "2410": { en: "Current account", sr: "Tekući račun" },
  "2700": { en: "Input VAT", sr: "Prethodni porez (PDV)" },
  "4350": { en: "Suppliers in the country", sr: "Dobavljači u zemlji" },
  "4500": { en: "Net salaries payable", sr: "Obaveze za neto zarade" },
  "5130": { en: "Fuel and energy costs", sr: "Troškovi goriva i energije" },
  "5200": { en: "Gross salaries", sr: "Troškovi zarada" },
  "5320": { en: "Services costs", sr: "Troškovi usluga" },
  "5330": { en: "Rent costs", sr: "Troškovi zakupnine" },
  "5400": { en: "Depreciation costs", sr: "Troškovi amortizacije" },
  "5502": { en: "Entertainment costs", sr: "Troškovi reprezentacije" },
  "6140": { en: "Sales of goods", sr: "Prihodi od prodaje robe" },
};

// Account pairs that normal postings use. Anything else trips the "unusual account pair" rule.
const NORMAL_PAIRS = ["2040/6140", "5130/4350", "5320/4350", "2700/4350", "4350/2410", "2410/2040", "5330/4350", "5200/4500", "4500/2410", "5400/0290"];

// Serbian public holidays in November 2026 that fall on a weekday.
const HOLIDAYS = [11];
const CLOSE_DAYS = [27, 28]; // the last 2 days before the 30 Nov cut-off
const AI_LOW = 75;
const RULES = ["wk", "rd", "pr", "rp", "cl"];
const WEIGHT = { wk: 24, rd: 18, pr: 34, rp: 28, cl: 16 };
const MANUAL_SAMPLE = 20; // entries a person would sample per client by hand

// Six invented clients, the same as on the workspace dashboard.
const CLIENTS = [
  { id: "k1", name: "Agro Ravnica d.o.o.", base: 30, ext: "Stefan Kostić" },
  { id: "k2", name: "Medika Nova d.o.o.", base: 36, ext: "Ivana Marić" },
  { id: "k3", name: "Hotel Obala d.o.o.", base: 32, ext: "Dragan Lukić" },
  { id: "k4", name: "Solar Istok d.o.o.", base: 34, ext: "Milica Vuković" },
  { id: "k5", name: "Gradnja Plus d.o.o.", base: 28, ext: "Petar Nikolić" },
  { id: "k6", name: "Farma Lab d.o.o.", base: 38, ext: "Teodora Radić" },
];
const POOL = ["Jovana Ilić", "Marko Savić", "Ana Petrović", "Luka Jović"];

// Everyday postings used to build a believable journal.
const TPL = [
  { dr: "2040", cr: "6140", lo: 60000, hi: 880000, w: 5, en: "Sales invoice to customer", sr: "Izlazna faktura kupcu" },
  { dr: "5130", cr: "4350", lo: 30000, hi: 240000, w: 3, en: "Fuel and energy invoice", sr: "Faktura za gorivo i energiju" },
  { dr: "5320", cr: "4350", lo: 25000, hi: 310000, w: 3, en: "Services invoice", sr: "Faktura za usluge" },
  { dr: "2700", cr: "4350", lo: 5000, hi: 60000, w: 3, en: "Input VAT on supplier invoice", sr: "Ulazni PDV na fakturi dobavljača" },
  { dr: "4350", cr: "2410", lo: 40000, hi: 420000, w: 4, en: "Payment to supplier", sr: "Plaćanje dobavljaču" },
  { dr: "2410", cr: "2040", lo: 50000, hi: 700000, w: 4, en: "Customer receipt", sr: "Uplata kupca" },
];
const MONTHLY = [
  { dr: "5330", cr: "4350", lo: 90000, hi: 160000, en: "Monthly rent", sr: "Mesečna zakupnina" },
  { dr: "5200", cr: "4500", lo: 380000, hi: 760000, en: "Payroll for the month", sr: "Obračun zarada za mesec" },
  { dr: "4500", cr: "2410", lo: 300000, hi: 600000, en: "Net salary payment", sr: "Isplata neto zarada" },
  { dr: "5400", cr: "0290", lo: 20000, hi: 90000, en: "Monthly depreciation", sr: "Mesečna amortizacija" },
];
// Postings that look odd on purpose (pairs outside NORMAL_PAIRS).
const ODD = [
  { dr: "2050", cr: "6140", en: "Employee advance booked against revenue", sr: "Avans zaposlenog proknjižen na prihod" },
  { dr: "4350", cr: "6140", en: "Supplier balance netted against revenue", sr: "Saldo dobavljača prebijen sa prihodom" },
  { dr: "5502", cr: "2040", en: "Entertainment cost against a customer account", sr: "Reprezentacija na računu kupca" },
  { dr: "4500", cr: "6140", en: "Salary liability booked against revenue", sr: "Obaveza za zarade proknjižena na prihod" },
];
// Each anomaly is built so that it trips a known set of rules. date: day of November 2026.
const ANOMALIES = [
  { t: 3, date: 14, round: 250000, manual: true },                       // weekend + round
  { t: 5, date: 11 },                                                    // public holiday
  { t: 4, date: 18, round: 500000 },                                     // round only
  { odd: 0, date: 5 },                                                   // pair only
  { odd: 1, date: 9, rare: true },                                       // pair + rare poster
  { t: 2, date: 27, rare: true },                                        // rare poster + close
  { t: 0, date: 27 },                                                    // close only
  { odd: 2, date: 28, round: 150000, manual: true },                     // weekend + close + round + pair
  { t: 1, date: 22 },                                                    // weekend only
  { odd: 3, date: 15, manual: true },                                    // weekend + pair
  { t: 0, date: 20, round: 100000 },                                     // round only
];

function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (str) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; };
const WORKDAYS = [2, 3, 4, 5, 6, 9, 10, 12, 13, 16, 17, 18, 19, 20, 23, 24, 25, 26];

// The November journal: generated deterministically from invented templates.
const ENTRIES = (() => {
  const out = [];
  CLIENTS.forEach((c, ci) => {
    const r = rng(1000 + ci * 77);
    const users = POOL.map((_, i) => POOL[(i + ci) % POOL.length]).slice(0, 3);
    const rows = [];
    const amt = (lo, hi) => {
      let a = Math.floor(lo + r() * (hi - lo));
      if (a % 10000 === 0) a += 137;
      return a + Math.round(r() * 99) / 100 + 0.01;
    };
    const total = TPL.reduce((s, x) => s + x.w, 0);
    const pick = () => { let x = r() * total; for (const t of TPL) { x -= t.w; if (x < 0) return t; } return TPL[0]; };
    MONTHLY.forEach((m, i) => rows.push({ d: [2, 24, 26, 25][i], dr: m.dr, cr: m.cr, amount: Math.round(amt(m.lo, m.hi) * 100) / 100, user: users[i % 3], manual: false, en: m.en, sr: m.sr }));
    for (let i = 0; i < c.base; i++) {
      const t = pick();
      rows.push({ d: WORKDAYS[Math.floor(r() * WORKDAYS.length)], dr: t.dr, cr: t.cr, amount: Math.round(amt(t.lo, t.hi) * 100) / 100, user: users[Math.floor(r() * 3)], manual: r() < 0.18, en: t.en, sr: t.sr });
    }
    // 9 to 10 anomalies per client; the rare poster has at most 2 entries.
    const picks = ANOMALIES.map((a, i) => ({ a, i })).filter((x) => (x.i + ci) % 11 !== 10 && (x.i + ci) % 11 !== 9 - (ci % 2)).slice(0, 9 + (ci % 2));
    picks.forEach(({ a }) => {
      const t = a.odd !== undefined ? ODD[a.odd] : TPL[a.t];
      const amount = a.round || Math.round(amt(t.lo || 40000, t.hi || 300000) * 100) / 100;
      rows.push({ d: a.date, dr: t.dr, cr: t.cr, amount: a.round ? a.round : (amount % 1 === 0 ? amount + 0.35 : amount), user: a.rare ? c.ext : users[Math.floor(r() * 3)], manual: !!(a.manual || a.rare), en: t.en, sr: t.sr });
    });
    rows.sort((x, y) => x.d - y.d);
    rows.forEach((e, i) => out.push({ ...e, id: `${c.id}-${i + 1}`, client: ci, doc: `JU-${1000 + ci * 100 + i + 1}` }));
  });
  return out;
})();

// Posts per user and client, used by the rare-poster rule.
const POSTS = {};
ENTRIES.forEach((e) => { const k = e.client + "|" + e.user; POSTS[k] = (POSTS[k] || 0) + 1; });

function flagsOf(e) {
  const f = [];
  const dow = new Date(2026, 10, e.d).getDay();
  if (dow === 0 || dow === 6) f.push({ rule: "wk", kind: "weekend" });
  else if (HOLIDAYS.includes(e.d)) f.push({ rule: "wk", kind: "holiday" });
  if (e.amount >= 50000 && Number.isInteger(e.amount) && e.amount % 10000 === 0) f.push({ rule: "rd" });
  if (!NORMAL_PAIRS.includes(e.dr + "/" + e.cr)) f.push({ rule: "pr" });
  if (e.manual && POSTS[e.client + "|" + e.user] <= 2) f.push({ rule: "rp", n: POSTS[e.client + "|" + e.user] });
  if (CLOSE_DAYS.includes(e.d)) f.push({ rule: "cl" });
  return f;
}

// Combined AI risk per flagged entry: a score (0-100), a confidence and the rules behind it. Invented for the demo.
ENTRIES.forEach((e) => {
  e.flags = flagsOf(e).map((f) => ({ ...f, id: `${e.id}:${f.rule}` }));
  if (e.flags.length) {
    const sum = e.flags.reduce((s, f) => s + WEIGHT[f.rule], 0);
    e.score = Math.min(97, 18 + sum + (e.amount >= 300000 ? 8 : 0) + (e.flags.length > 1 ? 6 : 0));
    e.conf = 64 + (hash(e.id) % 34);
  }
});
const FLAGS = ENTRIES.flatMap((e) => e.flags.map((f) => ({ ...f, entry: e })));
const MON = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
