// Payment reminders (dunning, SR: opomene): typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json.
// The firm runs the reminder process on behalf of its clients (src/lib/clients.ts): each open invoice was issued by a client
// to one of its customers, and a reminder goes out in the client's name. The client view (#83) reads the same records.
import type { ClientId } from "@/lib/clients";
import type { Lang } from "@/i18n";

export const USER = "Ana Petrović"; // invented accountant who approves the run
/** The day of the reminder run; days overdue are counted to this date (the demo month is November 2026). */
export const RUN_DATE = "2026-11-30";
/** EUR invoices are added to the RSD totals at this rate (demo rate). */
export const EUR_RSD = 117.2;

export type Currency = "RSD" | "EUR";
export type CustomerId = "k1" | "k2" | "k3" | "k4" | "k5" | "k6" | "k7" | "k8";

/** A customer of one of the firm's clients: the party that owes the money and receives the reminder. */
export interface Customer {
  id: CustomerId;
  name: string;
  /** ISO 3166 country code. */
  country: "RS" | "DE" | "FR" | "HU";
  /** Language of the reminder emails. */
  lang: Lang;
  email: string;
  /** An agreed payment plan: reminders are skipped automatically. */
  plan: boolean;
}

export const CUSTOMERS: Customer[] = [
  { id: "k1", name: "Mlin Bačka d.o.o.", country: "RS", lang: "sr", email: "racunovodstvo@mlin-backa.example", plan: false },
  { id: "k2", name: "Apoteka Sunce d.o.o.", country: "RS", lang: "sr", email: "finansije@apoteka-sunce.example", plan: false },
  { id: "k3", name: "Turist Plus d.o.o.", country: "RS", lang: "sr", email: "office@turist-plus.example", plan: false },
  { id: "k4", name: "Stan Invest d.o.o.", country: "RS", lang: "sr", email: "placanja@stan-invest.example", plan: true },
  { id: "k5", name: "Elektro Mreža Jug d.o.o.", country: "RS", lang: "sr", email: "nabavka@emjug.example", plan: false },
  { id: "k6", name: "Nordfeld Agrar GmbH", country: "DE", lang: "de", email: "buchhaltung@nordfeld-agrar.example", plan: false },
  { id: "k7", name: "Laboratoires Rive Claire SARL", country: "FR", lang: "fr", email: "comptabilite@rive-claire.example", plan: false },
  { id: "k8", name: "Danube Travel Partners Kft.", country: "HU", lang: "en", email: "accounts@danube-travel.example", plan: false },
];

/** An open sales invoice of a client to its customer. Dates are ISO days. `conf` is how sure the AI is about its draft and tone. */
export interface OpenInvoice {
  id: string;
  client: ClientId;
  customer: CustomerId;
  number: string;
  issued: string;
  due: string;
  amount: number;
  cur: Currency;
  conf: number;
  /** The customer disputes the invoice: reminders are skipped automatically. */
  disputed?: boolean;
  /** The AI has a remark on this invoice (text in i18n under data.notes.<id>). */
  note?: boolean;
}

export const INVOICES: OpenInvoice[] = [
  { id: "i01", client: "c1", customer: "k1", number: "AR-2026-0412", issued: "2026-10-26", due: "2026-11-25", amount: 480000, cur: "RSD", conf: 96 },
  { id: "i02", client: "c1", customer: "k6", number: "AR-2026-0398", issued: "2026-10-01", due: "2026-10-31", amount: 6800, cur: "EUR", conf: 93 },
  { id: "i03", client: "c2", customer: "k2", number: "MN-26-1187", issued: "2026-10-13", due: "2026-11-12", amount: 212400, cur: "RSD", conf: 94 },
  { id: "i04", client: "c2", customer: "k2", number: "MN-26-1215", issued: "2026-11-10", due: "2026-12-10", amount: 96000, cur: "RSD", conf: 98 },
  { id: "i05", client: "c3", customer: "k3", number: "HO-2026-311", issued: "2026-08-16", due: "2026-09-15", amount: 154800, cur: "RSD", conf: 72, note: true },
  { id: "i06", client: "c3", customer: "k8", number: "HO-2026-298", issued: "2026-10-21", due: "2026-11-20", amount: 3250, cur: "EUR", conf: 95 },
  { id: "i07", client: "c4", customer: "k5", number: "SI-26-077", issued: "2026-09-16", due: "2026-10-16", amount: 1260000, cur: "RSD", conf: 90, disputed: true },
  { id: "i08", client: "c5", customer: "k4", number: "GP-2026-1044", issued: "2026-07-31", due: "2026-08-31", amount: 2400000, cur: "RSD", conf: 91 },
  { id: "i09", client: "c5", customer: "k4", number: "GP-2026-1102", issued: "2026-10-01", due: "2026-10-31", amount: 860000, cur: "RSD", conf: 91 },
  { id: "i10", client: "c6", customer: "k7", number: "FL-2026-0533", issued: "2026-10-03", due: "2026-11-02", amount: 4920, cur: "EUR", conf: 92 },
  { id: "i11", client: "c6", customer: "k7", number: "FL-2026-0561", issued: "2026-10-30", due: "2026-11-29", amount: 2180, cur: "EUR", conf: 97 },
  { id: "i12", client: "c1", customer: "k1", number: "AR-2026-0371", issued: "2026-09-20", due: "2026-10-20", amount: 318000, cur: "RSD", conf: 89, note: true },
];

export type Stage = "friendly" | "first" | "final";
export const STAGES: Stage[] = ["friendly", "first", "final"];
/** Days overdue from which each stage is proposed (the defaults; the viewer can change them on the screen). */
export type StageDays = Record<Stage, number>;
export const DEFAULT_STAGE_DAYS: StageDays = { friendly: 3, first: 15, final: 30 };

/**
 * Country of each client (the creditor): its country pack (src/lib/country-rules) gives the statutory default interest.
 * All six invented clients are Serbian; the screen's country switch re-casts them to try another pack.
 */
export const CLIENT_COUNTRY: Record<ClientId, string> = { c1: "RS", c2: "RS", c3: "RS", c4: "RS", c5: "RS", c6: "RS" };

/** Share of a reminded amount expected to arrive within 14 days, per stage (demo assumption, shown on the screen). */
export const COLLECT_14D: Record<Stage, number> = { friendly: 0.6, first: 0.45, final: 0.35 };

/** Why a reminder is skipped by a person (text in i18n under skip.<reason>). */
export const SKIP_REASONS = ["plan", "dispute", "promised", "paid", "other"] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];
