// SEF e-invoice lifecycle (#94): typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json.
// SEF (Sistem elektronskih faktura) is the Serbian state e-invoicing system: every invoice between businesses goes through it.
// Outgoing invoices are created in the client's ERP and sent to SEF; incoming ones arrive in SEF and must be accepted or
// rejected within a deadline, then posted in the ERP. Incoming invoices reuse the supplier-invoices records (same suppliers,
// numbers and amounts). Statuses are kept as a mapping table (system status -> standard status) so another country's
// e-invoicing system (#103) is one more country pack with an `eInvoicing` block (src/lib/country-rules/).
import type { ClientId } from "@/lib/clients";
import { COUNTRIES, type CountryCode, type EInvStd, type EInvoicingRules } from "@/lib/country-rules";
import { CHECKED } from "@/screens/supplier-invoices/data";

export const USER = "Ana Petrović"; // invented accountant
/** The demo day; countdowns are counted to this date. */
export const TODAY = "2026-11-30";
/** The demo month (KPI "rejected this month"). */
export const MONTH = "2026-11";
/** Warn when this many days or fewer are left to accept or reject an incoming invoice. */
export const WARN_DAYS = 3;

// ---- E-invoicing systems and their statuses (#103: one per country, read from the country packs' `eInvoicing` block) ----

/** The country-neutral statuses every screen works with. */
export const STD_STATUSES = ["draft", "sent", "delivered", "accepted", "rejected", "cancelled", "reversed"] as const satisfies readonly EInvStd[];
export type StdStatus = (typeof STD_STATUSES)[number];

/** System id ("sef", "ksef", ...): the pack's eInvoicing.id, also the connector schema id. */
export type SystemId = string;
/** One national e-invoicing system with its country (ISO 3166). Mandates and dates are demo data: check current law. */
export interface EInvoiceSystem extends Omit<EInvoicingRules, "statuses"> { country: CountryCode }

/** Countries in the order the screen lists them: the ones with a system first (as in #103), then the rest by code. */
const FIRST = ["RS", "PL", "RO", "HU", "HR", "AT", "DE"];
const rank = (c: string) => (FIRST.includes(c) ? FIRST.indexOf(c) : FIRST.length);
const ORDERED = [...COUNTRIES].sort((a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code));

/** Every country with a pack, and its e-invoicing system (null = no mandate in this demo). */
export const EINV_COUNTRIES: { code: CountryCode; system: SystemId | null }[] = ORDERED.map((c) => ({ code: c.code, system: c.eInvoicing?.id ?? null }));

export const SYSTEMS: EInvoiceSystem[] = ORDERED.filter((c) => c.eInvoicing).map((c) => {
  const { statuses: _s, ...sys } = c.eInvoicing!;
  return { ...sys, country: c.code };
});

/** One status of a system: its code (as the system's API names it), its name in the country's language and the standard status. */
export interface StatusMapping { system: SystemId; code: string; native: string; std: StdStatus }
export const STATUS_MAP: StatusMapping[] = ORDERED.flatMap((c) => (c.eInvoicing?.statuses ?? []).map((m) => ({ system: c.eInvoicing!.id, ...m })));

/** The ERP each client runs (names as in the integrations diagram, shown as-is). */
export const CLIENT_ERP: Record<ClientId, string> = {
  c1: "SAP S/4HANA",
  c2: "SAP Business One",
  c3: "Business Central",
  c4: "Business Central",
  c5: "SAP Business One",
  c6: "Microsoft Dynamics NAV",
};

// ---- Outgoing: sales invoices created in the client's ERP and sent to SEF ----

/** One status change in SEF: the status code and when it happened (ISO date-time, local time). */
export type TimelineEvent = [code: string, at: string];

export interface Outgoing {
  id: string;
  system: SystemId;
  client: ClientId;
  customer: string;
  /** PIB = Serbian tax number of the buyer. */
  pib: string;
  number: string;
  issued: string;
  net: number;
  vat: number;
  /** Current status code in the system. */
  code: string;
  timeline: TimelineEvent[];
  /** The buyer's rejection reason or remark (text in i18n under data.reason.<id>). */
  reason?: boolean;
  /** What fixes it: a corrected invoice (after a rejection) or a credit note (an accepted invoice that was too high). */
  fix?: "corrected" | "credit";
  /** Amount of the credit note, net (only for fix = credit). */
  creditNet?: number;
  /** VAT on the credit note at the invoice's rate (only for fix = credit). */
  creditVat?: number;
}

