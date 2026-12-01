// Bank reconciliation: typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json (data.*).
// Clients come from src/lib/clients.ts and are referred to by id; payer and customer names are raw strings shown through tx().
import type { ClientId } from "@/lib/clients";

export const AI_LOW = 75; // below this a suggestion is flagged and a person must check
export const STATEMENT_TX = 42; // transactions on statement no. 214
export const MON = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface AutoMatch { payer: string; ref: string; invoice: string; doc: string; amount: number; rule: number }
export const AUTO: AutoMatch[] = [
  { payer: "Mlekara Sunce d.o.o.", ref: "97 12-2026-0100", invoice: "2026-0100", doc: "1800003100", amount: 12000, rule: 1 },
  { payer: "Gradnja Plus d.o.o.", ref: "97 12-2026-0107", invoice: "2026-0107", doc: "1800003103", amount: 111370, rule: 1 },
  { payer: "Medic Line d.o.o.", ref: "97 12-2026-0114", invoice: "2026-0114", doc: "1800003106", amount: 210740, rule: 1 },
  { payer: "Agro Nova d.o.o.", ref: "97 12-2026-0121", invoice: "2026-0121", doc: "1800003109", amount: 79110, rule: 1 },
  { payer: "Tekstil Morava a.d.", ref: "97 12-2026-0128", invoice: "2026-0128", doc: "1800003112", amount: 178480, rule: 2 },
  { payer: "Pekara Zlatni Klas", ref: "97 12-2026-0135", invoice: "2026-0135", doc: "1800003115", amount: 47850, rule: 1 },
  { payer: "Elektro Vat d.o.o.", ref: "97 12-2026-0142", invoice: "2026-0142", doc: "1800003118", amount: 146220, rule: 1 },
  { payer: "Prevoz Brzi d.o.o.", ref: "97 12-2026-0149", invoice: "2026-0149", doc: "1800003121", amount: 15590, rule: 1 },
  { payer: "Vinarija Fruška", ref: "97 12-2026-0156", invoice: "2026-0156", doc: "1800003124", amount: 114960, rule: 1 },
  { payer: "Kancelarija Lux d.o.o.", ref: "97 12-2026-0163", invoice: "2026-0163", doc: "1800003127", amount: 213330, rule: 2 },
  { payer: "Auto Centar Ibar", ref: "97 12-2026-0170", invoice: "2026-0170", doc: "1800003130", amount: 82700, rule: 1 },
  { payer: "Print Studio Dunav", ref: "97 12-2026-0177", invoice: "2026-0177", doc: "1800003133", amount: 181070, rule: 1 },
  { payer: "Mlekara Sunce d.o.o.", ref: "97 12-2026-0184", invoice: "2026-0184", doc: "1800003136", amount: 50440, rule: 1 },
  { payer: "Gradnja Plus d.o.o.", ref: "97 12-2026-0191", invoice: "2026-0191", doc: "1800003139", amount: 149810, rule: 1 },
  { payer: "Medic Line d.o.o.", ref: "97 12-2026-0198", invoice: "2026-0198", doc: "1800003142", amount: 18180, rule: 2 },
  { payer: "Agro Nova d.o.o.", ref: "97 12-2026-0205", invoice: "2026-0205", doc: "1800003145", amount: 117550, rule: 1 },
  { payer: "Tekstil Morava a.d.", ref: "97 12-2026-0212", invoice: "2026-0212", doc: "1800003148", amount: 216920, rule: 1 },
  { payer: "Pekara Zlatni Klas", ref: "97 12-2026-0219", invoice: "2026-0219", doc: "1800003151", amount: 85290, rule: 1 },
  { payer: "Elektro Vat d.o.o.", ref: "97 12-2026-0226", invoice: "2026-0226", doc: "1800003154", amount: 184660, rule: 1 },
  { payer: "Prevoz Brzi d.o.o.", ref: "97 12-2026-0233", invoice: "2026-0233", doc: "1800003157", amount: 53030, rule: 2 },
  { payer: "Vinarija Fruška", ref: "97 12-2026-0240", invoice: "2026-0240", doc: "1800003160", amount: 152400, rule: 1 },
  { payer: "Kancelarija Lux d.o.o.", ref: "97 12-2026-0247", invoice: "2026-0247", doc: "1800003163", amount: 21770, rule: 1 },
  { payer: "Auto Centar Ibar", ref: "97 12-2026-0254", invoice: "2026-0254", doc: "1800003166", amount: 120140, rule: 1 },
  { payer: "Print Studio Dunav", ref: "97 12-2026-0261", invoice: "2026-0261", doc: "1800003169", amount: 219510, rule: 1 },
  { payer: "Mlekara Sunce d.o.o.", ref: "97 12-2026-0268", invoice: "2026-0268", doc: "1800003172", amount: 88880, rule: 2 },
  { payer: "Gradnja Plus d.o.o.", ref: "97 12-2026-0275", invoice: "2026-0275", doc: "1800003175", amount: 187250, rule: 1 },
  { payer: "Medic Line d.o.o.", ref: "97 12-2026-0282", invoice: "2026-0282", doc: "1800003178", amount: 56620, rule: 1 },
  { payer: "Agro Nova d.o.o.", ref: "97 12-2026-0289", invoice: "2026-0289", doc: "1800003181", amount: 155990, rule: 1 },
  { payer: "Tekstil Morava a.d.", ref: "97 12-2026-0296", invoice: "2026-0296", doc: "1800003184", amount: 24360, rule: 1 },
  { payer: "Pekara Zlatni Klas", ref: "97 12-2026-0303", invoice: "2026-0303", doc: "1800003187", amount: 123730, rule: 2 },
  { payer: "Elektro Vat d.o.o.", ref: "97 12-2026-0310", invoice: "2026-0310", doc: "1800003190", amount: 222100, rule: 1 },
];

