// Time saved calculator (#106): the default inputs and the minutes per task. Every number is a made-up demo assumption.
// Where a screen already shows a manual-vs-automated figure, the default reuses it (imported read-only, or copied with the screen named).
import { MANUAL_MIN, CHECKED_MIN } from "@/screens/document-intake/data";
import { DIFFS, VAT_CLIENTS } from "@/screens/vat-readiness/data";

export const MODULE_SLUG = "time-saved";

export type InputId = "clients" | "staff" | "invoices" | "lines" | "employees" | "rate";
export interface InputDef { def: number; min: number; max: number; int: boolean }
/** The firm's size and volumes. Volumes are per month for the whole firm; the hourly cost is in RSD. */
export const INPUTS: Record<InputId, InputDef> = {
  clients: { def: 6, min: 1, max: 500, int: true },
  staff: { def: 3, min: 1, max: 200, int: true },
  invoices: { def: 400, min: 0, max: 100000, int: true },
  lines: { def: 1200, min: 0, max: 1000000, int: true },
  employees: { def: 50, min: 0, max: 50000, int: true },
  rate: { def: 2500, min: 0, max: 100000, int: true },
};
export const INPUT_IDS = Object.keys(INPUTS) as InputId[];

/** What a task is counted in. "client", "invoice", "line" and "employee" use the matching input as the monthly volume. */
export type Unit = "invoice" | "line" | "client" | "employee";
export const UNIT_INPUT: Record<Unit, InputId> = { invoice: "invoices", line: "lines", client: "clients", employee: "employees" };

export interface Task { id: string; slug: string; unit: Unit; manual: number; auto: number }

// VAT preparation per client: the VAT readiness screen's own figures (2.5 min per line by hand; 0.1 min per line, 3 min per
// difference and 6 min fixed with the software), averaged over the six demo clients.
const vatLines = VAT_CLIENTS.map((c) => c.matched + DIFFS.filter((d) => d.client === c.id).length);
const vatDiffs = VAT_CLIENTS.map((c) => DIFFS.filter((d) => d.client === c.id).length);
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const vatManual = Math.round(avg(vatLines.map((n) => n * 2.5)));
const vatAuto = Math.round(avg(vatLines.map((n, i) => n * 0.1 + vatDiffs[i] * 3 + 6)));

/**
 * Minutes per unit today and with the system. Sources:
 *  - invoice entry: 6 min by hand and about 2 min checked (supplier invoices screen), plus sorting the document: MANUAL_MIN by hand,
 *    MANUAL_MIN - CHECKED_MIN when a person only checks what the software read (document intake);
 *  - bank reconciliation: 4 min per statement line by hand, about 2 min with matches proposed (bank reconciliation screen);
 *  - VAT preparation: see above (VAT readiness screen);
 *  - reminders, payroll, month-end close, client questions: invented assumptions, no screen shows a figure for them.
 */
export const TASKS: Task[] = [
  { id: "invoices", slug: "supplier-invoices", unit: "invoice", manual: 6 + MANUAL_MIN, auto: 2 + (MANUAL_MIN - CHECKED_MIN) },
  { id: "bank", slug: "bank-reconciliation", unit: "line", manual: 4, auto: 2 },
  { id: "vat", slug: "vat-readiness", unit: "client", manual: vatManual, auto: vatAuto },
  { id: "reminders", slug: "payment-reminders", unit: "client", manual: 30, auto: 8 },
  { id: "payroll", slug: "payroll", unit: "employee", manual: 20, auto: 6 },
  { id: "close", slug: "month-end-close", unit: "client", manual: 240, auto: 150 },
  { id: "questions", slug: "client-view", unit: "client", manual: 120, auto: 80 },
];

/** Minutes per unit are typed with one decimal at most, up to a working day. */
export const MIN_RANGE = { min: 0, max: 1440 };

/**
 * The home page's "What this means for your agency" card (src/screens/home/AgencyImpact.tsx) starts from 140 client hours per
 * accountant and 30% of the routine work automated. Copied here, not imported, so that screen stays untouched; keep both in step.
 */
export const HOME_HOURS_PER_PERSON = 140;
export const HOME_AUTO_PCT = 30;
