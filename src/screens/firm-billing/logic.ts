// Firm time and billing (#92): the rules, kept pure. Hours per client are the client strip's (src/lib/clients.ts), the fixed
// fee is the client's service package (src/lib/packages.ts, feeOf), extra hours are billed only once a partner approved them.
import type { BillingData } from "@/lib/contracts";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { packageOf, packageFee, type Subscription } from "@/lib/packages";
import { countryRules, ratePct } from "@/lib/country-rules";

/** The screen's reference data from GET /api/firm-billing; bound before rendering, read by the helpers below. */
export let D: BillingData;
export const bindData = (d: BillingData) => { D = d; };
type Admin = Record<string, unknown> | null | undefined;

// ---- Dates ----
const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const addDays = (d: string, n: number) => new Date(utc(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY);

// ---- Hours: the client strip's hours, split between the people ----
export interface PersonHours { name: string; hours: number }
/** Hours per person on a client; the lead gets what the helpers did not, so the total is the strip's `work.actual`. */
export function hoursOf(c: ClientId): PersonHours[] {
  const w = clientById(c).work, helpers = D.HELPERS[c];
  const rest = w.actual - Object.values(helpers).reduce((s, h) => s + h, 0);
  return [{ name: w.who, hours: rest }, ...Object.entries(helpers).map(([name, hours]) => ({ name, hours }))];
}
export const costRate = (name: string) => D.STAFF.find((s) => s.name === name)?.cost ?? 0;
export const costOf = (c: ClientId) => hoursOf(c).reduce((s, p) => s + p.hours * costRate(p.name), 0);
/** Hours of one person over all clients. */
export const personHours = (name: string) => CLIENTS.reduce((s, c) => s + (hoursOf(c.id).find((p) => p.name === name)?.hours ?? 0), 0);
export const totalHours = () => CLIENTS.reduce((s, c) => s + c.work.actual, 0);
export const totalCapacity = () => D.STAFF.reduce((s, p) => s + p.capacity, 0);
export const utilisation = () => Math.round((totalHours() / totalCapacity()) * 1000) / 10;

// ---- Extra hours: out-of-scope work, plus monthly work over the agreed budget ----
export interface ExtraLine { id: string; client: ClientId; task: string; hours: number; who: string; rate: number; amount: number }
export function extrasOf(c: ClientId): ExtraLine[] {
  const w = clientById(c).work, rate = D.RATE[c];
  const own = D.EXTRAS.filter((x) => x.client === c);
  const inScope = w.actual - own.reduce((s, x) => s + x.hours, 0);
  const over = Math.max(0, inScope - w.budget);
  const list = own.map((x) => ({ ...x }));
  if (over > 0) list.push({ id: `ob-${c}`, client: c, task: "overBudget", hours: over, who: w.who });
  return list.map((x) => ({ ...x, rate, amount: x.hours * rate }));
}
export const allExtras = () => CLIENTS.flatMap((c) => extrasOf(c.id));

// ---- The screen's state ----
export type ExtraStatus = "pending" | "approved" | "rejected";
export interface Line { kind: "fee" | "extra" | "adj"; ref: string; hours?: number; rate?: number; amount: number; base?: Subscription["base"]; addons?: Subscription["addons"]; reason?: string }
export type Dec =
  | { kind: "extra"; status: "approved" | "rejected"; by: string }
  | { kind: "inv"; status: "approved"; by: string; number: string; lines: Line[]; net: number; vat: number; due: string }
  | { kind: "inv"; status: "held"; by: string; reason: string }
  | { kind: "adj"; amount: number; reason: string; by: string }
  | { kind: "rem"; by: string };
export type LogAction = "extraApproved" | "extraRejected" | "extraUndone" | "invApproved" | "invHeld" | "invAdjusted" | "invUndone" | "adjUndone" | "reminder" | "reminderUndone";
export interface LogRow { at: Date; id: string; client: ClientId; action: LogAction; by: string; before?: string; after?: string; amount?: number; reason?: string; bulk?: boolean }
type Decs = Record<string, Dec>;

export const xKey = (id: string) => `x:${id}`;
export const invKey = (c: ClientId) => `inv:${c}`;
export const adjKey = (c: ClientId) => `adj:${c}`;
export const remKey = (id: string) => `rem:${id}`;

export function extraStatus(decs: Decs, id: string): ExtraStatus {
  const d = decs[xKey(id)];
  return d?.kind === "extra" ? d.status : "pending";
}

// ---- Invoices of the run ----
export const VAT_PCT = () => ratePct(countryRules("RS"), "standard");
export const vatOf = (net: number) => Math.round((net * VAT_PCT()) / 100);
export type InvStatus = "ready" | "approved" | "held";
export interface Invoice {
  client: ClientId; status: InvStatus; lines: Line[]; net: number; vat: number; gross: number;
  number?: string; due: string; by?: string; reason?: string; pendingHours: number; proposedNet: number;
}

/** The proposal: the package's fixed fee, the approved extra hours, and an adjustment if one was saved. */
function proposalLines(c: ClientId, decs: Decs, admin: Admin): { lines: Line[]; proposed: number } {
  const p = packageOf(c, admin);
  const lines: Line[] = [{ kind: "fee", ref: "fee", amount: packageFee(p), base: p.base, addons: p.addons }];
  for (const x of extrasOf(c)) if (extraStatus(decs, x.id) === "approved") lines.push({ kind: "extra", ref: x.id, hours: x.hours, rate: x.rate, amount: x.amount });
  const proposed = lines.reduce((s, l) => s + l.amount, 0);
  const adj = decs[adjKey(c)];
  if (adj?.kind === "adj" && adj.amount !== proposed) lines.push({ kind: "adj", ref: "adj", amount: adj.amount - proposed, reason: adj.reason });
  return { lines, proposed };
}

export function invoiceOf(c: ClientId, decs: Decs, admin: Admin): Invoice {
  const d = decs[invKey(c)];
  const pendingHours = extrasOf(c).filter((x) => extraStatus(decs, x.id) === "pending").reduce((s, x) => s + x.hours, 0);
  if (d?.kind === "inv" && d.status === "approved") {
    return { client: c, status: "approved", lines: d.lines, net: d.net, vat: d.vat, gross: d.net + d.vat, number: d.number, due: d.due, by: d.by, pendingHours, proposedNet: d.net };
  }
  const { lines, proposed } = proposalLines(c, decs, admin);
  const net = lines.reduce((s, l) => s + l.amount, 0), vat = vatOf(net);
  return {
    client: c, status: d?.kind === "inv" && d.status === "held" ? "held" : "ready", lines, net, vat, gross: net + vat,
    due: addDays(D.TODAY, D.TERMS_DAYS), pendingHours, proposedNet: proposed,
    ...(d?.kind === "inv" && d.status === "held" ? { by: d.by, reason: d.reason } : {}),
  };
}
export const invoices = (decs: Decs, admin: Admin) => CLIENTS.map((c) => invoiceOf(c.id, decs, admin));

/** The next free invoice number of the run. */
export function nextNumber(decs: Decs): string {
  const used = Object.values(decs).flatMap((d) => (d.kind === "inv" && d.status === "approved" ? [+d.number.slice(D.INVOICE_PREFIX.length)] : []));
  return `${D.INVOICE_PREFIX}${String((used.length ? Math.max(...used) : 0) + 1).padStart(3, "0")}`;
}

// ---- Profitability per client ----
export interface Profit { client: ClientId; fee: number; extraBilled: number; revenue: number; cost: number; margin: number; pct: number; over: boolean; trend: number[] }
export function profitOf(c: ClientId, decs: Decs, admin: Admin): Profit {
  const inv = invoiceOf(c, decs, admin);
  const fee = inv.lines.filter((l) => l.kind === "fee").reduce((s, l) => s + l.amount, 0);
  const extraBilled = inv.lines.filter((l) => l.kind !== "fee").reduce((s, l) => s + l.amount, 0);
  const revenue = inv.net;
  const cost = costOf(c), margin = revenue - cost;
  const pct = revenue ? Math.round((margin / revenue) * 100) : 0;
  const w = clientById(c).work;
  return { client: c, fee, extraBilled, revenue, cost, margin, pct, over: w.actual > w.budget, trend: [...D.TREND[c], pct] };
}

// ---- The firm's receivables from its own clients ----
export interface RecRow { id: string; client: ClientId; number: string; issued: string; due: string; amount: number; days: number; reminded: boolean; fresh: boolean }
export function receivables(decs: Decs, admin: Admin): RecRow[] {
  const old = D.RECEIVABLES.map((r) => ({ ...r, days: daysBetween(r.due, D.TODAY), reminded: decs[remKey(r.id)]?.kind === "rem", fresh: false }));
  // Invoices approved in this run are open too, not yet due.
  const fresh = invoices(decs, admin).filter((i) => i.status === "approved").map((i) => ({
    id: `run-${i.client}`, client: i.client, number: i.number!, issued: D.TODAY, due: i.due, amount: i.gross, days: daysBetween(i.due, D.TODAY), reminded: false, fresh: true,
  }));
  return [...old, ...fresh].sort((a, b) => b.days - a.days);
}

// ---- KPIs ----
export function kpis(decs: Decs, admin: Admin) {
  const inv = invoices(decs, admin);
  const approved = inv.filter((i) => i.status === "approved");
  const revenueMonth = approved.reduce((s, i) => s + i.net, 0);
  const billedIds = new Set(approved.flatMap((i) => i.lines.filter((l) => l.kind === "extra").map((l) => l.ref)));
  const unbilled = allExtras().filter((x) => extraStatus(decs, x.id) !== "rejected" && !billedIds.has(x.id)).reduce((s, x) => s + x.hours, 0);
  const rec = receivables(decs, admin);
  return {
    hours: totalHours(), capacity: totalCapacity(), utilisation: utilisation(),
    ready: inv.filter((i) => i.status === "ready").length, approved: approved.length, held: inv.filter((i) => i.status === "held").length,
    revenueMonth, revenueYtd: D.REVENUE_PRIOR.reduce((s, n) => s + n, 0) + revenueMonth,
    unbilled, pendingExtras: allExtras().filter((x) => extraStatus(decs, x.id) === "pending").length,
    overdue: rec.filter((r) => r.days > 0).reduce((s, r) => s + r.amount, 0), overdueN: rec.filter((r) => r.days > 0).length,
    open: rec.reduce((s, r) => s + r.amount, 0),
  };
}

// ---- Checks: the message names the value seen and what was expected (#108) ----
export type AmountProblem = { code: "empty" } | { code: "nan" } | { code: "range"; max: number };
/** Accepts "117000", "117.000", "117 000" or "117,000.50" style input; returns the amount in RSD or a problem. */
export function parseAmount(raw: string, proposed: number): { value: number } | AmountProblem {
  const v = raw.trim().replace(/[\s ']/g, "");
  if (!v) return { code: "empty" };
  if (!/^\d{1,3}([.,]\d{3})*([.,]\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(v)) return { code: "nan" };
  const m = /[.,]\d{1,2}$/.exec(v);
  const whole = (m ? v.slice(0, -m[0].length) : v).replace(/[.,]/g, "");
  const value = Math.round(+whole + (m ? +m[0].slice(1).padEnd(2, "0") / 100 : 0));
  const max = proposed * D.MAX_FACTOR;
  if (value < 1 || value > max) return { code: "range", max };
  return { value };
}
export type ReasonProblem = { code: "short"; len: number; min: number };
export const reasonProblem = (raw: string): ReasonProblem | null => (raw.trim().length < D.MIN_REASON ? { code: "short", len: raw.trim().length, min: D.MIN_REASON } : null);
