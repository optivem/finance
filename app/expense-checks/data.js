// All data is invented for demonstration purposes, including the allowance limit and the mileage rate.
// Serbian strings are written in Latin script and shown in Cyrillic (shared/cyrillic.js).

const T = {
  en: {
    appName: "Expense report checks", back: "Back", next: "Next",
    footer: "Demo with invented data. The allowance limit and the mileage rate are invented, not the legal figures.",
    helpLink: "How to use this demo",
    steps: ["Clients", "Rules", "Review", "Result"],
    s0Title: "Travel order checks, November 2026",
    s0Lead: "Each travel order (putni nalog) is checked against six rules before it is reimbursed. The AI only flags purchases that look private or unclear. An approver decides every flag.",
    frame: "The checks and the figures are invented. The daily allowance (dnevnica) limit and the mileage rate are examples, not the legal amounts.",
    clientsTitle: "Travel orders checked, 28 Nov 2026",
    kClients: "Clients", kOrders: "Travel orders", kFlags: "Flags raised", kDecided: "Flags decided",
    cCols: { client: "Client", orders: "Orders", claimed: "Claimed (RSD)", decided: "Decided", saved: "Time saved", flags: "Flags" },
    openBtnShort: "Open", openBtn: "Start with the first client →",
    s1Title: "2. Rules and travel orders",
    s1Lead: "Six plain rules run over every line of every travel order. Nothing is sampled: all lines are checked.",
    clientLabel: "Client",
    kOrdersC: "Travel orders", kLines: "Lines checked", kClaimed: "Claimed (RSD)", kFlagsC: "Flags",
    rulesTitle: "The six rules and the AI check",
    rule: {
      da: "Daily allowance above the limit", km: "Mileage above the rate", od: "Receipt outside the trip dates",
      mr: "Receipt missing", du: "Duplicate line", pl: "Above the client's policy limit", ai: "AI: private or unclear",
    },
    ruleDesc: {
      da: (c, m) => `The daily allowance claimed per day is above the tax-free limit of ${m(ALLOW_LIMIT)} RSD (invented).`,
      km: (c, m) => `Private-car mileage is claimed at more than ${m(KM_LIMIT)} RSD per km (invented rate).`,
      od: () => "The receipt is dated before the trip starts or after it ends.",
      mr: () => "A cost line has no receipt attached. Allowances and mileage need none.",
      du: () => "The same employee, day, type and amount appear twice on one travel order.",
      pl: (c, m) => `This client allows up to ${m(c.hotelCap)} RSD per hotel night and ${m(c.mealCap)} RSD per meal.`,
      ai: () => "The AI reads the description and suggests business, private or unclear. It only suggests; a person decides.",
    },
    ruleCount: (n) => `${n} flagged`,
    popTitle: "Travel orders",
    cols: { no: "Order", who: "Employee", trip: "Trip", dates: "Dates", allow: "Allowance (RSD)", total: "Claimed (RSD)", flags: "Flags" },
    noFlags: "No flags", nights: (n) => `${n} ${n === 1 ? "night" : "nights"}`,
    s2Title: "3. Review the flags",
    s2Lead: "Each flag shows the reason. Return the line to the employee with a note, or accept it with a reason. For AI flags, review the suggestion and confirm it or decide differently.",
    guard: "The AI only flags and explains. It never approves, rejects or pays a claim. Low-confidence suggestions are highlighted: ask the employee or check the receipt.",
    hideDone: "Hide decided flags", showDone: "Show decided flags",
    confidence: "confidence", lowConf: "Low confidence: check the receipt or ask the employee before you decide.",
    aiSays: (s, r) => `AI suggests: ${s}. ${r}`,
    sugg: { business: "business", private: "private", unclear: "unclear" },
    cat: { business: "Business cost", private: "Private, not reimbursed", query: "Unclear, ask the employee" },
    aiWhy: {
      aiP1: "Pharmacy items are rarely a business cost.", aiP2: "Household groceries do not fit a work trip.",
      aiP3: "A dinner for four on a one-person trip looks private.", aiG: "A gift could be for a client or for the employee.",
      aiU: "The description says nothing about the purpose.", aiB: "Looks like office supplies, but the shop is not typical for the trip.",
    },
    dr: { da: (d, r, m) => `${d} days at ${m(r)} RSD a day. The tax-free limit is ${m(ALLOW_LIMIT)} RSD.`,
      km: (km, r, m) => `${km} km at ${m(r)} RSD per km. The tax-free rate is ${m(KM_LIMIT)} RSD.`,
      od: (d, a, b) => `Receipt dated ${d}, but the trip runs ${a} to ${b}.`,
      mr: () => "No receipt is attached to this cost line.",
      du: () => "Same day, type and amount as an earlier line on this order.",
      pl: (what, v, cap, m) => `${what}: ${m(v)} RSD against the client's limit of ${m(cap)} RSD.` },
    plHotel: "Hotel night", plMeal: "Meal",
    btnReturn: "Return to employee", btnAccept: "Accept with reason", btnConfirm: "Review and confirm", btnOther: "Decide differently",
    noteLabel: "Note for the employee", notePh: "What to correct or add", noteErr: "Write a short note first.",
    reasonLabel: "Reason for accepting",
    acceptReasons: ["Approved in writing by the manager", "Receipt supplied afterwards", "Client policy exception granted", "Checked against the booking, correct", "Duplicate was a second real purchase"],
    catLabel: "Category", catPh: "Choose a category", catErr: "Choose a category first.",
    noteDiffLabel: "Note (needed when you change the AI suggestion)", noteDiffErr: "Write a short note to explain why you decided differently.",
    save: "Save decision", cancel: "Cancel", undo: "Undo",
    tReturned: "Returned", tAccepted: "Accepted", tOpen: "Open", tConfirmed: "AI suggestion confirmed", tChanged: "Decided differently",
    tBusiness: "Business", tPrivate: "Private", tQuery: "Ask employee",
    doneTitle: "All flags decided", doneText: "Every flag of this client has a decision. Nothing is left to review here.",
    doneGo: "See the result",
    s3Title: "4. Result",
    s3Lead: "Per-client figures, time saved per client per month, findings by rule and the decision log you can hand to the owner or the auditors.",
    kChecked: "Orders checked", kClaimedR: "Claimed (RSD)", kFlagsR: "Flags raised", kDecidedR: "Flags decided", kHeld: "Held back (RSD)", kOpenR: "Flags still open", kSaved: "Time saved", kHours: "Hours saved per month",
    timeTitle: "Time per month, all clients",
    timeManual: "By hand", timeAuto: "With these checks",
    timeNote: "By hand: 12 min per travel order. Here: 1 min per order plus 2.5 min per flag.",
    perMonth: (h) => `About ${h} h saved per month across all clients.`,
    clientTimeTitle: "Time saved per client per month",
    tCols: { client: "Client", orders: "Orders", manual: "By hand (min)", auto: "Here (min)", saved: "Saved (h)" },
    ruleTitle: "Findings by rule",
    rCols: { rule: "Check", flagged: "Flagged", held: "Held back", accepted: "Accepted", open: "Open" },
    raiTitle: "Responsible AI",
    rai: [
      "Rules decide what is flagged. The AI only suggests private, business or unclear, with a reason and a confidence.",
      "A person decides every flag. No claim is approved, rejected or paid automatically.",
      "Low-confidence suggestions are highlighted and sent to the receipt or the employee.",
      "Only the description, amount and date of a line are sent to the AI. No names and no bank data.",
      "Every decision and undo is logged with the time, the user and the note.",
    ],
    auditTitle: "Decision log", auditLead: "Every decision and undo is logged with the time, the user and the note. Newest first.",
    auditEmpty: "No decisions yet. Decide a flag in step 3.",
    auditAct: { returned: "Returned", accepted: "Accepted", business: "Business", private: "Private", query: "Ask employee", undone: "Undone" },
    auditUser: "Jovana Ilić (approver)",
    auditHow: { confirmed: "AI suggestion confirmed", changed: "set by the person", rule: "" },
    export: "Export decision log (CSV)",
    ins: {
      orders: (n, o, v) => `${n} travel orders of six clients, ${o} lines and ${v} RSD, were checked line by line.`,
      flags: (f, d, o) => `${f} flags were raised. ${d} are decided and ${o} are still open.`,
      held: (v, h) => `${v} RSD of claims are held back so far. About ${h} hours per month are saved.`,
    },
    insLabel: { orders: "Checked", flags: "Flags", held: "Held back" },
    insBasis: { orders: "Travel orders", lines: "Lines", value: "Claimed (RSD)", flags: "Flags raised", dec: "Decided", open: "Open", held: "Held back (RSD)", hours: "Hours saved per month" },
    help: {
      title: "How to use this",
      lead: "Four steps through the demo, a one-page cheat sheet and answers to common questions.",
      open: "Open the demo", back: "← Back to the demo",
      stepsTitle: "Steps", go: "Go to step",
      steps: [
        { t: "Pick a client", d: "The overview shows all six client firms with orders, flags, decisions and time saved." },
        { t: "Look at the rules", d: "Six rules check every line of every travel order. See each order and its flags." },
        { t: "Decide each flag", d: "Return a line with a note or accept it with a reason. For AI flags press Review and confirm, or decide differently." },
        { t: "Check the result and export", d: "See time saved per client, findings by rule and the decision log, then export the CSV." },
      ],
      cheatTitle: "One-page cheat sheet", print: "Print the cheat sheet",
      cheat: [
        "Rules flag, the AI suggests private or unclear, a person decides.",
        "One line can carry several flags. Each flag gets its own decision.",
        "Return needs a note. Accept needs a reason.",
        "Changing the AI suggestion needs a note.",
        "Low-confidence suggestions are highlighted: check the receipt.",
        "Undo puts the flag back to open and is logged.",
        "Export CSV: semicolon, UTF-8, opens in Excel.",
        "The allowance limit and the mileage rate are invented.",
      ],
      faqTitle: "Common questions",
      faq: [
        { q: "Are the limits the legal ones?", a: "No. The daily allowance limit and the mileage rate are invented for this demo. In real use they come from the current regulations." },
        { q: "Does this differ from supplier invoices?", a: "Yes. This is about employees' travel orders and out-of-pocket expenses, not invoices from suppliers." },
        { q: "What if the AI is not sure?", a: "Low-confidence suggestions are highlighted. Check the receipt or ask the employee, and do not confirm on a hunch." },
        { q: "Where do I see who decided what?", a: "In step 4, in the decision log. The same data is in the CSV export." },
      ],
    },
  },
  sr: {
    appName: "Provera izveštaja o troškovima", back: "Nazad", next: "Dalje",
    footer: "Demo sa izmišljenim podacima. Limit za dnevnice i cena kilometra su izmišljeni, nisu zakonski iznosi.",
    helpLink: "Kako se koristi ovaj demo",
    steps: ["Klijenti", "Pravila", "Pregled", "Rezultat"],
    s0Title: "Provera putnih naloga, novembar 2026",
    s0Lead: "Svaki putni nalog se proverava prema šest pravila pre isplate. AI samo označava kupovine koje izgledaju privatno ili nejasno. O svakoj oznaci odlučuje odobravalac.",
    frame: "Provere i iznosi su izmišljeni. Limit za dnevnice i cena kilometra su primeri, nisu zakonski iznosi.",
    clientsTitle: "Provereni putni nalozi, 28.11.2026",
    kClients: "Klijenata", kOrders: "Putnih naloga", kFlags: "Podignutih oznaka", kDecided: "Rešenih oznaka",
    cCols: { client: "Klijent", orders: "Naloga", claimed: "Traženo (RSD)", decided: "Rešeno", saved: "Ušteda vremena", flags: "Oznaka" },
    openBtnShort: "Otvori", openBtn: "Počnite sa prvim klijentom →",
    s1Title: "2. Pravila i putni nalozi",
    s1Lead: "Šest jednostavnih pravila prolazi kroz svaku stavku svakog putnog naloga. Nema uzorka: proveravaju se sve stavke.",
    clientLabel: "Klijent",
    kOrdersC: "Putnih naloga", kLines: "Provereno stavki", kClaimed: "Traženo (RSD)", kFlagsC: "Oznaka",
    rulesTitle: "Šest pravila i AI provera",
    rule: {
      da: "Dnevnica iznad limita", km: "Kilometraža iznad cene", od: "Račun van datuma puta",
      mr: "Nedostaje račun", du: "Duplirana stavka", pl: "Iznad limita klijenta", ai: "AI: privatno ili nejasno",
    },
    ruleDesc: {
      da: (c, m) => `Tražena dnevnica po danu je iznad neoporezivog limita od ${m(ALLOW_LIMIT)} RSD (izmišljeno).`,
      km: (c, m) => `Kilometraža privatnim automobilom traži se po ceni većoj od ${m(KM_LIMIT)} RSD po km (izmišljena cena).`,
      od: () => "Račun je datiran pre početka puta ili posle njegovog završetka.",
      mr: () => "Stavka troška nema priložen račun. Dnevnice i kilometraža ne traže račun.",
      du: () => "Isti zaposleni, dan, vrsta i iznos pojavljuju se dvaput na jednom putnom nalogu.",
      pl: (c, m) => `Ovaj klijent dozvoljava do ${m(c.hotelCap)} RSD po noćenju i ${m(c.mealCap)} RSD po obroku.`,
      ai: () => "AI čita opis i predlaže poslovno, privatno ili nejasno. Samo predlaže; odlučuje čovek.",
    },
    ruleCount: (n) => `označeno: ${n}`,
    popTitle: "Putni nalozi",
    cols: { no: "Nalog", who: "Zaposleni", trip: "Putovanje", dates: "Datumi", allow: "Dnevnice (RSD)", total: "Traženo (RSD)", flags: "Oznake" },
    noFlags: "Bez oznaka", nights: (n) => `${n} ${n === 1 ? "noć" : "noći"}`,
    s2Title: "3. Pregled oznaka",
    s2Lead: "Svaka oznaka pokazuje razlog. Vratite stavku zaposlenom uz napomenu ili je prihvatite uz razlog. Kod AI oznaka pregledajte predlog i potvrdite ga ili odlučite drugačije.",
    guard: "AI samo označava i objašnjava. Nikada ne odobrava, ne odbija i ne isplaćuje zahtev. Predlozi niske pouzdanosti su istaknuti: pitajte zaposlenog ili proverite račun.",
    hideDone: "Sakrij rešene oznake", showDone: "Prikaži rešene oznake",
    confidence: "pouzdanost", lowConf: "Niska pouzdanost: proverite račun ili pitajte zaposlenog pre odluke.",
    aiSays: (s, r) => `AI predlaže: ${s}. ${r}`,
    sugg: { business: "poslovno", private: "privatno", unclear: "nejasno" },
    cat: { business: "Poslovni trošak", private: "Privatno, ne refundira se", query: "Nejasno, pitati zaposlenog" },
    aiWhy: {
      aiP1: "Artikli iz apoteke retko su poslovni trošak.", aiP2: "Kućne namirnice ne odgovaraju službenom putu.",
      aiP3: "Večera za četvoro na putovanju jedne osobe izgleda privatno.", aiG: "Poklon može biti za klijenta ili za zaposlenog.",
      aiU: "Opis ništa ne govori o svrsi.", aiB: "Liči na kancelarijski materijal, ali prodavnica nije uobičajena za ovo putovanje.",
    },
    dr: { da: (d, r, m) => `${d} dana po ${m(r)} RSD dnevno. Neoporezivi limit je ${m(ALLOW_LIMIT)} RSD.`,
      km: (km, r, m) => `${km} km po ${m(r)} RSD po km. Neoporezivi iznos je ${m(KM_LIMIT)} RSD.`,
      od: (d, a, b) => `Račun datiran ${d}, a putovanje traje od ${a} do ${b}.`,
      mr: () => "Uz ovu stavku troška nije priložen račun.",
      du: () => "Isti dan, vrsta i iznos kao ranija stavka na ovom nalogu.",
      pl: (what, v, cap, m) => `${what}: ${m(v)} RSD prema limitu klijenta od ${m(cap)} RSD.` },
    plHotel: "Noćenje u hotelu", plMeal: "Obrok",
    btnReturn: "Vrati zaposlenom", btnAccept: "Prihvati uz razlog", btnConfirm: "Pregledaj i potvrdi", btnOther: "Odluči drugačije",
    noteLabel: "Napomena za zaposlenog", notePh: "Šta treba ispraviti ili dodati", noteErr: "Prvo upišite kratku napomenu.",
    reasonLabel: "Razlog prihvatanja",
    acceptReasons: ["Pismeno odobrio rukovodilac", "Račun je naknadno dostavljen", "Odobren izuzetak od politike klijenta", "Provereno prema rezervaciji, tačno", "Duplikat je bila druga stvarna kupovina"],
    catLabel: "Kategorija", catPh: "Izaberite kategoriju", catErr: "Prvo izaberite kategoriju.",
    noteDiffLabel: "Napomena (potrebna kada menjate AI predlog)", noteDiffErr: "Upišite kratku napomenu zašto ste odlučili drugačije.",
    save: "Sačuvaj odluku", cancel: "Odustani", undo: "Poništi",
    tReturned: "Vraćeno", tAccepted: "Prihvaćeno", tOpen: "Otvoreno", tConfirmed: "AI predlog potvrđen", tChanged: "Odluka drugačija",
    tBusiness: "Poslovno", tPrivate: "Privatno", tQuery: "Pitati zaposlenog",
    doneTitle: "Sve oznake su rešene", doneText: "Svaka oznaka ovog klijenta ima odluku. Ovde nema ništa više za pregled.",
    doneGo: "Pogledaj rezultat",
    s3Title: "4. Rezultat",
    s3Lead: "Iznosi po klijentu, ušteda vremena po klijentu mesečno, nalazi po pravilu i dnevnik odluka koji možete predati vlasniku ili revizorima.",
    kChecked: "Provereno naloga", kClaimedR: "Traženo (RSD)", kFlagsR: "Podignutih oznaka", kDecidedR: "Rešenih oznaka", kHeld: "Zadržano (RSD)", kOpenR: "Još otvorenih oznaka", kSaved: "Ušteda vremena", kHours: "Sati uštede mesečno",
    timeTitle: "Vreme mesečno, svi klijenti",
    timeManual: "Ručno", timeAuto: "Uz ove provere",
    timeNote: "Ručno: 12 min po putnom nalogu. Ovde: 1 min po nalogu plus 2,5 min po oznaci.",
    perMonth: (h) => `Oko ${h} h uštede mesečno za sve klijente.`,
    clientTimeTitle: "Ušteda vremena po klijentu mesečno",
    tCols: { client: "Klijent", orders: "Naloga", manual: "Ručno (min)", auto: "Ovde (min)", saved: "Ušteda (h)" },
    ruleTitle: "Nalazi po pravilu",
    rCols: { rule: "Provera", flagged: "Označeno", held: "Zadržano", accepted: "Prihvaćeno", open: "Otvoreno" },
    raiTitle: "Odgovorna upotreba AI",
    rai: [
      "Pravila odlučuju šta se označava. AI samo predlaže privatno, poslovno ili nejasno, uz razlog i pouzdanost.",
      "Svaku oznaku rešava čovek. Nijedan zahtev se ne odobrava, ne odbija i ne isplaćuje automatski.",
      "Predlozi niske pouzdanosti su istaknuti i šalju se na račun ili zaposlenom.",
      "AI-ju se šalju samo opis, iznos i datum stavke. Nema imena ni bankovnih podataka.",
      "Svaka odluka i poništavanje beleži se sa vremenom, korisnikom i napomenom.",
    ],
    auditTitle: "Dnevnik odluka", auditLead: "Svaka odluka i poništavanje beleži se sa vremenom, korisnikom i napomenom. Najnovije je prvo.",
    auditEmpty: "Još nema odluka. Odlučite o oznaci u koraku 3.",
    auditAct: { returned: "Vraćeno", accepted: "Prihvaćeno", business: "Poslovno", private: "Privatno", query: "Pitati zaposlenog", undone: "Poništeno" },
    auditUser: "Jovana Ilić (odobravalac)",
    auditHow: { confirmed: "AI predlog potvrđen", changed: "odlučio čovek", rule: "" },
    export: "Izvezi dnevnik odluka (CSV)",
    ins: {
      orders: (n, o, v) => `Proveren je ${n} putnih naloga šest klijenata, ${o} stavki i ${v} RSD, stavku po stavku.`,
      flags: (f, d, o) => `Podignuto je ${f} oznaka. Rešeno je ${d}, a otvoreno ${o}.`,
      held: (v, h) => `Do sada je zadržano ${v} RSD zahteva. Oko ${h} sati mesečno se štedi.`,
    },
    insLabel: { orders: "Provereno", flags: "Oznake", held: "Zadržano" },
    insBasis: { orders: "Putnih naloga", lines: "Stavki", value: "Traženo (RSD)", flags: "Podignutih oznaka", dec: "Rešeno", open: "Otvoreno", held: "Zadržano (RSD)", hours: "Sati uštede mesečno" },
    help: {
      title: "Kako se koristi",
      lead: "Četiri koraka kroz demo, kratak podsetnik za štampu i odgovori na česta pitanja.",
      open: "Otvori demo", back: "← Nazad na demo",
      stepsTitle: "Koraci", go: "Idi na korak",
      steps: [
        { t: "Izaberite klijenta", d: "Pregled prikazuje svih šest klijenata sa nalozima, oznakama, odlukama i uštedom vremena." },
        { t: "Pogledajte pravila", d: "Šest pravila proverava svaku stavku svakog putnog naloga. Pogledajte svaki nalog i njegove oznake." },
        { t: "Odlučite o svakoj oznaci", d: "Vratite stavku uz napomenu ili je prihvatite uz razlog. Kod AI oznaka pritisnite Pregledaj i potvrdi, ili odlučite drugačije." },
        { t: "Proverite rezultat i izvezite", d: "Pogledajte uštedu vremena po klijentu, nalaze po pravilu i dnevnik odluka, pa izvezite CSV." },
      ],
      cheatTitle: "Podsetnik na jednoj strani", print: "Štampaj podsetnik",
      cheat: [
        "Pravila označavaju, AI predlaže privatno ili nejasno, osoba odlučuje.",
        "Jedna stavka može imati više oznaka. Svaka oznaka ima svoju odluku.",
        "Vraćanje traži napomenu. Prihvatanje traži razlog.",
        "Promena AI predloga traži napomenu.",
        "Predlozi niske pouzdanosti su istaknuti: proverite račun.",
        "Poništi vraća oznaku na otvoreno i beleži se u dnevniku.",
        "Izvoz CSV: tačka-zarez, UTF-8, otvara se u Excelu.",
        "Limit za dnevnice i cena kilometra su izmišljeni.",
      ],
      faqTitle: "Česta pitanja",
      faq: [
        { q: "Da li su limiti zakonski?", a: "Ne. Limit za dnevnice i cena kilometra su izmišljeni za ovaj demo. U stvarnoj upotrebi dolaze iz važećih propisa." },
        { q: "Po čemu se razlikuje od ulaznih faktura?", a: "Ovde su putni nalozi i troškovi koje su zaposleni platili iz svog džepa, a ne fakture dobavljača." },
        { q: "Šta ako AI nije siguran?", a: "Predlozi niske pouzdanosti su istaknuti. Proverite račun ili pitajte zaposlenog i ne potvrđujte po osećaju." },
        { q: "Gde vidim ko je šta odlučio?", a: "U koraku 4, u dnevniku odluka. Isti podaci idu u izvoz CSV." },
      ],
    },
  },
};

