// Payment reminders: the rules, kept pure so other screens (the client view, #83) and a country pack (#82) can reuse or replace them.
import type { ReminderData } from "@/lib/contracts";
import type { ClientId } from "@/lib/clients";
import { interestPct, lateInterest, rulesFor, type CountryCode, type CountryRules, type RulesOverride } from "@/lib/country-rules";
import {
  COLLECT_14D, EUR_RSD, RUN_DATE, STAGES,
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

// ---- Default interest: read from the country pack of the client that issued the invoice (the creditor) ----
export interface InterestRule {
  /** The pack it comes from. */
  rules: CountryRules;
  ratePct: number;
  /** Interest owed for `days` overdue on `amount` (same currency). */
  calc: (amount: number, days: number) => number;
  /** Flat recovery fee for an overdue invoice in its currency (0 = none in this country). */
  fee: (cur: OpenInvoice["cur"], days: number) => number;
}
/** The default-interest rule of a country pack: reference rate + margin, simple interest per day, plus the pack's flat fee. */
export const interestRule = (rules: CountryRules): InterestRule => ({
  rules,
  ratePct: interestPct(rules),
  calc: (amount, days) => lateInterest(rules, amount, days),
  fee: (cur, days) => (days <= 0 || !rules.interest.flatFeeEur ? 0 : cur === "EUR" ? rules.interest.flatFeeEur : Math.round(rules.interest.flatFeeEur * EUR_RSD * 100) / 100),
});
/**
 * Which rule applies to a client's invoices: the pack of the client's country (or `country` when the screen re-casts all clients),
 * with the client's own override once the client setup (#84) stores one.
 */
export const interestFor = (client: ClientId, country?: CountryCode | null, override?: RulesOverride | null): InterestRule =>
  interestRule(rulesFor(country ?? D.CLIENT_COUNTRY[client], override));

export const toRsd = (amount: number, cur: OpenInvoice["cur"]) => (cur === "EUR" ? amount * EUR_RSD : amount);

// ---- Decisions: a person sends, skips or pauses; every change is logged ----
export type Action = "sent" | "skipped" | "paused";
export interface Dec { action: Action; stage?: Stage; reason?: SkipReason }
export type Decs = Record<string, Dec>;
export type LogAction = Action | "resumed" | "undone" | "stages" | "country";
export interface LogRow { at: Date; id: string; action: LogAction; stage?: Stage; reason?: SkipReason; before?: string; after?: string }
/** Saved view settings next to the decisions. */
export interface Extra { stages: StageDays; /** The country whose pack the clients are calculated with (null = each client's own). */ country?: CountryCode | null }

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
  /** Flat recovery fee in the invoice currency (0 = none). */
  fee: number;
  /** The default-interest rule used (from the client's country pack). */
  rule: InterestRule;
  status: Status;
  dec?: Dec;
}

/** Every open invoice with its days overdue, proposed stage, interest and status. Sorted by days overdue, oldest first. */
export function rows(decs: Decs, s: StageDays, ruleOf: (client: ClientId) => InterestRule = (c) => interestFor(c)): Row[] {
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
    const rule = ruleOf(inv.client);
    return { inv, customer, days, bucket: bucketOf(days), stage, interest: rule.calc(inv.amount, days), fee: rule.fee(inv.cur, days), rule, status, dec };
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
