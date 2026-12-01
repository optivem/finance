// Firm time and billing (#92): the accounting firm's own business. Typed data, all invented; text lives in i18n/{en,de,fr,sr}.json.
// The hours per client are NOT here: they come from src/lib/clients.ts (work.actual / work.budget), the same numbers as the
// client strip. This file only says how those hours split between the firm's people, what an hour costs the firm and what
// extra work is billed at. The fixed monthly fee comes from the client's service package (src/lib/packages.ts, #112).
import type { ClientId } from "@/lib/clients";

/** The demo day (the billing run for November 2026). */
export const TODAY = "2026-11-30";
export const MONTH = "2026-11";
/** Invoice numbers of this run: prefix + a running number given when an invoice is approved. */
export const INVOICE_PREFIX = "LK-2026-11-";
/** Payment terms of the firm's invoices, in days. */
export const TERMS_DAYS = 15;

export type StaffRole = "partner" | "reviewer" | "accountant" | "junior";
/** The firm's people (made up). `cost` = what an hour costs the firm in RSD (salary and overhead);
 *  `capacity` = hours planned for these six clients this month (the base of the utilisation). */
export interface Staff { name: string; role: StaffRole; cost: number; capacity: number }
export const STAFF: Staff[] = [
  { name: "Vesna Kostić", role: "partner", cost: 5200, capacity: 14 },
  { name: "Marko Ilić", role: "reviewer", cost: 3000, capacity: 70 },
  { name: "Ana Petrović", role: "accountant", cost: 2600, capacity: 62 },
  { name: "Jelena Savić", role: "accountant", cost: 2600, capacity: 50 },
  { name: "Nikola Jovanović", role: "junior", cost: 1900, capacity: 34 },
];

/**
 * Hours of the helpers on each client this month. The client's lead (clients.ts `work.who`) gets the rest of
 * `work.actual`, so the hours per person always add up to the hours in the client strip.
 */
export const HELPERS: Record<ClientId, Record<string, number>> = {
  c1: { "Nikola Jovanović": 6, "Vesna Kostić": 2 },
  c2: { "Nikola Jovanović": 5, "Vesna Kostić": 2 },
  c3: { "Nikola Jovanović": 4, "Vesna Kostić": 2 },
  c4: { "Nikola Jovanović": 3, "Vesna Kostić": 1 },
  c5: { "Nikola Jovanović": 6, "Vesna Kostić": 3 },
  c6: { "Vesna Kostić": 1 },
};

/** Fee agreement: the hourly rate in RSD (without VAT) for extra work, on top of the package's fixed monthly fee. */
export const RATE: Record<ClientId, number> = { c1: 4800, c2: 5200, c3: 4500, c4: 4200, c5: 5400, c6: 4800 };
/** Country of each client: invoices to Serbian clients go out via SEF (simulated). */
export const COUNTRY: Record<ClientId, string> = { c1: "RS", c2: "RS", c3: "RS", c4: "RS", c5: "RS", c6: "RS" };

/**
 * Extra work outside the agreed scope, already part of the client's hours this month (text under data.task.<task>).
 * Hours over the agreed budget on the monthly work itself are added as one more extra line by logic.ts.
 */
export interface Extra { id: string; client: ClientId; task: string; hours: number; who: string }
export const EXTRAS: Extra[] = [
  { id: "x-c1-loan", client: "c1", task: "loanPack", hours: 5, who: "Ana Petrović" },
  { id: "x-c5-stock", client: "c5", task: "stockCount", hours: 4, who: "Marko Ilić" },
  { id: "x-c6-grant", client: "c6", task: "grantReport", hours: 3, who: "Jelena Savić" },
];

/** Margin in % of the five months before this one (June to October), for the 6-month trend. */
export const TREND: Record<ClientId, number[]> = {
  c1: [30, 34, 29, 36, 31],
  c2: [-4, -6, -9, -7, -10],
  c3: [38, 22, 35, 41, 33],
  c4: [-15, -20, -18, -24, -22],
  c5: [40, 45, 38, 42, 44],
  c6: [35, 39, 41, 37, 44],
};

/** The firm's revenue (RSD, without VAT) in January to October 2026, for the year to date. */
export const REVENUE_PRIOR = [598000, 604500, 611000, 589000, 620000, 633500, 640000, 615000, 628500, 652000];

/** The firm's open invoices to its own clients (gross, with VAT, RSD). Paid ones are not listed. */
export interface Receivable { id: string; client: ClientId; number: string; issued: string; due: string; amount: number }
export const RECEIVABLES: Receivable[] = [
  { id: "r-c4-09", client: "c4", number: "LK-2026-09-004", issued: "2026-09-30", due: "2026-10-15", amount: 54000 },
  { id: "r-c2-10", client: "c2", number: "LK-2026-10-002", issued: "2026-10-31", due: "2026-11-15", amount: 108000 },
  { id: "r-c4-10", client: "c4", number: "LK-2026-10-004", issued: "2026-10-31", due: "2026-11-15", amount: 54000 },
  { id: "r-c5-x", client: "c5", number: "LK-2026-10-007", issued: "2026-11-20", due: "2026-12-05", amount: 25920 },
];

/** Shortest reason for holding or adjusting an invoice, and the largest adjusted amount as a multiple of the proposal. */
export const MIN_REASON = 10;
export const MAX_FACTOR = 2;