// Invented limits. The real allowance limit and mileage rate differ and change; these are examples.
const ALLOW_LIMIT = 3000; // RSD per day, "tax-free" limit in this demo
const KM_LIMIT = 25;      // RSD per km, private car
const AI_LOW = 70;        // confidence under this is highlighted
const RULES = ["da", "km", "od", "mr", "du", "pl", "ai"];
const MIN_MANUAL = 12, MIN_ORDER = 1, MIN_FLAG = 2.5; // minutes per order by hand / per order here / per flag here

// Six invented client firms (same as on the other demos) with their own policy limits.
const CLIENTS = [
  { id: "k1", name: "Agro Ravnica d.o.o.", hotelCap: 9000, mealCap: 3000 },
  { id: "k2", name: "Medika Nova d.o.o.", hotelCap: 12000, mealCap: 3500 },
  { id: "k3", name: "Hotel Obala d.o.o.", hotelCap: 8000, mealCap: 2800 },
  { id: "k4", name: "Solar Istok d.o.o.", hotelCap: 11000, mealCap: 3200 },
  { id: "k5", name: "Gradnja Plus d.o.o.", hotelCap: 9500, mealCap: 3000 },
  { id: "k6", name: "Farma Lab d.o.o.", hotelCap: 13000, mealCap: 3800 },
];
const EMP = ["Nikola Stanković", "Jelena Đorđević", "Miloš Ilić", "Tamara Pavlović", "Vuk Janković", "Sanja Mitrović"];
const CITIES = [["Niš", 237], ["Novi Sad", 94], ["Subotica", 185], ["Kragujevac", 140], ["Čačak", 145], ["Zrenjanin", 75]];
const TRIPS_PER = 6;

