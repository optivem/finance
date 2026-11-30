// Journal entry testing: typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json.
// Clients come from src/lib/clients.ts and are referred to by id.
import { CLIENTS, type ClientId } from "@/lib/clients";

export const USER = "Jovana Ilić (accountant)";
export const AI_LOW = 75;
export type RuleKey = "wk" | "rd" | "pr" | "rp" | "cl";
export const RULES: RuleKey[] = ["wk", "rd", "pr", "rp", "cl"];
const WEIGHT: Record<RuleKey, number> = { wk: 24, rd: 18, pr: 34, rp: 28, cl: 16 };
export const MANUAL_SAMPLE = 20; // entries a person would sample per client by hand

// ---- Chart of accounts (Serbian kontni okvir, invented selection) ----
export const ACCT: Record<string, { en: string; de: string; fr: string; sr: string }> = {
  "0290": { en: "Accumulated depreciation, equipment", de: "Kumulierte Abschreibungen, Betriebsausstattung", fr: "Amortissements cumulés, équipements", sr: "Ispravka vrednosti opreme" },
  "2040": { en: "Customers in the country", de: "Inlandskunden", fr: "Clients nationaux", sr: "Kupci u zemlji" },
  "2050": { en: "Receivables from employees", de: "Forderungen gegenüber Mitarbeitern", fr: "Créances sur le personnel", sr: "Potraživanja od zaposlenih" },
  "2410": { en: "Current account", de: "Girokonto", fr: "Compte courant", sr: "Tekući račun" },
  "2700": { en: "Input VAT", de: "Vorsteuer", fr: "TVA déductible", sr: "Prethodni porez (PDV)" },
  "4350": { en: "Suppliers in the country", de: "Inlandslieferanten", fr: "Fournisseurs nationaux", sr: "Dobavljači u zemlji" },
  "4500": { en: "Net salaries payable", de: "Nettolöhne und -gehälter (Verbindlichkeiten)", fr: "Salaires nets à payer", sr: "Obaveze za neto zarade" },
  "5130": { en: "Fuel and energy costs", de: "Kraftstoff- und Energiekosten", fr: "Charges de carburant et d'énergie", sr: "Troškovi goriva i energije" },
  "5200": { en: "Gross salaries", de: "Bruttolöhne und -gehälter", fr: "Salaires bruts", sr: "Troškovi zarada" },
  "5320": { en: "Services costs", de: "Aufwand für Dienstleistungen", fr: "Charges de services", sr: "Troškovi usluga" },
  "5330": { en: "Rent costs", de: "Mietaufwand", fr: "Charges de loyer", sr: "Troškovi zakupnine" },
  "5400": { en: "Depreciation costs", de: "Abschreibungsaufwand", fr: "Dotations aux amortissements", sr: "Troškovi amortizacije" },
  "5502": { en: "Entertainment costs", de: "Bewirtungs- und Repräsentationskosten", fr: "Frais de réception", sr: "Troškovi reprezentacije" },
  "6140": { en: "Sales of goods", de: "Erlöse aus Warenverkauf", fr: "Ventes de marchandises", sr: "Prihodi od prodaje robe" },
};

// Account pairs that normal postings use. Anything else trips the "unusual account pair" rule.
const NORMAL_PAIRS = ["2040/6140", "5130/4350", "5320/4350", "2700/4350", "4350/2410", "2410/2040", "5330/4350", "5200/4500", "4500/2410", "5400/0290"];

// Serbian public holidays in November 2026 that fall on a weekday.
const HOLIDAYS = [11];
const CLOSE_DAYS = [27, 28]; // the last 2 days before the 30 Nov cut-off

// Per client: how many everyday entries to generate and the external poster of the rare-poster anomalies.
const SETUP: Record<ClientId, { base: number; ext: string }> = {
  c1: { base: 30, ext: "Stefan Kostić" }, c2: { base: 36, ext: "Ivana Marić" }, c3: { base: 32, ext: "Dragan Lukić" },
  c4: { base: 34, ext: "Milica Vuković" }, c5: { base: 28, ext: "Petar Nikolić" }, c6: { base: 38, ext: "Teodora Radić" },
};
const POOL = ["Jovana Ilić", "Marko Savić", "Ana Petrović", "Luka Jović"];

