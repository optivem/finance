// Expense report checks: typed data. All data is invented, including the allowance limit and the mileage rate.
// Text lives in i18n/{en,de,fr,sr}.json. Clients come from src/lib/clients.ts and are referred to by id.
import { CLIENTS, type ClientId } from "@/lib/clients";

export const ALLOW_LIMIT = 3000; // RSD per day, "tax-free" limit in this demo
export const KM_LIMIT = 25;      // RSD per km, private car
export const AI_LOW = 70;        // confidence under this is highlighted
export const USER = "Jovana Ilić (approver)";
export type RuleKey = "da" | "km" | "od" | "mr" | "du" | "pl" | "ai";
export const RULES: RuleKey[] = ["da", "km", "od", "mr", "du", "pl", "ai"];
export const MIN_MANUAL = 12, MIN_ORDER = 1, MIN_FLAG = 2.5; // minutes per order by hand / per order here / per flag here

// The client policy limits of this demo (RSD per hotel night and per meal).
export const POLICY: Record<ClientId, { hotelCap: number; mealCap: number }> = {
  c1: { hotelCap: 9000, mealCap: 3000 }, c2: { hotelCap: 12000, mealCap: 3500 }, c3: { hotelCap: 8000, mealCap: 2800 },
  c4: { hotelCap: 11000, mealCap: 3200 }, c5: { hotelCap: 9500, mealCap: 3000 }, c6: { hotelCap: 13000, mealCap: 3800 },
};
const EMP = ["Nikola Stanković", "Jelena Đorđević", "Miloš Ilić", "Tamara Pavlović", "Vuk Janković", "Sanja Mitrović"];
const CITIES: [string, number][] = [["Niš", 237], ["Novi Sad", 94], ["Subotica", 185], ["Kragujevac", 140], ["Čačak", 145], ["Zrenjanin", 75]];
const TRIPS_PER = 6;

type Kind = "allow" | "km" | "outside" | "missing" | "dup" | "policy" | AiKey;
// What goes wrong where: [trip index, kind]. Kinds: allow, km (even trips only), outside, missing, dup, policy, ai*.
const PLAN: [number, Kind][][] = [
  [[0, "allow"], [2, "km"], [1, "outside"], [3, "missing"], [4, "dup"], [1, "aiP1"], [3, "aiU"], [2, "aiB"]],
  [[1, "allow"], [0, "km"], [2, "outside"], [4, "missing"], [3, "policy"], [0, "aiP2"], [2, "aiU"], [4, "aiG"], [3, "dup"]],
  [[2, "allow"], [4, "km"], [0, "policy"], [1, "missing"], [3, "outside"], [2, "aiP1"], [4, "aiB"], [1, "aiU"]],
  [[3, "allow"], [0, "km"], [4, "outside"], [2, "dup"], [1, "policy"], [3, "aiG"], [0, "aiP3"], [4, "aiU"], [2, "missing"]],
  [[4, "allow"], [2, "km"], [1, "dup"], [0, "missing"], [3, "outside"], [4, "aiP2"], [1, "aiB"], [0, "aiU"]],
  [[0, "allow"], [4, "km"], [3, "outside"], [2, "policy"], [1, "missing"], [0, "aiP3"], [2, "aiG"], [3, "aiU"], [1, "dup"]],
];
export type Sugg = "business" | "private" | "unclear";
export type AiKey = "aiP1" | "aiP2" | "aiP3" | "aiG" | "aiU" | "aiB";
// Lines the AI looks at: description, amount, its suggestion, confidence (invented).
const AI_LINES: Record<AiKey, { en: string; de: string; fr: string; sr: string; amount: number; sugg: Sugg; conf: number }> = {
  aiP1: { en: "Pharmacy purchase", de: "Einkauf in der Apotheke", fr: "Achat en pharmacie", sr: "Kupovina u apoteci", amount: 1890, sugg: "private", conf: 88 },
  aiP2: { en: "Supermarket, household items", de: "Supermarkt, Haushaltswaren", fr: "Supermarché, articles ménagers", sr: "Supermarket, kućne potrepštine", amount: 3240, sugg: "private", conf: 91 },
  aiP3: { en: "Family restaurant, table for four", de: "Familienrestaurant, Tisch für vier", fr: "Restaurant familial, table pour quatre", sr: "Porodični restoran, sto za četvoro", amount: 5800, sugg: "private", conf: 79 },
  aiG: { en: "Gift shop", de: "Geschenkeladen", fr: "Boutique de cadeaux", sr: "Prodavnica poklona", amount: 2600, sugg: "unclear", conf: 58 },
  aiU: { en: "Miscellaneous purchase, no description", de: "Sonstiger Einkauf, ohne Beschreibung", fr: "Achat divers, sans description", sr: "Razna kupovina, bez opisa", amount: 1420, sugg: "unclear", conf: 52 },
  aiB: { en: "Printing and office supplies", de: "Druck und Büromaterial", fr: "Impression et fournitures de bureau", sr: "Štampa i kancelarijski materijal", amount: 1150, sugg: "business", conf: 66 },
};