export const BANK_PREVIEW: { date: string; payer: string; ref: string; amount: number }[] = [
  { date: "27.11.", payer: "Mlekara Sunce d.o.o.", ref: "97 12-2026-0451", amount: 120000 },
  { date: "27.11.", payer: "Gradnja Plus d.o.o.", ref: "97 12-2026-0502", amount: 315600 },
  { date: "27.11.", payer: "Medic Line d.o.o.", ref: "97 12-2026-0612", amount: 64800 },
  { date: "27.11.", payer: "Medic Line d.o.o.", ref: "97 12-2026-0612", amount: 64800 },
  { date: "27.11.", payer: "Agro Nova Holding", ref: "—", amount: 54000 },
];
export const ERP_PREVIEW: { doc: string; customer: string; invoice: string; amount: number; due: string }[] = [
  { doc: "1800004512", customer: "10045 Mlekara Sunce", invoice: "2026-0451", amount: 240000, due: "25.11." },
  { doc: "1800004588", customer: "10112 Gradnja Plus", invoice: "2026-0502", amount: 100200, due: "20.11." },
  { doc: "1800004601", customer: "10112 Gradnja Plus", invoice: "2026-0519", amount: 95400, due: "24.11." },
  { doc: "1800004644", customer: "10112 Gradnja Plus", invoice: "2026-0533", amount: 120000, due: "28.11." },
  { doc: "1800004702", customer: "10230 Agro Nova Šabac", invoice: "2026-0640", amount: 54000, due: "26.11." },
];

/** The open item in the books a suggestion points to (#117 match rows): ERP document, customer, invoice(s), open amount in RSD. */
export interface LedgerSide { doc: string; party: string; invoice: string; amount: number; note?: string }
/**
 * `open`: the open invoice amount in RSD where the payment differs from it (shown bank vs ledger, #108).
 * `ref` / `date`: the bank line's payment reference and booking date; `ledger`: the suggested match (none = nothing found).
 */
export interface AiItem { id: string; conf: number; payer: string; amount: number; target: string; flag?: boolean; open?: number; ref?: string; date?: string; ledger?: LedgerSide }
export const AI: AiItem[] = [
  { id: "a1", conf: 96, payer: "Mlekara Sunce d.o.o.", amount: 120000, target: "2026-0451 (240.000,00)", ref: "97 12-2026-0451", date: "27.11.",
    ledger: { doc: "1800004512", party: "10045 Mlekara Sunce", invoice: "2026-0451", amount: 240000 } },
  { id: "a2", conf: 93, payer: "Elektro Vat d.o.o.", amount: 87450, target: "2026-0871", ref: "97 12-2026-0817", date: "27.11.",
    ledger: { doc: "1800004720", party: "10088 Elektro Vat", invoice: "2026-0871", amount: 87450 } },
  { id: "a3", conf: 91, payer: "Gradnja Plus d.o.o.", amount: 315600, target: "2026-0502 + 0519 + 0533", ref: "97 12-2026-0502", date: "27.11.",
    ledger: { doc: "1800004588 + 4601 + 4644", party: "10112 Gradnja Plus", invoice: "2026-0502 + 0519 + 0533", amount: 315600 } },
  { id: "a4", conf: 95, payer: "Pekara Zlatni Klas", amount: 132000, target: "2026-0688", ref: "—", date: "27.11.",
    ledger: { doc: "1800004655", party: "10150 Pekara Zlatni Klas", invoice: "2026-0688", amount: 132000 } },
  { id: "a5", conf: 88, payer: "Vinarija Fruška (EUR)", amount: 290580, target: "2026-0702 (EUR 2.500,00)", ref: "INV 2026-0702", date: "27.11.",
    ledger: { doc: "1800004690", party: "10201 Vinarija Fruška", invoice: "2026-0702", amount: 292920, note: "EUR 2.500,00" } },
  { id: "a6", conf: 84, payer: "Agro Nova Holding", amount: 54000, target: "2026-0640 (Agro Nova Šabac)", ref: "—", date: "27.11.",
    ledger: { doc: "1800004702", party: "10230 Agro Nova Šabac", invoice: "2026-0640", amount: 54000 } },
  { id: "a7", conf: 79, payer: "Medic Line d.o.o.", amount: 64800, target: "—", flag: true, ref: "97 12-2026-0612", date: "27.11." },
  { id: "a8", conf: 62, payer: "Tekstil Morava a.d.", amount: 45000, target: "2026-0655 (54.000,00)", flag: true, open: 54000, ref: "97 12-2026-0655", date: "27.11.",
    ledger: { doc: "1800004660", party: "10175 Tekstil Morava", invoice: "2026-0655", amount: 54000 } },
];
/** Balance of bank account 2410 in the books and on the statement before statement no. 214 (invented). */
export const OPENING = 4812300;