interface Tpl { dr: string; cr: string; lo: number; hi: number; w: number; en: string; de: string; fr: string; sr: string }
// Everyday postings used to build a believable journal.
const TPL: Tpl[] = [
  { dr: "2040", cr: "6140", lo: 60000, hi: 880000, w: 5, en: "Sales invoice to customer", de: "Ausgangsrechnung an Kunden", fr: "Facture client", sr: "Izlazna faktura kupcu" },
  { dr: "5130", cr: "4350", lo: 30000, hi: 240000, w: 3, en: "Fuel and energy invoice", de: "Rechnung für Kraftstoff und Energie", fr: "Facture de carburant et d'énergie", sr: "Faktura za gorivo i energiju" },
  { dr: "5320", cr: "4350", lo: 25000, hi: 310000, w: 3, en: "Services invoice", de: "Rechnung für Dienstleistungen", fr: "Facture de services", sr: "Faktura za usluge" },
  { dr: "2700", cr: "4350", lo: 5000, hi: 60000, w: 3, en: "Input VAT on supplier invoice", de: "Vorsteuer auf Eingangsrechnung", fr: "TVA déductible sur facture fournisseur", sr: "Prethodni PDV na fakturi dobavljača" },
  { dr: "4350", cr: "2410", lo: 40000, hi: 420000, w: 4, en: "Payment to supplier", de: "Zahlung an Lieferanten", fr: "Paiement fournisseur", sr: "Plaćanje dobavljaču" },
  { dr: "2410", cr: "2040", lo: 50000, hi: 700000, w: 4, en: "Customer receipt", de: "Zahlungseingang vom Kunden", fr: "Encaissement client", sr: "Uplata kupca" },
];
const MONTHLY = [
  { dr: "5330", cr: "4350", lo: 90000, hi: 160000, en: "Monthly rent", de: "Monatsmiete", fr: "Loyer mensuel", sr: "Mesečna zakupnina" },
  { dr: "5200", cr: "4500", lo: 380000, hi: 760000, en: "Payroll for the month", de: "Lohn- und Gehaltsabrechnung für den Monat", fr: "Paie du mois", sr: "Obračun zarada za mesec" },
  { dr: "4500", cr: "2410", lo: 300000, hi: 600000, en: "Net salary payment", de: "Auszahlung der Nettolöhne", fr: "Paiement des salaires nets", sr: "Isplata neto zarada" },
  { dr: "5400", cr: "0290", lo: 20000, hi: 90000, en: "Monthly depreciation", de: "Monatliche Abschreibung", fr: "Amortissement mensuel", sr: "Mesečna amortizacija" },
];
// Postings that look odd on purpose (pairs outside NORMAL_PAIRS).
const ODD = [
  { dr: "2050", cr: "6140", en: "Employee advance booked against revenue", de: "Mitarbeitervorschuss gegen Erlöse gebucht", fr: "Avance au salarié comptabilisée en produits", sr: "Avans zaposlenom proknjižen na prihod" },
  { dr: "4350", cr: "6140", en: "Supplier balance netted against revenue", de: "Lieferantensaldo mit Erlösen verrechnet", fr: "Solde fournisseur compensé avec les produits", sr: "Saldo dobavljača prebijen sa prihodom" },
  { dr: "5502", cr: "2040", en: "Entertainment cost against a customer account", de: "Bewirtungskosten auf einem Kundenkonto", fr: "Frais de réception sur un compte client", sr: "Trošak reprezentacije na kontu kupca" },
  { dr: "4500", cr: "6140", en: "Salary liability booked against revenue", de: "Gehaltsverbindlichkeit gegen Erlöse gebucht", fr: "Dette de salaires comptabilisée en produits", sr: "Obaveza za zarade proknjižena na prihod" },
];
interface Anomaly { t?: number; odd?: number; date: number; round?: number; manual?: boolean; rare?: boolean }
// Each anomaly is built so that it trips a known set of rules. date: day of November 2026.
const ANOMALIES: Anomaly[] = [
  { t: 3, date: 14, round: 250000, manual: true },   // weekend + round
  { t: 5, date: 11 },                                // public holiday
  { t: 4, date: 18, round: 500000 },                 // round only
  { odd: 0, date: 5 },                               // pair only
  { odd: 1, date: 9, rare: true },                   // pair + rare poster
  { t: 2, date: 27, rare: true },                    // rare poster + close
  { t: 0, date: 27 },                                // close only
  { odd: 2, date: 28, round: 150000, manual: true }, // weekend + close + round + pair
  { t: 1, date: 22 },                                // weekend only
  { odd: 3, date: 15, manual: true },                // weekend + pair
  { t: 0, date: 20, round: 100000 },                 // round only
];