// What goes wrong where: [trip index, kind]. Kinds: allow, km (even trips only), outside, missing, dup, policy, aiP1..3, aiG, aiU, aiB.
const PLAN = [
  [[0, "allow"], [2, "km"], [1, "outside"], [3, "missing"], [4, "dup"], [1, "aiP1"], [3, "aiU"], [2, "aiB"]],
  [[1, "allow"], [0, "km"], [2, "outside"], [4, "missing"], [3, "policy"], [0, "aiP2"], [2, "aiU"], [4, "aiG"], [3, "dup"]],
  [[2, "allow"], [4, "km"], [0, "policy"], [1, "missing"], [3, "outside"], [2, "aiP1"], [4, "aiB"], [1, "aiU"]],
  [[3, "allow"], [0, "km"], [4, "outside"], [2, "dup"], [1, "policy"], [3, "aiG"], [0, "aiP3"], [4, "aiU"], [2, "missing"]],
  [[4, "allow"], [2, "km"], [1, "dup"], [0, "missing"], [3, "outside"], [4, "aiP2"], [1, "aiB"], [0, "aiU"]],
  [[0, "allow"], [4, "km"], [3, "outside"], [2, "policy"], [1, "missing"], [0, "aiP3"], [2, "aiG"], [3, "aiU"], [1, "dup"]],
];
// Lines the AI looks at: description, amount, its suggestion, confidence (invented).
const AI_LINES = {
  aiP1: { en: "Pharmacy purchase", sr: "Kupovina u apoteci", amount: 1890, sugg: "private", conf: 88 },
  aiP2: { en: "Supermarket, household items", sr: "Supermarket, kućne potrepštine", amount: 3240, sugg: "private", conf: 91 },
  aiP3: { en: "Family restaurant, table for four", sr: "Porodični restoran, sto za četvoro", amount: 5800, sugg: "private", conf: 79 },
  aiG: { en: "Gift shop", sr: "Prodavnica poklona", amount: 2600, sugg: "unclear", conf: 58 },
  aiU: { en: "Miscellaneous purchase, no description", sr: "Razna kupovina, bez opisa", amount: 1420, sugg: "unclear", conf: 52 },
  aiB: { en: "Printing and office supplies", sr: "Štampa i kancelarijski materijal", amount: 1150, sugg: "business", conf: 66 },
};

