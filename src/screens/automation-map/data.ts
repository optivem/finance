// All data is invented for demonstration purposes.
// Scores are 1-5: hours (time spent per month), errors (error rate), clarity (how clear the rules are), data (how available the data is).
// impact = hours + errors; effort = 12 - clarity - data; priority = impact - effort.
// status: "built" links to the live module; "planned" links to its GitHub issue; "idea" has no module yet.

export type ProcessStatus = "built" | "planned" | "idea";

export interface Process {
  id: string;
  hrs: number; hours: number; errors: number; clarity: number; data: number;
  status: ProcessStatus;
  /** Built: the slug of the module screen. */
  slug?: string;
  /** Planned: the GitHub issue URL. */
  issue?: string;
  en: string;
  /** Serbian is stored in Latin and shown in Cyrillic. */
  sr: string;
}

export const PROCESSES: Process[] = [
  { id: "ap", hrs: 120, hours: 5, errors: 4, clarity: 4, data: 5, status: "built", slug: "supplier-invoices",
    en: "AP intake (supplier invoices)", sr: "Prijem ulaznih faktura" },
  { id: "bank", hrs: 80, hours: 4, errors: 4, clarity: 5, data: 5, status: "built", slug: "bank-reconciliation",
    en: "Bank reconciliation", sr: "Usklađivanje bankovnih izvoda" },
  { id: "vat", hrs: 50, hours: 3, errors: 5, clarity: 4, data: 4, status: "built", slug: "vat-readiness",
    en: "VAT readiness", sr: "Spremnost PDV prijave" },
  { id: "payroll", hrs: 40, hours: 3, errors: 4, clarity: 5, data: 3, status: "idea",
    en: "Payroll checks", sr: "Provere zarada" },
  { id: "expense", hrs: 60, hours: 3, errors: 3, clarity: 3, data: 4, status: "built", slug: "expense-checks",
    en: "Expense reports", sr: "Izveštaji o troškovima" },
  { id: "je", hrs: 25, hours: 2, errors: 4, clarity: 4, data: 4, status: "built", slug: "journal-entry-testing",
    en: "Journal entry testing (pre-audit)", sr: "Testiranje knjiženja (pre revizije)" },
  { id: "ic", hrs: 35, hours: 2, errors: 4, clarity: 2, data: 3, status: "idea",
    en: "Intercompany", sr: "Međukompanijska knjiženja" },
  { id: "accr", hrs: 30, hours: 2, errors: 3, clarity: 3, data: 2, status: "planned", issue: "https://github.com/optivem/finance/issues/4",
    en: "Month-end close and accruals", sr: "Zatvaranje meseca i razgraničenja" },
  { id: "fa", hrs: 20, hours: 1, errors: 2, clarity: 4, data: 4, status: "idea",
    en: "Fixed assets", sr: "Osnovna sredstva" },
  { id: "pack", hrs: 45, hours: 4, errors: 3, clarity: 2, data: 2, status: "idea",
    en: "Reporting pack", sr: "Izveštajni paket" },
  { id: "fx", hrs: 15, hours: 1, errors: 3, clarity: 2, data: 3, status: "idea",
    en: "FX revaluation", sr: "Revalorizacija deviznih stavki" },
];

// Quadrant split: impact >= 7 is high, effort <= 5 is low.
export const IMPACT_HIGH = 7;
export const EFFORT_LOW = 5;

export const CSV_HEAD = ["rank", "process", "hours_per_month", "hours_score", "error_score", "clarity_score", "data_score", "impact", "effort", "priority", "quadrant", "status", "link"];
export const SITE = "https://finance.optivem.com/";

export type Quadrant = "win" | "bet" | "fill" | "not";
export interface Ranked extends Process { rank: number }

export const impact = (p: Process) => p.hours + p.errors;
export const effort = (p: Process) => 12 - p.clarity - p.data;
export const prio = (p: Process) => impact(p) - effort(p);
export const quad = (p: Process): Quadrant =>
  impact(p) >= IMPACT_HIGH ? (effort(p) <= EFFORT_LOW ? "win" : "bet") : effort(p) <= EFFORT_LOW ? "fill" : "not";

export const RANKED: Ranked[] = PROCESSES.slice()
  .sort((a, b) => prio(b) - prio(a) || b.hrs - a.hrs)
  .map((p, i) => ({ ...p, rank: i + 1 }));

export const BUILT = RANKED.filter((p) => p.status === "built");
export const TOTAL_HOURS = RANKED.reduce((s, p) => s + p.hrs, 0);
export const COVERED_HOURS = BUILT.reduce((s, p) => s + p.hrs, 0);
export const BIGGEST = RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0];
