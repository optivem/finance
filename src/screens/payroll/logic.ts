// Payroll: the rules, kept pure. Every rate comes from the country pack's `payroll` block (src/lib/country-rules);
// this file only knows how a salary run works: gross from hours, tax and contributions, net, cost, checks.
import type { PayrollData } from "@/lib/contracts";
import { CONTRIBUTIONS, type ContributionKind, type PayrollRules } from "@/lib/country-rules";
import type { Employee, PayrollClient } from "./data";

/** The screen's reference data from GET /api/payroll; bound before rendering, read by the helpers below. */
export let D: PayrollData;
export const bindData = (d: PayrollData) => { D = d; };

const round = (n: number, decimals = 2) => { const f = 10 ** decimals; return Math.round(n * f) / f; };

// ---- The screen's state ----
export type FlagCode = "missingHours" | "netChange" | "minWage";
export const FLAG_CODES: FlagCode[] = ["missingHours", "netChange", "minWage"];
export type Field = "base" | "hours" | "sick" | "overtime";
export const FIELDS: Field[] = ["base", "hours", "sick", "overtime"];
export type RunStatus = "draft" | "approved" | "rejected";

/**
 * One record per employee the viewer touched (`emp:<id>`: corrected inputs and confirmed flags) and one per client run
 * (`run:<client>`: approved or rejected, with the reason of a rejection and the approval time).
 */
export interface Dec {
  base?: number; hours?: number; sick?: number; overtime?: number;
  ack?: FlagCode[];
  status?: Exclude<RunStatus, "draft">; reason?: string; on?: Date;
}
export type LogAction = "corrected" | "confirmed" | "approved" | "rejected" | "reopened" | "country";
export interface LogRow { at: Date; client: string; id: string; action: LogAction; field?: string; before?: string; after?: string; text?: string }
export type Extra = object;

export const empKey = (id: string) => `emp:${id}`;
export const runKey = (c: string) => `run:${c}`;

// ---- Inputs and calculation ----
export interface Inputs { base: number; hours: number | null; sick: number; overtime: number }
export const inputsOf = (e: Employee, dec?: Dec): Inputs => ({
  base: dec?.base ?? e.base, hours: dec?.hours ?? e.hours, sick: dec?.sick ?? e.sick, overtime: dec?.overtime ?? e.overtime,
});

export interface Calc {
  hourly: number; regular: number; sickPay: number; overtimePay: number; gross: number;
  taxBase: number; tax: number; contribBase: number;
  ee: Record<ContributionKind, number>; eeTotal: number;
  er: Record<ContributionKind, number>; erTotal: number;
  net: number; cost: number;
}

/** Tax and contributions on one gross amount, as the pack says. */
export function onGross(r: PayrollRules, gross: number) {
  const taxBase = Math.max(0, round(gross - r.nonTaxable));
  const tax = round(taxBase * r.taxPct / 100);
  // Contributions are paid on at least the lowest base and at most the highest.
  const contribBase = Math.min(r.maxBase, Math.max(r.minBase, gross));
  const pct = (p: Record<ContributionKind, number>) => Object.fromEntries(CONTRIBUTIONS.map((k) => [k, round(contribBase * p[k] / 100)])) as Record<ContributionKind, number>;
  const ee = pct(r.employee), er = pct(r.employer);
  const sum = (x: Record<ContributionKind, number>) => round(CONTRIBUTIONS.reduce((s, k) => s + x[k], 0));
  const eeTotal = sum(ee), erTotal = sum(er);
  return { taxBase, tax, contribBase, ee, eeTotal, er, erTotal, net: round(gross - tax - eeTotal), cost: round(gross + erTotal) };
}

/** Gross from the hours: regular hours at the hourly rate, sick leave at the pack's share, overtime with the premium. */
export function calc(r: PayrollRules, i: Inputs, fund: number): Calc {
  const hourly = i.base / fund;
  const regular = round(hourly * (i.hours ?? 0));
  const sickPay = round(hourly * i.sick * r.sickPayPct / 100);
  const overtimePay = round(hourly * i.overtime * (1 + r.overtimePct / 100));
  const gross = round(regular + sickPay + overtimePay);
  return { hourly: round(hourly), regular, sickPay, overtimePay, gross, ...onGross(r, gross) };
}

// ---- Checks: each names the value seen and what was expected (#108) ----
export interface Flag { code: FlagCode; seen: number | null; expected: number; /** May be confirmed as correct (a missing timesheet can only be corrected). */ confirmable: boolean }
export const NET_CHANGE_PCT = 15;

