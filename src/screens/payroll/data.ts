// Payroll: typed data. All people and amounts are invented. Text lives in i18n/{en,de,fr,sr}.json.
// Rates (tax, contributions, non-taxable amount, minimum wage) are not here: they come from the country pack (src/lib/country-rules).

/** The month being paid and the month before it (for the "net pay changed" check). */
export const PERIOD = "2026-11";
export const LAST_PERIOD = "2026-10";
/**
 * Hours fund of the month: November 2026 has 21 working days, the 11 November public holiday included (paid as worked).
 * A full-time employee's worked plus sick hours should add up to this.
 */
export const FUND_HOURS = 168;
/** The person who acts on the screen. */
export const USER = "Ana Petrović";

/** The two clients whose payroll the firm runs in this demo, and the day each pays salaries (tax and contributions are due the same day). */
export const PAYROLL_CLIENTS = ["c1", "c3"] as const;
export type PayrollClient = (typeof PAYROLL_CLIENTS)[number];
export const PAYDAY: Record<PayrollClient, string> = { c1: "2026-12-10", c3: "2026-12-15" };

export interface Employee {
  id: string;
  client: PayrollClient;
  /** Made-up person. */
  name: string;
  /** Job title key (i18n data.jobs.<key>). */
  job: string;
  /** Agreed monthly gross for the full hours fund, RSD. */
  base: number;
  /** Hours worked this month (public holiday included); null = the client has not sent the timesheet. */
  hours: number | null;
  /** Sick-leave hours paid by the employer (first 30 days). */
  sick: number;
  /** Overtime hours. */
  overtime: number;
  /** Gross paid last month, RSD: the "net pay changed by more than 15 %" check compares with the net of this. */
  lastGross: number;
  /** Last four digits of the employee's bank account (the rest is not shown). */
  acct: string;
}

export const EMPLOYEES: Employee[] = [
  // Agro Ravnica: farm work, harvest overtime.
  { id: "e1", client: "c1", name: "Milan Stojanović", job: "operator", base: 120000, hours: 168, sick: 0, overtime: 12, lastGross: 124286, acct: "4821" },
  { id: "e2", client: "c1", name: "Snežana Marković", job: "admin", base: 110000, hours: 168, sick: 0, overtime: 0, lastGross: 110000, acct: "1907" },
  { id: "e3", client: "c1", name: "Dragan Popović", job: "agronomist", base: 160000, hours: 128, sick: 40, overtime: 0, lastGross: 160000, acct: "3356" },
  // Timesheet not sent yet.
  { id: "e4", client: "c1", name: "Ivana Kostić", job: "storekeeper", base: 85000, hours: null, sick: 0, overtime: 0, lastGross: 85000, acct: "7712" },
  // 30 overtime hours in the last week of the harvest: net up by about a fifth.
  { id: "e5", client: "c1", name: "Stefan Nikolić", job: "driver", base: 95000, hours: 168, sick: 0, overtime: 30, lastGross: 95000, acct: "6040" },
  // Agreed gross below the minimum wage: probably an old contract amount.
  { id: "e6", client: "c1", name: "Jovana Đorđević", job: "clerk", base: 64000, hours: 168, sick: 0, overtime: 0, lastGross: 64000, acct: "2298" },
  { id: "e7", client: "c1", name: "Bojan Tomić", job: "seasonal", base: 90000, hours: 168, sick: 0, overtime: 8, lastGross: 90000, acct: "5183" },
  // Hotel Obala: off season, one kitchen with a large event.
  { id: "h1", client: "c3", name: "Marija Vuković", job: "receptionist", base: 90000, hours: 168, sick: 0, overtime: 0, lastGross: 90000, acct: "8834" },
  // Wedding season catering: 24 overtime hours, net up by more than 15 %.
  { id: "h2", client: "c3", name: "Nenad Petrović", job: "chef", base: 130000, hours: 168, sick: 0, overtime: 24, lastGross: 130000, acct: "0457" },
  { id: "h3", client: "c3", name: "Tamara Lukić", job: "housekeeper", base: 72000, hours: 168, sick: 0, overtime: 0, lastGross: 72000, acct: "3961" },
  { id: "h4", client: "c3", name: "Luka Pavlović", job: "waiter", base: 85000, hours: 144, sick: 24, overtime: 0, lastGross: 85000, acct: "6625" },
  { id: "h5", client: "c3", name: "Ana Milić", job: "manager", base: 210000, hours: 168, sick: 0, overtime: 0, lastGross: 210000, acct: "1170" },
  // 16 hours not accounted for: unpaid leave or a missing day in the timesheet.
  { id: "h6", client: "c3", name: "Petar Radović", job: "maintenance", base: 95000, hours: 152, sick: 0, overtime: 0, lastGross: 95000, acct: "9402" },
];
