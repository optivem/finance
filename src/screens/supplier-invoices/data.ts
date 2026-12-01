// Supplier invoices: typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json (data.*, need, aisetup, impact, help).
// Clients come from src/lib/clients.ts and are referred to by id; supplier names and invoice lines are raw strings shown through tx().
import type { ClientId } from "@/lib/clients";

export const USER = "Ana Petrović"; // invented accountant
export const LOW_CONF = 75; // a field or suggestion below this is flagged
export type Channel = "sef" | "email" | "scan";

/** Invoices received this month, per client and channel. */
export const INBOX: { client: ClientId; sef: number; email: number; scan: number }[] = [
  { client: "c1", sef: 30, email: 9, scan: 3 },
  { client: "c2", sef: 22, email: 8, scan: 1 },
  { client: "c3", sef: 25, email: 9, scan: 4 },
  { client: "c4", sef: 15, email: 4, scan: 0 },
  { client: "c5", sef: 23, email: 8, scan: 3 },
  { client: "c6", sef: 14, email: 6, scan: 2 },
];

export type FieldKey = "supplier" | "pib" | "invoice" | "date" | "due" | "net" | "vat" | "total" | "ref";
export interface Sample { key: "sampleSef" | "sampleEmail" | "sampleScan"; channel: Channel; client: ClientId; supplier: string; pib: string; invoice: string; date: string; due: string; net: number; vat: number; ref: string; lines: [string, number, number][]; conf: Record<FieldKey, number> }
export const SAMPLES: Sample[] = [
  { key: "sampleSef", channel: "sef", client: "c4", supplier: "Elektro Servis Niš d.o.o.", pib: "104827356", invoice: "ES-2026-1190", date: "18.11.2026", due: "18.12.2026", net: 45000, vat: 9000, ref: "Ugovor 14/2026", lines: [["Održavanje solarne elektrane, novembar", 1, 45000]], conf: { supplier: 100, pib: 100, invoice: 100, date: 100, due: 100, net: 100, vat: 100, total: 100, ref: 100 } },
  { key: "sampleEmail", channel: "email", client: "c6", supplier: "Kancelarija Plus d.o.o.", pib: "105637181", invoice: "KP-3307", date: "20.11.2026", due: "05.12.2026", net: 28500, vat: 5700, ref: "—", lines: [["Papir A4, 80 g (kutija)", 15, 1300], ["Toner, crni", 3, 3000]], conf: { supplier: 99, pib: 99, invoice: 98, date: 97, due: 96, net: 99, vat: 98, total: 99, ref: 90 } },
  { key: "sampleScan", channel: "scan", client: "c2", supplier: "Lab Oprema d.o.o.", pib: "108284938", invoice: "LO-11-2026-36", date: "21.11.2026", due: "21.12.2026", net: 49500, vat: 9900, ref: "NAR-0219", lines: [["Epruvete, set 500 kom", 9, 5500]], conf: { supplier: 96, pib: 64, invoice: 93, date: 89, due: 88, net: 95, vat: 95, total: 96, ref: 82 } },
];

/** The checked invoices (a sample with the exceptions). pib null = foreign supplier, sef null = not applicable, cur = currency other than RSD. */
/** What a failed check saw (#108): where the invoice came from, the PIB in master data, the earlier invoice, the PO quantity. */
export interface CheckFacts { src: "scan" | "pdf" | "sef"; master?: string; dupOf?: { invoice: string; date: string }; qty?: { inv: number; po: number; unit: string; ref: string } }
export interface Checked { id: string; client: ClientId; supplier: string; invoice: string; pib: string | null; net: number; vat: number; cur?: string; sef: boolean | null; dup: boolean; po: "ok" | "fail" | "na"; facts?: CheckFacts }
export const CHECKED: Checked[] = [
  { id: "a1", client: "c3", supplier: "Veletrgovina Banat d.o.o.", invoice: "VB-2026-0871", pib: "106552192", net: 120000, vat: 21600, sef: true, dup: false, po: "na", facts: { src: "sef" } },
  { id: "a2", client: "c1", supplier: "Agrohemija Sombor d.o.o.", invoice: "F1043", pib: "110483720", net: 70000, vat: 14000, sef: true, dup: true, po: "na", facts: { src: "sef", dupOf: { invoice: "F-1043", date: "12.11.2026" } } },
  { id: "a3", client: "c5", supplier: "Betonjerka Srem d.o.o.", invoice: "BS-5521", pib: "103995812", net: 360000, vat: 72000, sef: false, dup: false, po: "ok", facts: { src: "pdf" } },
  { id: "a4", client: "c2", supplier: "Lab Oprema d.o.o.", invoice: "LO-11-2026-36", pib: "108284938", net: 49500, vat: 9900, sef: true, dup: false, po: "ok", facts: { src: "scan", master: "108264938" } },
  { id: "a5", client: "c6", supplier: "Labortechnik Weber GmbH", invoice: "2026-4418", pib: null, net: 3850, vat: 0, cur: "EUR", sef: null, dup: false, po: "ok" },
  { id: "a6", client: "c5", supplier: "Armatura Kragujevac d.o.o.", invoice: "AK-778", pib: "111720469", net: 180000, vat: 36000, sef: true, dup: false, po: "fail", facts: { src: "sef", qty: { inv: 120, po: 100, unit: "t", ref: "NAR-311" } } },
  { id: "o1", client: "c4", supplier: "Elektro Servis Niš d.o.o.", invoice: "ES-2026-1190", pib: "104827356", net: 45000, vat: 9000, sef: true, dup: false, po: "na" },
  { id: "o2", client: "c2", supplier: "Medicinski Materijal d.o.o.", invoice: "MM-9921", pib: "109173645", net: 120000, vat: 24000, sef: true, dup: false, po: "ok" },
  { id: "o3", client: "c6", supplier: "Kancelarija Plus d.o.o.", invoice: "KP-3307", pib: "105637181", net: 28500, vat: 5700, sef: true, dup: false, po: "na" },
  { id: "o4", client: "c1", supplier: "Gorivo Promet d.o.o.", invoice: "GP-55120", pib: "112304583", net: 62000, vat: 12400, sef: true, dup: false, po: "na" },
];