function rng(seed: number) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface AiInfo { key: AiKey; sugg: Sugg; conf: number }
export type LineType = "allow" | "hotel" | "km" | "meal" | "other";
export interface Line {
  id: string; order: Order; client: ClientId; type: LineType; d: number; en: string; de: string; fr: string; sr: string; amount: number; receipt: boolean;
  days?: number; rate?: number; nights?: number; night?: number; km?: number; ai?: AiInfo; rflags: Flag[];
}
export interface Order { id: string; client: ClientId; t: number; who: string; city: string; km1: number; d0: number; d1: number; nights: number; days: number; lines: Line[] }
export interface Flag { id: string; rule: RuleKey; line: Line; excess?: number; what?: "plHotel" | "plMeal"; v?: number; cap?: number; ai?: AiInfo }

// Travel orders and their lines, generated deterministically from the invented plan.
export const ORDERS: Order[] = [];
export const LINES: Line[] = [];
CLIENTS.forEach((c, ci) => {
  const r = rng(500 + ci * 31), pol = POLICY[c.id];
  for (let t = 0; t < TRIPS_PER; t++) {
    const city = CITIES[(ci * 2 + t) % CITIES.length];
    const nights = 1 + ((ci + t) % 3), days = nights + 1, d0 = 2 + t * 4 + (ci % 3);
    const o: Order = { id: `PN-${ci + 1}${String(t + 1).padStart(2, "0")}`, client: c.id, t, who: EMP[(ci + t) % EMP.length], city: city[0], km1: city[1], d0, d1: d0 + days - 1, nights, days, lines: [] };
    const plan = PLAN[ci].filter((p) => p[0] === t).map((p) => p[1]);
    const add = (x: Omit<Line, "order" | "client" | "id" | "rflags">) => {
      const l: Line = { ...x, order: o, client: c.id, id: `${o.id}-${o.lines.length + 1}`, rflags: [] };
      o.lines.push(l); LINES.push(l); return l;
    };
    const rate = plan.includes("allow") ? 3400 + 100 * (ci % 3) : 2400 + 200 * ((ci + t) % 3);
    add({ type: "allow", d: d0, en: `Daily allowance, ${days} days`, de: `Tagegeld, ${days} Tage`, fr: `Indemnité de déplacement, ${days} jours`, sr: `Dnevnice, ${days} dana`, days, rate, amount: days * rate, receipt: false });
    const night = plan.includes("policy") ? pol.hotelCap + 2100 : pol.hotelCap - 1500 - 250 * ((ci + t) % 3);
    add({ type: "hotel", d: d0, en: `Hotel, ${nights} ${nights === 1 ? "night" : "nights"}`, de: `Hotel, ${nights} ${nights === 1 ? "Nacht" : "Nächte"}`, fr: `Hôtel, ${nights} ${nights === 1 ? "nuit" : "nuits"}`, sr: `Hotel, ${nights} ${nights === 1 ? "noć" : "noći"}`, nights, night, amount: night * nights, receipt: true });
    if (t % 2 === 0) {
      const km = city[1] * 2, kr = plan.includes("km") ? 31 : 22;
      add({ type: "km", d: d0, en: `Private car, ${km} km`, de: `Privat-Pkw, ${km} km`, fr: `Voiture personnelle, ${km} km`, sr: `Privatni automobil, ${km} km`, km, rate: kr, amount: km * kr, receipt: false });
    } else {
      add({ type: "other", d: d0, en: "Train tickets", de: "Zugfahrkarten", fr: "Billets de train", sr: "Karte za voz", amount: 1800 + Math.round(r() * 24) * 100, receipt: true });
    }
    const meal = pol.mealCap - 700 - 100 * Math.round(r() * 3);
    const m1 = add({ type: "meal", d: Math.min(d0 + 1, o.d1), en: "Business lunch", de: "Geschäftsessen", fr: "Déjeuner d’affaires", sr: "Poslovni ručak", amount: meal, receipt: true });
    if (plan.includes("dup")) add({ type: "meal", d: m1.d, en: "Business lunch", de: "Geschäftsessen", fr: "Déjeuner d’affaires", sr: "Poslovni ručak", amount: meal, receipt: true });
    if (plan.includes("missing")) add({ type: "other", d: Math.min(d0 + 1, o.d1), en: "Meal on the road", de: "Mahlzeit unterwegs", fr: "Repas en déplacement", sr: "Obrok na putu", amount: 2100, receipt: false });
    if (plan.includes("outside")) {
      const after = o.d1 + 2 <= 30;
      add({ type: "other", d: after ? o.d1 + 2 : o.d0 - 1, en: "Taxi", de: "Taxi", fr: "Taxi", sr: "Taksi", amount: 1650, receipt: true });
    }
    plan.filter((k): k is AiKey => k in AI_LINES).forEach((k) => {
      const a = AI_LINES[k];
      add({ type: "other", d: Math.min(d0 + 1, o.d1), en: a.en, de: a.de, fr: a.fr, sr: a.sr, amount: a.amount, receipt: true, ai: { key: k, sugg: a.sugg, conf: a.conf } });
    });
    ORDERS.push(o);
  }
});