function rng(seed: number) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (str: string) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; };
const WORKDAYS = [2, 3, 4, 5, 6, 9, 10, 12, 13, 16, 17, 18, 19, 20, 23, 24, 25, 26];

export interface Flag { id: string; rule: RuleKey; kind?: "weekend" | "holiday"; n?: number; entry: Entry }
export interface Entry {
  id: string; client: ClientId; doc: string; d: number; dr: string; cr: string; amount: number; user: string; manual: boolean; en: string; de: string; fr: string; sr: string;
  flags: Flag[]; score: number; conf: number;
}
type Row = Omit<Entry, "id" | "client" | "doc" | "flags" | "score" | "conf">;

// The November journal: generated deterministically from invented templates.
export const ENTRIES: Entry[] = (() => {
  const out: Entry[] = [];
  CLIENTS.forEach((c, ci) => {
    const r = rng(1000 + ci * 77), setup = SETUP[c.id];
    const users = POOL.map((_, i) => POOL[(i + ci) % POOL.length]).slice(0, 3);
    const rows: Row[] = [];
    const amt = (lo: number, hi: number) => {
      let a = Math.floor(lo + r() * (hi - lo));
      if (a % 10000 === 0) a += 137;
      return a + Math.round(r() * 99) / 100 + 0.01;
    };
    const total = TPL.reduce((s, x) => s + x.w, 0);
    const pick = () => { let x = r() * total; for (const t of TPL) { x -= t.w; if (x < 0) return t; } return TPL[0]; };
    MONTHLY.forEach((m, i) => rows.push({ d: [2, 24, 26, 25][i], dr: m.dr, cr: m.cr, amount: Math.round(amt(m.lo, m.hi) * 100) / 100, user: users[i % 3], manual: false, en: m.en, de: m.de, fr: m.fr, sr: m.sr }));
    for (let i = 0; i < setup.base; i++) {
      const t = pick();
      rows.push({ d: WORKDAYS[Math.floor(r() * WORKDAYS.length)], dr: t.dr, cr: t.cr, amount: Math.round(amt(t.lo, t.hi) * 100) / 100, user: users[Math.floor(r() * 3)], manual: r() < 0.18, en: t.en, de: t.de, fr: t.fr, sr: t.sr });
    }
    // 9 to 10 anomalies per client; the rare poster has at most 2 entries.
    const picks = ANOMALIES.map((a, i) => ({ a, i })).filter((x) => (x.i + ci) % 11 !== 10 && (x.i + ci) % 11 !== 9 - (ci % 2)).slice(0, 9 + (ci % 2));
    picks.forEach(({ a }) => {
      const t: { dr: string; cr: string; en: string; de: string; fr: string; sr: string; lo?: number; hi?: number } = a.odd !== undefined ? ODD[a.odd] : TPL[a.t!];
      const lo = t.lo ?? 40000, hi = t.hi ?? 300000;
      const amount = a.round || Math.round(amt(lo, hi) * 100) / 100;
      rows.push({ d: a.date, dr: t.dr, cr: t.cr, amount: a.round ? a.round : (amount % 1 === 0 ? amount + 0.35 : amount), user: a.rare ? setup.ext : users[Math.floor(r() * 3)], manual: !!(a.manual || a.rare), en: t.en, de: t.de, fr: t.fr, sr: t.sr });
    });
    rows.sort((x, y) => x.d - y.d);
    rows.forEach((e, i) => out.push({ ...e, id: `${c.id}-${i + 1}`, client: c.id, doc: `JU-${1000 + ci * 100 + i + 1}`, flags: [], score: 0, conf: 0 }));
  });
  return out;
})();

// Posts per user and client, used by the rare-poster rule.
const POSTS: Record<string, number> = {};
ENTRIES.forEach((e) => { const k = e.client + "|" + e.user; POSTS[k] = (POSTS[k] || 0) + 1; });

function flagsOf(e: Entry): Omit<Flag, "id" | "entry">[] {
  const f: Omit<Flag, "id" | "entry">[] = [];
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
  e.flags = flagsOf(e).map((f) => ({ ...f, id: `${e.id}:${f.rule}`, entry: e }));
  if (e.flags.length) {
    const sum = e.flags.reduce((s, f) => s + WEIGHT[f.rule], 0);
    e.score = Math.min(97, 18 + sum + (e.amount >= 300000 ? 8 : 0) + (e.flags.length > 1 ? 6 : 0));
    e.conf = 64 + (hash(e.id) % 34);
  }
});
export const FLAGS: Flag[] = ENTRIES.flatMap((e) => e.flags);
