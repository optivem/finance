// "Where does this number come from" (#96): the lineage of a figure on screen, keyed by figure id.
// Read-only and invented. A figure is a sum of many postings; the trail follows the largest one from our ledger line
// to the ERP document and on to the SEF e-invoice or the bank statement line. Document numbers are made up in each
// system's own format (SAP 51000xxxxx, NAV / Business Central PINV-xxxxx / SINV-xxxxx, SEF numeric id, bank statement line).
import { clientById, type ClientId } from "@/lib/clients";

/** What kind of document sits behind the posting: a sales invoice, a purchase invoice or an internal journal. */
type Kind = "sale" | "purchase" | "journal";
/** The outside source at the end of the trail: an e-invoice in SEF, a bank statement line, or none (internal booking). */
type Origin = "sef" | "bank" | null;
/** account, kind, origin, share of the figure the traced posting makes up, number of postings in the figure. */
type Src = [account: string, kind: Kind, origin: Origin, share: number, postings: number];

/** Figure id -> where it comes from. Ids: `vat:<box>`, `fs:<statement line>`, `cfo:<kpi>`. */
export const LINEAGE: Record<string, Src> = {
  // VAT readiness: POPDV boxes (VAT amount column)
  "vat:b32": ["470", "sale", "sef", 0.22, 38], "vat:b34": ["470", "sale", "sef", 0.31, 12], "vat:b3a": ["470", "purchase", "bank", 0.6, 2],
  "vat:b8a": ["270", "purchase", "sef", 0.14, 64], "vat:b8g": ["270", "purchase", "sef", 0.27, 9], "vat:b8e": ["270", "purchase", "bank", 0.6, 2],
  // Financial statements: balance sheet
  "fs:intang": ["014", "purchase", "sef", 0.4, 3], "fs:ppe": ["022", "purchase", "sef", 0.18, 9], "fs:inv": ["101", "purchase", "sef", 0.07, 54],
  "fs:trade": ["204", "sale", "sef", 0.09, 71], "fs:otherRec": ["228", "journal", "bank", 0.3, 6], "fs:prepaid": ["280", "purchase", "sef", 0.25, 5],
  "fs:cash": ["241", "journal", "bank", 0.12, 140], "fs:capital": ["302", "journal", null, 1, 1], "fs:retained": ["340", "journal", null, 1, 1],
  "fs:result": ["341", "journal", null, 1, 1], "fs:loansLt": ["414", "journal", "bank", 0.5, 2], "fs:loansSt": ["422", "journal", "bank", 0.5, 3],
  "fs:payables": ["435", "purchase", "sef", 0.08, 88], "fs:wages": ["450", "journal", "bank", 0.9, 1], "fs:taxes": ["470", "journal", "bank", 0.6, 2],
  // Financial statements: income statement
  "fs:salesGoods": ["604", "sale", "sef", 0.06, 210], "fs:salesServ": ["614", "sale", "sef", 0.11, 64], "fs:otherInc": ["640", "journal", "bank", 0.4, 4],
  "fs:cogs": ["501", "journal", null, 0.1, 30], "fs:materials": ["511", "purchase", "sef", 0.09, 41], "fs:energy": ["513", "purchase", "sef", 0.35, 4],
  "fs:staff": ["520", "journal", "bank", 0.1, 11], "fs:services": ["531", "purchase", "sef", 0.12, 37], "fs:depr": ["540", "journal", null, 0.1, 11],
  "fs:otherExp": ["550", "purchase", "sef", 0.15, 22], "fs:finInc": ["662", "journal", "bank", 0.5, 3], "fs:finExp": ["562", "journal", "bank", 0.4, 5],
  "fs:tax": ["721", "journal", null, 1, 1],
  // Financial statements: cash flow (the movement behind the line)
  "fs:netProfit": ["341", "journal", null, 1, 1], "fs:cfDepr": ["540", "journal", null, 0.1, 11], "fs:dInv": ["101", "purchase", "sef", 0.07, 54],
  "fs:dTrade": ["204", "sale", "bank", 0.09, 71], "fs:dOtherRec": ["228", "journal", "bank", 0.3, 6], "fs:dPayables": ["435", "purchase", "bank", 0.08, 88],
  "fs:dOtherLiab": ["450", "journal", "bank", 0.5, 3], "fs:capex": ["022", "purchase", "sef", 0.18, 9], "fs:dLoans": ["414", "journal", "bank", 0.5, 2],
  "fs:dEquity": ["302", "journal", "bank", 1, 1], "fs:cashStart": ["241", "journal", "bank", 0.12, 140],
  // CFO dashboard: KPIs that are posted amounts
  "cfo:rev": ["604", "sale", "sef", 0.05, 260], "cfo:cash": ["241", "journal", "bank", 0.12, 140],
};