function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Travel orders and their lines, generated deterministically from the invented plan.
const ORDERS = [];
const LINES = [];
CLIENTS.forEach((c, ci) => {
  const r = rng(500 + ci * 31);
  for (let t = 0; t < TRIPS_PER; t++) {
    const city = CITIES[(ci * 2 + t) % CITIES.length];
    const nights = 1 + ((ci + t) % 3), days = nights + 1, d0 = 2 + t * 4 + (ci % 3);
    const o = { id: `PN-${ci + 1}${String(t + 1).padStart(2, "0")}`, client: ci, t, who: EMP[(ci + t) % EMP.length], city: city[0], km1: city[1], d0, d1: d0 + days - 1, nights, days, lines: [] };
    const plan = PLAN[ci].filter((p) => p[0] === t).map((p) => p[1]);
    const add = (x) => { const l = { ...x, order: o, client: ci, id: `${o.id}-${o.lines.length + 1}`, rflags: [] }; o.lines.push(l); LINES.push(l); return l; };
    const rate = plan.includes("allow") ? 3400 + 100 * (ci % 3) : 2400 + 200 * ((ci + t) % 3);
    add({ type: "allow", d: d0, en: `Daily allowance, ${days} days`, sr: `Dnevnice, ${days} dana`, days, rate, amount: days * rate, receipt: false });
    const night = plan.includes("policy") ? c.hotelCap + 2100 : c.hotelCap - 1500 - 250 * ((ci + t) % 3);
    add({ type: "hotel", d: d0, en: `Hotel, ${nights} ${nights === 1 ? "night" : "nights"}`, sr: `Hotel, ${nights} ${nights === 1 ? "noć" : "noći"}`, nights, night, amount: night * nights, receipt: true });
    if (t % 2 === 0) {
      const km = city[1] * 2, kr = plan.includes("km") ? 31 : 22;
      add({ type: "km", d: d0, en: `Private car, ${km} km`, sr: `Privatni automobil, ${km} km`, km, rate: kr, amount: km * kr, receipt: false });
    } else {
      add({ type: "other", d: d0, en: "Train tickets", sr: "Karte za voz", amount: 1800 + Math.round(r() * 24) * 100, receipt: true });
    }
    const meal = c.mealCap - 700 - 100 * Math.round(r() * 3);
    const m1 = add({ type: "meal", d: Math.min(d0 + 1, o.d1), en: "Business lunch", sr: "Poslovni ručak", amount: meal, receipt: true });
    if (plan.includes("dup")) add({ type: "meal", d: m1.d, en: "Business lunch", sr: "Poslovni ručak", amount: meal, receipt: true });
    if (plan.includes("missing")) add({ type: "other", d: Math.min(d0 + 1, o.d1), en: "Meal on the road", sr: "Obrok na putu", amount: 2100, receipt: false });
    if (plan.includes("outside")) {
      const after = o.d1 + 2 <= 30;
      add({ type: "other", d: after ? o.d1 + 2 : o.d0 - 1, en: "Taxi", sr: "Taksi", amount: 1650, receipt: true });
    }
    plan.filter((k) => AI_LINES[k]).forEach((k) => {
      const a = AI_LINES[k];
      add({ type: "other", d: Math.min(d0 + 1, o.d1), en: a.en, sr: a.sr, amount: a.amount, receipt: true, ai: { key: k, sugg: a.sugg, conf: a.conf } });
    });
    ORDERS.push(o);
  }
});