export interface AiItem { id: string; client: ClientId; supplier: string; invoice: string; amount: number; cur?: string; conf: number; flag: boolean }
export const AI: AiItem[] = [
  { id: "a1", client: "c3", supplier: "Veletrgovina Banat d.o.o.", invoice: "VB-2026-0871", amount: 141600, conf: 93, flag: false },
  { id: "a2", client: "c1", supplier: "Agrohemija Sombor d.o.o.", invoice: "F1043", amount: 84000, conf: 94, flag: true },
  { id: "a3", client: "c5", supplier: "Betonjerka Srem d.o.o.", invoice: "BS-5521", amount: 432000, conf: 97, flag: true },
  { id: "a4", client: "c2", supplier: "Lab Oprema d.o.o.", invoice: "LO-11-2026-36", amount: 59400, conf: 91, flag: true },
  { id: "a5", client: "c6", supplier: "Labortechnik Weber GmbH", invoice: "2026-4418", amount: 3850, cur: "EUR", conf: 86, flag: false },
  { id: "a6", client: "c5", supplier: "Armatura Kragujevac d.o.o.", invoice: "AK-778", amount: 216000, conf: 72, flag: true },
];

export interface Manual { client: ClientId; supplier: string; amount: number; channel: Channel }
export const MANUAL: Manual[] = [
  { client: "c3", supplier: "Pekara Zora", amount: 18360, channel: "scan" },
  { client: "c1", supplier: "Servis Mehanizacija d.o.o.", amount: 66000, channel: "sef" },
  { client: "c4", supplier: "Inverter Tech d.o.o.", amount: 1200000, channel: "sef" },
];

/** Posting for suggestion a1: account, debit, credit (account names in data.posting). */
export const POSTING: { acct: string; d: number; c: number }[] = [
  { acct: "5120", d: 120000, c: 0 },
  { acct: "2700", d: 19200, c: 0 },
  { acct: "2710", d: 2400, c: 0 },
  { acct: "4350", d: 0, c: 141600 },
];
export const ERP_LAYOUT: [string, string, string][] = [["doc_no","string(30)","VB-2026-0871"],["client_id","string(6)","C3"],["supplier_pib","string(9)","106552192"],["doc_date","date","2026-11-18"],["due_date","date","2026-12-18"],["account","string(4)","5120"],["debit","decimal(14,2)","120000.00"],["credit","decimal(14,2)","0.00"],["currency","char(3)","RSD"],["vat_code","string(3)","S20"],["approved_by","string(40)","AP"]];
export const AISETUP = { cases: 400, correct: 372, fp: 14, fn: 14, threshold: 75 };
export const IMPACT_SERIES: { key: "hours" | "errors" | "auto" | "override"; unit: string; dec: number; v: number[] }[] = [
  { key: "hours", unit: " h", dec: 0, v: [7, 9, 11, 13, 15, 16] },
  { key: "errors", unit: "%", dec: 1, v: [3.8, 3, 2.3, 1.7, 1.4, 1.1] },
  { key: "auto", unit: "%", dec: 0, v: [78, 84, 88, 91, 93, 95] },
  { key: "override", unit: "%", dec: 0, v: [18, 16, 14, 12, 11, 9] },
];
