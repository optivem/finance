// Payment reminders: the rules, kept pure so other screens (the client view, #83) and a country pack (#82) can reuse or replace them.
import type { ReminderData } from "@/lib/contracts";
import {
  COLLECT_14D, DEMO_RATE, EUR_RSD, RUN_DATE, STAGES,
  type Customer, type CustomerId, type OpenInvoice, type SkipReason, type Stage, type StageDays,
} from "./data";

/** The screen's reference data from GET /api/payment-reminders; bound before rendering, read by the helpers below. */
export let D: ReminderData;
export const bindData = (d: ReminderData) => { D = d; };
export const customerOf = (id: CustomerId): Customer => D.CUSTOMERS.find((c) => c.id === id)!;

const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
/** Days from the due date to `on` (negative = not yet due). */
export const daysOverdue = (inv: Pick<OpenInvoice, "due">, on = RUN_DATE) => Math.round((utc(on) - utc(inv.due)) / DAY);

export type Bucket = "notDue" | "d1" | "d16" | "d31" | "d61";
export const BUCKETS: Bucket[] = ["notDue", "d1", "d16", "d31", "d61"];
/** Ageing bucket: not yet due, 1–15, 16–30, 31–60, over 60 days. */
export const bucketOf = (days: number): Bucket => (days <= 0 ? "notDue" : days <= 15 ? "d1" : days <= 30 ? "d16" : days <= 60 ? "d31" : "d61");

/** The stage a reminder would have at `days` overdue; null = too early for any reminder. */
export function stageFor(days: number, s: StageDays): Stage | null {
  let out: Stage | null = null;
  for (const st of STAGES) if (days >= s[st]) out = st;
  return out;
}

/** Stage thresholds must rise and start at day 1 or later. */
export const stagesValid = (s: StageDays) => s.friendly >= 1 && s.friendly < s.first && s.first < s.final;

// ---- Default interest: one small rule, swapped by a country pack later (#82) ----
export interface InterestRule { ratePct: number; /** Interest owed for `days` overdue on `amount` (same currency). */ calc: (amount: number, days: number) => number }
/** Serbia, demo: reference rate + 8 pp per year, simple interest per day (365-day year), rounded to the cent. */
export const demoInterest: InterestRule = {
  ratePct: DEMO_RATE.reference + DEMO_RATE.margin,
  calc: (amount, days) => (days <= 0 ? 0 : Math.round(amount * ((DEMO_RATE.reference + DEMO_RATE.margin) / 100) * (days / 365) * 100) / 100),
};

export const toRsd = (amount: number, cur: OpenInvoice["cur"]) => (cur === "EUR" ? amount * EUR_RSD : amount);

// ---- Decisions: a person sends, skips or pauses; every change is logged ----
export type Action = "sent" | "skipped" | "paused";
export interface Dec { action: Action; stage?: Stage; reason?: SkipReason }
export type Decs = Record<string, Dec>;
export type LogAction = Action | "resumed" | "undone" | "stages";
export interface LogRow { at: Date; id: string; action: LogAction; stage?: Stage; reason?: SkipReason; before?: string; after?: string }
/** Saved view settings next to the decisions. */
export interface Extra { stages: StageDays }

/** Decisions for a whole customer are kept under this key. */
export const pauseKey = (c: CustomerId) => `pause:${c}`;

/** Where one invoice stands in this run. */
export type Status = "notDue" | "grace" | "plan" | "dispute" | "pending" | "sent" | "skipped" | "paused";

export interface Row {
  inv: OpenInvoice;
  customer: Customer;
  days: number;
  bucket: Bucket;
  /** The stage proposed today (or the stage sent). */
  stage: Stage | null;
  interest: number;
  status: Status;
  dec?: Dec;
}

/** Every open invoice with its days overdue, proposed stage, interest and status. Sorted by days overdue, oldest first. */
export function rows(decs: Decs, s: StageDays, interest: InterestRule = demoInterest): Row[] {
  return D.INVOICES.map((inv): Row => {
    const customer = customerOf(inv.customer), days = daysOverdue(inv), dec = decs[inv.id];
    const stage = dec?.stage ?? stageFor(days, s);
    let status: Status;
    if (days <= 0) status = "notDue";
    else if (inv.disputed) status = "dispute";
    else if (customer.plan) status = "plan";
    else if (dec) status = dec.action;
    else if (!stage) status = "grace";
    else if (decs[pauseKey(customer.id)]) status = "paused";
    else status = "pending";
    return { inv, customer, days, bucket: bucketOf(days), stage, interest: interest.calc(inv.amount, days), status, dec };
  }).sort((a, b) => b.days - a.days);
}

/** A row the person decides on in this run (proposed, or already decided). */
export const inRun = (r: Row) => r.status === "pending" || r.status === "sent" || r.status === "skipped" || r.status === "paused";

/** The KPIs of the run, all money in RSD. */
export function kpis(list: Row[]) {
  const overdue = list.filter((r) => r.days > 0);
  const sent = list.filter((r) => r.status === "sent");
  return {
    overdueRsd: overdue.reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur), 0),
    overdueN: overdue.length,
    sent: sent.length,
    customersReminded: new Set(sent.map((r) => r.customer.id)).size,
    expectedRsd: sent.reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur) * COLLECT_14D[r.stage!], 0),
    held: list.filter((r) => r.status === "skipped" || r.status === "paused").length,
    pending: list.filter((r) => r.status === "pending").length,
    auto: list.filter((r) => r.status === "plan" || r.status === "dispute").length,
  };
}

/** Totals per ageing bucket, in RSD. */
export const ageing = (list: Row[]) =>
  BUCKETS.map((b) => {
    const xs = list.filter((r) => r.bucket === b);
    return { bucket: b, n: xs.length, rsd: xs.reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur), 0) };
  });
