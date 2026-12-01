// Group reporting (#104): typed data. All data is invented: a made-up group, no resemblance to any real group.
// A parent in Austria with subsidiaries in Serbia, Croatia and Hungary, each with its local currency (from the country
// pack) and a few accounts of its local chart of accounts, mapped to the group chart (the income-statement lines of
// src/screens/financial-statements plus a short balance block). November 2026, amounts in the local currency.
// Text lives in i18n/{en,de,fr,sr}.json; account names are shown as-is in the country's language.

export const USER = "Ana Petrović"; // invented group reporting accountant at the firm

/** The companies of the group: the parent first. `country` picks the country pack (currency, country name). */
export const COMPANIES = [
  { id: "at", country: "AT", name: "Velkora Holding GmbH", city: "Graz", parent: true },
  { id: "rs", country: "RS", name: "Velkora d.o.o.", city: "Novi Sad", parent: false },
  { id: "hr", country: "HR", name: "Velkora Adria d.o.o.", city: "Split", parent: false },
  { id: "hu", country: "HU", name: "Velkora Hungária Kft.", city: "Győr", parent: false },
] as const;
export type CoId = (typeof COMPANIES)[number]["id"];
/** The subsidiaries that send a reporting package to the parent. */
export const SUBS = ["rs", "hr", "hu"] as const;
export type SubId = (typeof SUBS)[number];

/**
 * Fixed demo exchange rates, units of the currency per 1 EUR, for November 2026: closing rate (30.11.2026) for balances,
 * average rate of the month for the income statement. Demo values, not the rates of any central bank.
 */
export const FX: Record<string, { closing: number; average: number }> = {
  EUR: { closing: 1, average: 1 },
  RSD: { closing: 117.2, average: 117.15 },
  HUF: { closing: 395, average: 392.5 },
};

/**
 * One account of a company's local chart. `kind`: "pl" = income statement (translated at the average rate),
 * "bs" = balance (closing rate). `line` = the group chart line it maps to. `amount` is the natural balance in the local
 * currency (income, expenses, assets and liabilities all positive). `ic` = the group company on the other side.
 */
export interface Account { code: string; name: string; kind: "pl" | "bs"; line: string; amount: number; ic?: CoId }

