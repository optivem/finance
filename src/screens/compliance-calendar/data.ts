// Compliance calendar: typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json.
// The deadlines themselves are not listed here: logic.ts builds them from each client's VAT registrations and the country pack
// of each registration (src/lib/country-rules: filing period, due day, return name), plus the fixed Serbian obligations below.
import type { ClientId } from "@/lib/clients";

/** The demo day: working days and "due this week" are counted from this Monday. */
export const TODAY = "2026-11-30";
/** The person who acts on the screen (the partner opening the calendar in the morning). */
export const USER = "Ana Petrović";
/** The firm's accountants who can own a deadline. */
export const OWNERS = ["Ana Petrović", "Marko Ilić", "Jelena Savić", "Nikola Jovanović"];

/**
 * VAT registrations per client: every client files in Serbia; three also hold a VAT registration abroad
 * (invented: distance sales or a warehouse there), so the calendar shows the German, French and Austrian returns from their packs.
 */
export const VAT_REG: Record<ClientId, string[]> = { c1: ["RS", "DE"], c2: ["RS", "AT"], c3: ["RS"], c4: ["RS"], c5: ["RS"], c6: ["RS", "FR"] };

/** Day of the month each client pays salaries: the PPP-PD return is due on that day. */
export const SALARY_DAY: Record<ClientId, number> = { c1: 10, c2: 5, c3: 15, c4: 1, c5: 3, c6: 7 };

/** Clients that send a monthly statistics report (RZS), due on this day of the following month (demo rule). */
export const STATS: Partial<Record<ClientId, number>> = { c1: 5, c4: 5 };

/** Months whose monthly deadlines are shown (the period before each, or two before for a pack with a later due month). */
export const DUE_MONTHS = ["2026-11", "2026-12"];
/** Business year whose annual obligations are shown: APR statements by 30 June, corporate income tax 180 days after year end. */
export const BUSINESS_YEAR = 2026;
export const APR_DUE = "06-30";
export const CIT_DAYS = 180;

/** Share of returns filed on time in the month before (October 2026), from the firm's filing history: the KPI's comparison (#117). */
export const ON_TIME_PREV = 88;

export type Status = "notStarted" | "inProgress" | "waiting" | "filed";
export const STATUSES: Status[] = ["notStarted", "inProgress", "waiting", "filed"];

/** Starting state of individual deadlines (by id, see logic.ts). Others: filed when due before TODAY, otherwise not started. */
export interface SeedState { status: Status; filedOn?: string; ref?: string; owner?: string; note?: string }
export const SEED: Record<string, SeedState> = {
  // Filed two days late: the on-time rate is below 100%.
  "vat-c3-RS-2026-10": { status: "filed", filedOn: "2026-11-17", ref: "PPPDV-2026-10-118204", note: "late" },
  // Austrian return for September is overdue: the client has not sent the purchase invoices.
  "vat-c2-AT-2026-09": { status: "waiting", note: "atInvoices" },
  // Salaries are paid tomorrow: payroll return in progress.
  "ppp-c4-2026-11": { status: "inProgress" },
  "ppp-c5-2026-11": { status: "notStarted", owner: "Nikola Jovanović" },
  "stat-c1-2026-11": { status: "inProgress" },
  "vat-c1-DE-2026-11": { status: "inProgress" },
  "vat-c3-RS-2026-11": { status: "waiting", note: "hotelCash" },
  "vat-c6-FR-2026-11": { status: "notStarted", owner: "Nikola Jovanović" },
  "ppp-c2-2026-11": { status: "inProgress" },
  "apr-c5-2026": { status: "inProgress", note: "inventory" },
};