// Rule flags per line, then one AI flag per line the AI looked at.
const FLAGS = [];
LINES.forEach((l) => {
  const c = CLIENTS[l.client], o = l.order;
  const add = (rule, extra) => { const f = { id: `${l.id}:${rule}`, rule, line: l, ...extra }; l.rflags.push(f); FLAGS.push(f); };
  if (l.type === "allow" && l.rate > ALLOW_LIMIT) add("da", { excess: (l.rate - ALLOW_LIMIT) * l.days });
  if (l.type === "km" && l.rate > KM_LIMIT) add("km", { excess: (l.rate - KM_LIMIT) * l.km });
  if (l.type !== "allow" && l.type !== "km" && (l.d < o.d0 || l.d > o.d1)) add("od", {});
  if (l.type !== "allow" && l.type !== "km" && !l.receipt) add("mr", {});
  if (o.lines.findIndex((x) => x.type === l.type && x.d === l.d && x.amount === l.amount && x.en === l.en) < o.lines.indexOf(l)) add("du", {});
  if (l.type === "hotel" && l.night > c.hotelCap) add("pl", { what: "plHotel", v: l.night, cap: c.hotelCap });
  if (l.type === "meal" && l.amount > c.mealCap) add("pl", { what: "plMeal", v: l.amount, cap: c.mealCap });
  if (l.ai) add("ai", { ai: l.ai });
});