export const ACCOUNTS: Record<CoId, Account[]> = {
  // Austrian chart of accounts (EKR), EUR.
  at: [
    { code: "4000", name: "Umsatzerlöse Inland", kind: "pl", line: "salesGoods", amount: 410_000 },
    { code: "4410", name: "Konzernumlage Velkora d.o.o.", kind: "pl", line: "salesServ", amount: 12_000, ic: "rs" },
    { code: "4411", name: "Konzernumlage Velkora Adria d.o.o.", kind: "pl", line: "salesServ", amount: 10_000, ic: "hr" },
    { code: "4412", name: "Konzernumlage Velkora Hungária Kft.", kind: "pl", line: "salesServ", amount: 15_000, ic: "hu" },
    { code: "5000", name: "Wareneinsatz verbundene Unternehmen", kind: "pl", line: "cogs", amount: 200_000, ic: "rs" },
    { code: "5010", name: "Wareneinsatz Dritte", kind: "pl", line: "cogs", amount: 46_000 },
    { code: "6200", name: "Gehälter", kind: "pl", line: "staff", amount: 52_000 },
    { code: "6560", name: "Gesetzlicher Sozialaufwand", kind: "pl", line: "staff", amount: 11_200 },
    { code: "7000", name: "Abschreibungen", kind: "pl", line: "depr", amount: 4_500 },
    { code: "7700", name: "Rechts- und Beratungsaufwand", kind: "pl", line: "services", amount: 9_800 },
    { code: "7800", name: "Sonstiger Aufwand", kind: "pl", line: "otherExp", amount: 6_300 },
    { code: "8100", name: "Zinserträge", kind: "pl", line: "finInc", amount: 900 },
    { code: "8280", name: "Zinsaufwand", kind: "pl", line: "finExp", amount: 2_400 },
    { code: "8500", name: "Körperschaftsteuer", kind: "pl", line: "tax", amount: 23_000 },
    { code: "2000", name: "Lieferforderungen Inland", kind: "bs", line: "trade", amount: 180_000 },
    { code: "2310", name: "Forderungen verbundene Unternehmen – Velkora d.o.o.", kind: "bs", line: "icRec", amount: 12_000, ic: "rs" },
    { code: "2320", name: "Forderungen verbundene Unternehmen – Velkora Adria d.o.o.", kind: "bs", line: "icRec", amount: 10_000, ic: "hr" },
    { code: "2330", name: "Forderungen verbundene Unternehmen – Velkora Hungária Kft.", kind: "bs", line: "icRec", amount: 15_000, ic: "hu" },
    { code: "2800", name: "Bank", kind: "bs", line: "cash", amount: 140_000 },
    { code: "3300", name: "Lieferverbindlichkeiten Inland", kind: "bs", line: "payables", amount: 95_000 },
    { code: "3400", name: "Verbindlichkeiten verbundene Unternehmen – Velkora d.o.o.", kind: "bs", line: "icPay", amount: 200_000, ic: "rs" },
  ],
  // Serbian chart of accounts (kontni okvir), RSD.
  rs: [
    { code: "614", name: "Prihodi od prodaje proizvoda i usluga na domaćem tržištu", kind: "pl", line: "salesServ", amount: 58_580_000 },
    { code: "611", name: "Prihodi od prodaje proizvoda i usluga matičnom pravnom licu na inostranom tržištu", kind: "pl", line: "salesServ", amount: 23_400_000, ic: "at" },
    { code: "511", name: "Troškovi materijala", kind: "pl", line: "materials", amount: 30_450_000 },
    { code: "520", name: "Troškovi zarada i naknada zarada (bruto)", kind: "pl", line: "staff", amount: 18_200_000 },
    { code: "521", name: "Troškovi poreza i doprinosa na zarade na teret poslodavca", kind: "pl", line: "staff", amount: 2_800_000 },
    { code: "531", name: "Troškovi usluga na izradi učinaka", kind: "pl", line: "services", amount: 4_100_000 },
    { code: "539", name: "Troškovi ostalih usluga – matično pravno lice", kind: "pl", line: "services", amount: 1_406_400, ic: "at" },
    { code: "540", name: "Troškovi amortizacije", kind: "pl", line: "depr", amount: 3_500_000 },
    { code: "550", name: "Nematerijalni troškovi", kind: "pl", line: "otherExp", amount: 1_900_000 },
    { code: "663", name: "Pozitivne kursne razlike", kind: "pl", line: "finInc", amount: 120_000 },
    { code: "562", name: "Rashodi kamata", kind: "pl", line: "finExp", amount: 380_000 },
    { code: "721", name: "Poreski rashod perioda", kind: "pl", line: "tax", amount: 2_000_000 },
    { code: "204", name: "Kupci u zemlji", kind: "bs", line: "trade", amount: 41_000_000 },
    { code: "202", name: "Kupci u inostranstvu – matično pravno lice", kind: "bs", line: "icRec", amount: 23_400_000, ic: "at" },
    { code: "241", name: "Tekući (poslovni) računi", kind: "bs", line: "cash", amount: 18_600_000 },
    { code: "435", name: "Dobavljači u zemlji", kind: "bs", line: "payables", amount: 22_300_000 },
    { code: "432", name: "Dobavljači u inostranstvu – matično pravno lice", kind: "bs", line: "icPay", amount: 1_406_400, ic: "at" },
  ],
  // Croatian chart of accounts (RRiF), EUR.
  hr: [
    { code: "7500", name: "Prihodi od prodaje usluga u zemlji", kind: "pl", line: "salesServ", amount: 310_000 },
    { code: "7520", name: "Prihodi od prodaje usluga povezanim društvima", kind: "pl", line: "salesServ", amount: 42_000, ic: "hu" },
    { code: "4000", name: "Troškovi sirovina i materijala", kind: "pl", line: "materials", amount: 95_000 },
    { code: "4120", name: "Usluge održavanja", kind: "pl", line: "services", amount: 38_000 },
    { code: "4190", name: "Usluge povezanih društava", kind: "pl", line: "services", amount: 10_000, ic: "at" },
    { code: "4200", name: "Plaće (bruto)", kind: "pl", line: "staff", amount: 120_000 },
    { code: "4210", name: "Doprinosi na plaće", kind: "pl", line: "staff", amount: 19_800 },
    { code: "4300", name: "Amortizacija", kind: "pl", line: "depr", amount: 14_000 },
    { code: "4600", name: "Ostali troškovi poslovanja", kind: "pl", line: "otherExp", amount: 9_500 },
    { code: "7700", name: "Financijski prihodi", kind: "pl", line: "finInc", amount: 300 },
    { code: "4700", name: "Financijski rashodi", kind: "pl", line: "finExp", amount: 1_200 },
    { code: "8300", name: "Porez na dobit", kind: "pl", line: "tax", amount: 8_100 },
    { code: "1200", name: "Potraživanja od kupaca u zemlji", kind: "bs", line: "trade", amount: 265_000 },
    { code: "1210", name: "Potraživanja od povezanih društava", kind: "bs", line: "icRec", amount: 42_000, ic: "hu" },
    { code: "1000", name: "Žiro-račun", kind: "bs", line: "cash", amount: 88_000 },
    { code: "2200", name: "Dobavljači u zemlji", kind: "bs", line: "payables", amount: 74_000 },
    { code: "2210", name: "Obveze prema povezanim društvima", kind: "bs", line: "icPay", amount: 0, ic: "at" },
  ],
  // Hungarian chart of accounts (számlatükör), HUF.
  hu: [
    { code: "911", name: "Belföldi értékesítés árbevétele", kind: "pl", line: "salesGoods", amount: 96_000_000 },
    { code: "511", name: "Vásárolt anyagok költsége", kind: "pl", line: "materials", amount: 38_500_000 },
    { code: "529", name: "Egyéb igénybe vett szolgáltatások", kind: "pl", line: "services", amount: 7_200_000 },
    { code: "5291", name: "Igénybe vett szolgáltatások – kapcsolt vállalkozás", kind: "pl", line: "services", amount: 16_590_000, ic: "hr" },
    { code: "541", name: "Bérköltség", kind: "pl", line: "staff", amount: 21_000_000 },
    { code: "561", name: "Szociális hozzájárulási adó", kind: "pl", line: "staff", amount: 2_730_000 },
    { code: "571", name: "Terv szerinti értékcsökkenési leírás", kind: "pl", line: "depr", amount: 4_800_000 },
    { code: "869", name: "Egyéb ráfordítások", kind: "pl", line: "otherExp", amount: 1_100_000 },
    { code: "978", name: "Pénzügyi műveletek egyéb bevételei", kind: "pl", line: "finInc", amount: 50_000 },
    { code: "875", name: "Fizetendő kamatok", kind: "pl", line: "finExp", amount: 640_000 },
    { code: "891", name: "Társasági adó", kind: "pl", line: "tax", amount: 400_000 },
    { code: "311", name: "Belföldi követelések (vevők)", kind: "bs", line: "trade", amount: 52_000_000 },
    { code: "384", name: "Elszámolási betétszámla", kind: "bs", line: "cash", amount: 31_600_000 },
    { code: "454", name: "Belföldi szállítók", kind: "bs", line: "payables", amount: 27_650_000 },
    { code: "4551", name: "Kötelezettségek kapcsolt vállalkozással szemben", kind: "bs", line: "icPay", amount: 16_590_000, ic: "hr" },
  ],
};