/** The system each client books in, named as in `src/lib/connectors.ts`. */
export const CLIENT_ERP: Record<ClientId, string> = { c1: "SAP S/4HANA", c2: "Odoo", c3: "Business Central", c4: "Pantheon", c5: "SAP Business One", c6: "Excel / CSV" };
/** Invented ERP users who posted the documents. */
const ERP_USERS = ["M. Jovanović", "S. Đorđević", "T. Nikolić", "V. Stanković"];

export type TrailSystem = "ledger" | "erp" | "sef" | "bank";
/** Who last changed a hop: a person (name shown as-is) or an automatic step, as a key under common `trail.by.*`. */
/** `name`: the ERP or file system as named in connectors.ts; `row`: an Excel import, shown as "row N of <file>". */
export interface TrailHop { system: TrailSystem; name?: string; row?: number; doc: string; date: string; amount: number; by: { key: string; who?: string } }
export interface Trail { figure: string; account: string; kind: Kind; postings: number; share: number; traced: number; hops: TrailHop[] }

/** Small stable hash, so the same figure always shows the same made-up numbers. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pad = (n: number, w: number) => String(n).padStart(w, "0");
const nov = (d: number) => `2026-11-${pad(Math.min(28, Math.max(1, d)), 2)}`;

export const hasTrail = (figure: string) => figure in LINEAGE;

/**
 * The trail of one figure for one client: our ledger line, the ERP document, then the SEF invoice or bank line.
 * `amount` is the figure as shown; the traced posting is its share of it (same amount on every hop).
 */
export function trailOf(figure: string, amount: number, client: ClientId = "c1"): Trail | null {
  const src = LINEAGE[figure];
  if (!src) return null;
  const [account, kind, origin, share, postings] = src;
  const h = hash(`${figure}|${client}`);
  const traced = Math.round(amount * share * 100) / 100;
  const day = 4 + (h % 22);
  const erp = CLIENT_ERP[client], n5 = pad(h % 100000, 5);
  /** A made-up document number in the system's own format. */
  const erpDoc: Record<string, string> = {
    "SAP S/4HANA": `51000${n5}`,
    "SAP Business One": String(100000 + (h % 900000)),
    "Odoo": `${kind === "sale" ? "INV" : kind === "purchase" ? "BILL" : "MISC"}/2026/${n5}`,
    "Business Central": `${kind === "sale" ? "SINV" : kind === "purchase" ? "PINV" : "GJNL"}-${pad(10000 + (h % 90000), 5)}`,
    "Pantheon": `26-${kind === "sale" ? "300" : kind === "purchase" ? "100" : "900"}-${pad(h % 1000000, 6)}`,
    "Excel / CSV": `Knjizenja_2026-11.xlsx`,
  };
  const hops: TrailHop[] = [
    { system: "ledger", doc: `GL-2611-${pad((h >>> 9) % 10000, 4)}`, date: nov(day + 1), amount: traced, by: { key: "checked", who: clientById(client).work.who } },
    { system: "erp", name: erp, ...(erp === "Excel / CSV" ? { row: 2 + (h % 480) } : {}), doc: erpDoc[erp], date: nov(day), amount: traced, by: { key: "posted", who: ERP_USERS[h % ERP_USERS.length] } },
  ];
  if (origin === "sef") hops.push({ system: "sef", doc: String(10000000 + ((h >>> 5) % 89999999)), date: nov(day - 1 - (h % 2)), amount: traced, by: { key: kind === "sale" ? "issuedUs" : "issuedSupplier" } });
  if (origin === "bank") hops.push({ system: "bank", doc: `${200 + (h % 60)}/2026 · ${1 + (h % 23)}`, date: nov(day), amount: traced, by: { key: "bankImport" } });
  return { figure, account, kind, postings, share, traced, hops };
}