// Rule flags per line, then one AI flag per line the AI looked at.
export const FLAGS: Flag[] = [];
LINES.forEach((l) => {
  const pol = POLICY[l.client], o = l.order;
  const add = (rule: RuleKey, extra: Partial<Flag> = {}) => { const f: Flag = { id: `${l.id}:${rule}`, rule, line: l, ...extra }; l.rflags.push(f); FLAGS.push(f); };
  if (l.type === "allow" && l.rate! > ALLOW_LIMIT) add("da", { excess: (l.rate! - ALLOW_LIMIT) * l.days! });
  if (l.type === "km" && l.rate! > KM_LIMIT) add("km", { excess: (l.rate! - KM_LIMIT) * l.km! });
  if (l.type !== "allow" && l.type !== "km" && (l.d < o.d0 || l.d > o.d1)) add("od");
  if (l.type !== "allow" && l.type !== "km" && !l.receipt) add("mr");
  if (o.lines.findIndex((x) => x.type === l.type && x.d === l.d && x.amount === l.amount && x.en === l.en) < o.lines.indexOf(l)) add("du");
  if (l.type === "hotel" && l.night! > pol.hotelCap) add("pl", { what: "plHotel", v: l.night, cap: pol.hotelCap });
  if (l.type === "meal" && l.amount > pol.mealCap) add("pl", { what: "plMeal", v: l.amount, cap: pol.mealCap });
  if (l.ai) add("ai", { ai: l.ai });
});