/**
 * Intercompany pairs: the receivable in the creditor's books against the payable in the debtor's books (both are balance
 * accounts tagged `ic` above). A pair whose two sides differ in EUR gets the AI's likely cause, its reason and a proposed fix.
 */
export const PAIRS: { id: string; creditor: CoId; debtor: CoId; what: "goods" | "fee" | "services" }[] = [
  { id: "p1", creditor: "rs", debtor: "at", what: "goods" },
  { id: "p2", creditor: "at", debtor: "rs", what: "fee" },
  { id: "p3", creditor: "at", debtor: "hr", what: "fee" },
  { id: "p4", creditor: "at", debtor: "hu", what: "fee" },
  { id: "p5", creditor: "hr", debtor: "hu", what: "services" },
];

/** Differences up to this many EUR count as rounding (matched). */
export const TOLERANCE_EUR = 1;

/** Likely cause of a difference and how sure the AI is (pre-scripted for this demo). Text in i18n under cause.<pair>. */
export const CAUSES: Record<string, { cause: "fx" | "timing" | "missing"; conf: number }> = {
  p1: { cause: "fx", conf: 93 },
  p3: { cause: "timing", conf: 88 },
  p4: { cause: "missing", conf: 68 },
};
/** Below this the AI's cause is marked low confidence. */
export const LOW_CONF = 70;

/** Smallest length of the reason when a proposed fix is rejected. */
export const MIN_REASON = 5;