export interface Manual { payer: string; amount: number; ref: string }
export const MANUAL: Manual[] = [
  { payer: "Nepoznat uplatilac", amount: 18500, ref: "—" },
  { payer: "Kancelarija Lux d.o.o.", amount: 9900, ref: "povraćaj" },
  { payer: "Auto Centar Ibar", amount: 76300, ref: "97 12-2026-0390" },
];

export type StmtStatus = "done" | "review" | "ready" | "waiting";
export interface StatementRow { client: ClientId; bank: string; stmt: string; tx: number; status: StmtStatus; d: number; m: number; active?: boolean; open?: number }
export const CLIENT_ROWS: StatementRow[] = [
  { client: "c1", bank: "Banka A", stmt: "214", tx: 42, status: "review", d: 30, m: 11, active: true },
  { client: "c2", bank: "Banka B", stmt: "118", tx: 67, status: "ready", d: 30, m: 11, open: 0 },
  { client: "c3", bank: "Banka A", stmt: "331", tx: 29, status: "done", d: 27, m: 11, open: 0 },
  { client: "c4", bank: "Banka C", stmt: "92", tx: 118, status: "review", d: 2, m: 12, open: 14 },
  { client: "c5", bank: "Banka B", stmt: "—", tx: 0, status: "waiting", d: 3, m: 12, open: 0 },
  { client: "c6", bank: "Banka A", stmt: "57", tx: 18, status: "ready", d: 4, m: 12, open: 0 },
];

export interface SheetRow { date: string; payer: string; amount: number; inv: string; tick: boolean; hot?: boolean; note: boolean }
export const SHEET: SheetRow[] = [
  { date: "27.11.", payer: "Mlekara Sunce d.o.o.", amount: 120000, inv: "2026-0451", tick: true, note: true },
  { date: "27.11.", payer: "Elektro Vat d.o.o.", amount: 87450, inv: "?", tick: false, note: true },
  { date: "27.11.", payer: "Gradnja Plus d.o.o.", amount: 315600, inv: "0502+0519+0533", tick: true, note: true },
  { date: "27.11.", payer: "Medic Line d.o.o.", amount: 64800, inv: "2026-0612", tick: true, hot: true, note: true },
  { date: "27.11.", payer: "Tekstil Morava a.d.", amount: 45000, inv: "", tick: false, hot: true, note: true },
  { date: "27.11.", payer: "Pekara Zlatni Klas", amount: 132000, inv: "", tick: false, note: false },
];

/** Posting lines per suggestion: [account, debit, credit]. */
export const POSTING: Record<string, [number, number, number][]> = {"a1":[[2410,120000,0],[2040,0,120000]],"a2":[[2410,87450,0],[2040,0,87450]],"a3":[[2410,315600,0],[2040,0,315600]],"a4":[[2410,132000,0],[2040,0,132000]],"a5":[[2410,290580,0],[5570,2340,0],[2050,0,292920]],"a6":[[2410,54000,0],[2040,0,54000]],"a7":[[2410,64800,0],[4300,0,64800]],"a8":[]};
export const AI_TEST = { cases: 600, correct: 552, falsePos: 21, falseNeg: 27 };
export const POST_FIELDS: [string, string, string][] = [["DocDate","Date","2026-11-27"],["CompanyCode","Text (4)","1000"],["Account","Number (4)","2410"],["CustomerNo","Number (5)","10045"],["Debit","Decimal (15,2)","120000.00"],["Credit","Decimal (15,2)","0.00"],["Currency","Text (3)","RSD"],["Reference","Text (20)","97 12-2026-0451"],["InvoiceNo","Text (12)","2026-0451"],["MatchSource","Text (6)","rule | ai | manual"]];
export const IMPACT = { hours: [38, 52, 61, 66, 70, 74], err: [3.1, 2.4, 1.6, 1.1, 0.8, 0.6], auto: [52, 60, 66, 70, 72, 74], ovr: [22, 18, 15, 12, 11, 9] };