export function flagsOf(r: PayrollRules, e: Employee, i: Inputs, c: Calc, fund: number): Flag[] {
  const out: Flag[] = [];
  if (i.hours === null) out.push({ code: "missingHours", seen: null, expected: fund, confirmable: false });
  else if (i.hours + i.sick < fund) out.push({ code: "missingHours", seen: i.hours + i.sick, expected: fund, confirmable: true });
  if (i.hours !== null) {
    const last = onGross(r, e.lastGross).net;
    const change = last ? round((c.net / last - 1) * 100, 1) : 0;
    if (Math.abs(change) > NET_CHANGE_PCT) out.push({ code: "netChange", seen: change, expected: NET_CHANGE_PCT, confirmable: true });
  }
  // The agreed salary for a full month, after tax and contributions, per hour of the fund.
  const netHour = round(onGross(r, i.base).net / fund);
  if (netHour < r.minNetHourly) out.push({ code: "minWage", seen: netHour, expected: r.minNetHourly, confirmable: true });
  return out;
}

export interface Line { e: Employee; i: Inputs; c: Calc; flags: Flag[]; open: Flag[]; corrected: Field[] }

export function lines(r: PayrollRules, client: PayrollClient, decisions: Record<string, Dec>, fund: number): Line[] {
  return D.EMPLOYEES.filter((e) => e.client === client).map((e) => {
    const dec = decisions[empKey(e.id)];
    const i = inputsOf(e, dec);
    const c = calc(r, i, fund);
    const flags = flagsOf(r, e, i, c, fund);
    const ack = dec?.ack ?? [];
    return { e, i, c, flags, open: flags.filter((f) => !(f.confirmable && ack.includes(f.code))), corrected: FIELDS.filter((f) => dec?.[f] !== undefined && dec[f] !== e[f]) };
  });
}

/** Totals of the lines that can be calculated (a line without a timesheet has no pay yet and is left out). */
export function totals(all: Line[]) {
  const ls = all.filter((l) => l.i.hours !== null);
  const s = (f: (l: Line) => number) => round(ls.reduce((a, l) => a + f(l), 0));
  const by = (f: (l: Line) => Record<ContributionKind, number>) => Object.fromEntries(CONTRIBUTIONS.map((k) => [k, s((l) => f(l)[k])])) as Record<ContributionKind, number>;
  return {
    gross: s((l) => l.c.gross), taxBase: s((l) => l.c.taxBase), tax: s((l) => l.c.tax), contribBase: s((l) => l.c.contribBase),
    ee: by((l) => l.c.ee), er: by((l) => l.c.er), eeTotal: s((l) => l.c.eeTotal), erTotal: s((l) => l.c.erTotal),
    net: s((l) => l.c.net), cost: s((l) => l.c.cost), open: all.reduce((a, l) => a + l.open.length, 0), n: all.length,
  };
}

export const statusOf = (decisions: Record<string, Dec>, c: string): RunStatus => decisions[runKey(c)]?.status ?? "draft";

// ---- Input checks for a correction and a rejection reason (#108: the message names what was seen and what was expected) ----
export type InputProblem = { code: "nan"; field: Field } | { code: "range"; field: Field; min: number; max: number } | { code: "sum"; n: number; max: number };
export function inputProblem(raw: Record<Field, string>, r: PayrollRules, fund: number): InputProblem | null {
  const limits: Record<Field, [number, number]> = { base: [1, r.maxBase], hours: [0, fund], sick: [0, fund], overtime: [0, r.maxOvertime] };
  const v: Partial<Record<Field, number>> = {};
  for (const f of FIELDS) {
    const s = raw[f].trim().replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(s)) return { code: "nan", field: f };
    const n = +s;
    if (n < limits[f][0] || n > limits[f][1]) return { code: "range", field: f, min: limits[f][0], max: limits[f][1] };
    v[f] = n;
  }
  if (v.hours! + v.sick! > fund) return { code: "sum", n: v.hours! + v.sick!, max: fund };
  return null;
}
export const parseNum = (s: string) => +s.trim().replace(/\s/g, "").replace(",", ".");

export const REASON_MIN = 10, REASON_MAX = 280;
export type ReasonProblem = { code: "short"; n: number } | { code: "long"; n: number };
export function reasonProblem(raw: string): ReasonProblem | null {
  const n = raw.trim().length;
  if (n < REASON_MIN) return { code: "short", n };
  if (n > REASON_MAX) return { code: "long", n };
  return null;
}