export const OUTGOING: Outgoing[] = [
  { id: "s1", system: "sef", client: "c1", customer: "Mlin Bačka d.o.o.", pib: "101234567", number: "AR-2026-0431", issued: "2026-11-30", net: 410000, vat: 82000, code: "Draft",
    timeline: [["Draft", "2026-11-30T08:12"]] },
  { id: "s2", system: "sef", client: "c4", customer: "Elektro Mreža Jug d.o.o.", pib: "105556781", number: "SI-26-083", issued: "2026-11-30", net: 265000, vat: 53000, code: "Draft",
    timeline: [["Draft", "2026-11-30T09:40"]] },
  { id: "s3", system: "sef", client: "c2", customer: "Apoteka Sunce d.o.o.", pib: "106789012", number: "MN-26-1240", issued: "2026-11-27", net: 96000, vat: 9600, code: "Sent",
    timeline: [["Draft", "2026-11-27T10:05"], ["Sent", "2026-11-27T10:06"]] },
  { id: "s4", system: "sef", client: "c3", customer: "Turist Plus d.o.o.", pib: "108901234", number: "HO-2026-322", issued: "2026-11-24", net: 154000, vat: 30800, code: "Seen",
    timeline: [["Draft", "2026-11-24T13:20"], ["Sent", "2026-11-24T13:21"], ["Seen", "2026-11-25T09:02"]] },
  { id: "s5", system: "sef", client: "c4", customer: "Elektro Mreža Jug d.o.o.", pib: "105556781", number: "SI-26-081", issued: "2026-11-18", net: 1050000, vat: 210000, code: "Approved",
    timeline: [["Draft", "2026-11-18T11:00"], ["Sent", "2026-11-18T11:01"], ["Seen", "2026-11-19T08:45"], ["Approved", "2026-11-20T14:10"]] },
  { id: "s6", system: "sef", client: "c5", customer: "Stan Invest d.o.o.", pib: "104455667", number: "GP-2026-1121", issued: "2026-11-20", net: 720000, vat: 144000, code: "Rejected",
    timeline: [["Draft", "2026-11-20T15:30"], ["Sent", "2026-11-20T15:31"], ["Seen", "2026-11-21T10:12"], ["Rejected", "2026-11-23T09:30"]], reason: true, fix: "corrected" },
  { id: "s7", system: "sef", client: "c6", customer: "Apoteka Sunce d.o.o.", pib: "106789012", number: "FL-2026-0570", issued: "2026-11-21", net: 185000, vat: 37000, code: "Rejected",
    timeline: [["Draft", "2026-11-21T12:00"], ["Sent", "2026-11-21T12:02"], ["Rejected", "2026-11-25T16:40"]], reason: true, fix: "corrected" },
  { id: "s8", system: "sef", client: "c1", customer: "Mlin Bačka d.o.o.", pib: "101234567", number: "AR-2026-0425", issued: "2026-11-12", net: 318000, vat: 63600, code: "Approved",
    timeline: [["Draft", "2026-11-12T09:15"], ["Sent", "2026-11-12T09:16"], ["Seen", "2026-11-12T13:30"], ["Approved", "2026-11-14T10:05"]], reason: true, fix: "credit", creditNet: 15900, creditVat: 3180 },
  { id: "s9", system: "sef", client: "c2", customer: "Apoteka Sunce d.o.o.", pib: "106789012", number: "MN-26-1229", issued: "2026-11-16", net: 48000, vat: 4800, code: "Cancelled",
    timeline: [["Draft", "2026-11-16T08:30"], ["Sent", "2026-11-16T08:31"], ["Cancelled", "2026-11-16T11:20"]], reason: true },
  { id: "s10", system: "sef", client: "c3", customer: "Turist Plus d.o.o.", pib: "108901234", number: "HO-2026-317", issued: "2026-11-05", net: 88000, vat: 17600, code: "Storno",
    timeline: [["Draft", "2026-11-05T10:00"], ["Sent", "2026-11-05T10:01"], ["Approved", "2026-11-06T09:30"], ["Storno", "2026-11-10T12:45"]], reason: true },
];

// ---- Incoming: supplier invoices waiting in SEF (the supplier-invoices records sent through SEF) ----

/** How the invoice matches the purchase order and goods receipt in the ERP. */
export type Match = "ok" | "diff" | "none" | "dup";
export interface Incoming {
  id: string;
  system: SystemId;
  client: ClientId;
  supplier: string;
  pib: string;
  invoice: string;
  net: number;
  vat: number;
  /** Day it arrived in SEF (ISO). */
  received: string;
  code: string;
  /** Purchase order and goods receipt numbers in the ERP (null = none found). */
  po: string | null;
  grn: string | null;
  match: Match;
  /** How sure the software is about its suggestion, in %. */
  conf: number;
}

/** What only SEF knows about each supplier-invoices record: arrival, status, order and receipt references. */
const ARRIVAL: Record<string, { received: string; code: string; po: string | null; grn: string | null; conf: number }> = {
  a2: { received: "2026-11-16", code: "Seen", po: null, grn: null, conf: 94 },
  a6: { received: "2026-11-17", code: "Seen", po: "NAR-0512", grn: "PR-0498", conf: 72 },
  o4: { received: "2026-11-18", code: "Seen", po: null, grn: null, conf: 92 },
  o1: { received: "2026-11-19", code: "Seen", po: null, grn: null, conf: 95 },
  a1: { received: "2026-11-20", code: "Seen", po: "NAR-0347", grn: "PR-0341", conf: 93 },
  a4: { received: "2026-11-21", code: "New", po: "NAR-0219", grn: "PR-0226", conf: 91 },
  o2: { received: "2026-11-24", code: "New", po: "NAR-0233", grn: "PR-0240", conf: 96 },
  o3: { received: "2026-11-26", code: "New", po: null, grn: null, conf: 90 },
};

export const INCOMING: Incoming[] = CHECKED.filter((c) => c.sef && ARRIVAL[c.id]).map((c): Incoming => {
  const a = ARRIVAL[c.id];
  const match: Match = c.dup ? "dup" : c.po === "fail" ? "diff" : a.po ? "ok" : "none";
  return { id: c.id, system: "sef", client: c.client, supplier: c.supplier, pib: c.pib ?? "", invoice: c.invoice, net: c.net, vat: c.vat, ...a, match };
}).sort((x, y) => x.received.localeCompare(y.received));

/** Why an incoming invoice is rejected (text in i18n under rejectReason.<key>). */
export const REJECT_REASONS = ["amount", "noOrder", "duplicate", "buyer", "other"] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];
