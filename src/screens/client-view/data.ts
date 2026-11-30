// Client view (#83): typed data. All data is invented: the accounting firm in the header is made up (not ours, not a real company),
// and the client is one of the six invented clients (src/lib/clients.ts). Text lives in i18n/{en,de,fr,sr}.json under data.*.
// The overdue customers come from the payment reminders (src/screens/payment-reminders/data.ts), read over /api/payment-reminders.
import type { ClientId } from "@/lib/clients";

/** The client whose view this is. */
export const CLIENT: ClientId = "c1";
/** The made-up accounting firm the client sees in the header, with its own accent colour (light and dark). */
export const FIRM = { name: "Lastavica Konto", initials: "LK", accent: "#0f766e", accentDark: "#5eead4" };
/** Invented owner of the client company, the person who uses this view. */
export const CONTACT = "Milan Jovanović";
/** The day the figures are shown for. */
export const AS_OF = "2026-11-30";
/** The VAT period whose return and payment are due next. */
export const VAT_PERIOD = "2026-11";

/** A document the accountant still needs (text under data.req.<id>). Uploads are counted against `needed`. */
export interface DocRequest { id: string; needed: number }
export const REQUESTS: DocRequest[] = [
  { id: "r1", needed: 3 },
  { id: "r2", needed: 1 },
];

/** A question from the accountant (text under data.q.<id>); `answered` = the seeded answer under data.a.<id> and its time. */
export interface Question { id: string; at: string; answered?: string }
export const QUESTIONS: Question[] = [
  { id: "q1", at: "2026-11-27T09:12:00Z" },
  { id: "q2", at: "2026-11-28T14:40:00Z" },
  { id: "q0", at: "2026-11-20T10:05:00Z", answered: "2026-11-20T16:30:00Z" },
];

/** A supplier bill that waits for the client's OK before the firm schedules the payment. Amounts in RSD. */
export interface Bill { id: string; supplier: string; number: string; amount: number; due: string }
export const BILLS: Bill[] = [
  { id: "b1", supplier: "Semenarna Polje d.o.o.", number: "SP-26-2231", amount: 642000, due: "2026-12-07" },
  { id: "b2", supplier: "Agro Mehanika Bečej d.o.o.", number: "AMB-1189", amount: 186600, due: "2026-12-04" },
];

/** The client's figures on AS_OF, in RSD. Open customer invoices are summed from the payment reminders' records. */
export const NUMBERS = { cash: 3418250, bills: 1284900, vat: 412600 };
