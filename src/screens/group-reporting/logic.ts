// Group reporting: translation to EUR, intercompany matching and the simplified group view, kept pure.
// The group chart reuses the income-statement lines of the financial statements (ROWS.is) and adds a short balance block.
import type { GroupDto } from "@/lib/contracts";
import { countryRules } from "@/lib/country-rules";
import { ROWS, type RowDef } from "@/screens/financial-statements/logic";
import { SUBS, type Account, type CoId, type SubId } from "./data";

/** The screen's reference data from GET /api/group-reporting; bound before rendering, read by the helpers below. */
export let D: GroupDto["data"];
export const bindData = (d: GroupDto["data"]) => { D = d; };

/** Group chart: the income statement of the financial statements, as imported (heads, lines, sub-totals, totals). */
export const IS_ROWS: RowDef[] = ROWS.is;
/** Group chart: the balances a package reports (not a full balance sheet). Labels of trade, cash and payables come from the financial statements. */
export const BAL_ROWS: RowDef[] = [
  { id: "trade", type: "line" }, { id: "icRec", type: "line" }, { id: "cash", type: "line" },
  { id: "payables", type: "line" }, { id: "icPay", type: "line" },
];
/** Lines that are income (the rest of the income statement are expenses). */
export const INCOME_LINES = new Set(["salesGoods", "salesServ", "otherInc", "finInc"]);

const r2 = (n: number) => Math.round(n * 100) / 100;

export const company = (id: CoId) => D.COMPANIES.find((c) => c.id === id)!;
/** Currency of a company, from its country pack. */
export const currencyOf = (id: CoId) => countryRules(company(id).country).currency;
export const ratesOf = (id: CoId) => D.FX[currencyOf(id)] ?? { closing: 1, average: 1 };
/** Rate used for an account: average for the income statement, closing for balances. */
export const rateOf = (id: CoId, a: Account) => (a.kind === "pl" ? ratesOf(id).average : ratesOf(id).closing);
/** An account in EUR, rounded to cents. */
export const eur = (id: CoId, a: Account) => r2(a.amount / rateOf(id, a));

export interface PkgLine { acc: Account; eur: number; rate: number; rateType: "average" | "closing" }
/** The reporting package of a company: every account with its rate and EUR amount. */
export const pkgLines = (id: CoId): PkgLine[] =>
  D.ACCOUNTS[id].map((acc) => ({ acc, eur: eur(id, acc), rate: rateOf(id, acc), rateType: acc.kind === "pl" ? "average" : "closing" }));

/** A line of the group chart in EUR for one company (sum of the accounts mapped to it). */
const lineSum = (id: CoId, line: string, filter: (a: Account) => boolean = () => true) =>
  r2(D.ACCOUNTS[id].filter((a) => a.line === line && filter(a)).reduce((s, a) => s + eur(id, a), 0));

/** Evaluates the income statement rows from a value per line (sub-totals and totals add up other rows; `-id` subtracts). */
export function evalIs(valueOf: (line: string) => number): Map<string, number> {
  const vals = new Map<string, number>();
  for (const row of IS_ROWS) {
    if (row.type === "head") continue;
    const v = row.of ? row.of.reduce((s, ref) => s + (ref.startsWith("-") ? -1 : 1) * (vals.get(ref.replace(/^-/, "")) ?? 0), 0) : valueOf(row.id);
    vals.set(row.id, r2(v));
  }
  return vals;
}

/** Income statement of one company in EUR (average rate). */
export const isOf = (id: CoId) => evalIs((line) => lineSum(id, line));

/** Every local account is mapped to a line of the group chart. */
export const unmapped = (id: CoId) => D.ACCOUNTS[id].filter((a) => !IS_ROWS.some((r) => r.id === a.line && r.type === "line") && !BAL_ROWS.some((r) => r.id === a.line));

// ---- Intercompany matching (balances, EUR at the closing rate) ----
export type PairState = "matched" | "diff";
export interface Pair {
  id: string; creditor: CoId; debtor: CoId; what: "goods" | "fee" | "services";
  /** Receivable in the creditor's books and payable in the debtor's books, local currency and EUR. */
  recLocal: number; payLocal: number; rec: number; pay: number; diff: number;
  state: PairState; cause?: "fx" | "timing" | "missing"; conf?: number;
}

export function pairs(): Pair[] {
  return D.PAIRS.map((p) => {
    const recAcc = D.ACCOUNTS[p.creditor].filter((a) => a.line === "icRec" && a.ic === p.debtor);
    const payAcc = D.ACCOUNTS[p.debtor].filter((a) => a.line === "icPay" && a.ic === p.creditor);
    const recLocal = recAcc.reduce((s, a) => s + a.amount, 0), payLocal = payAcc.reduce((s, a) => s + a.amount, 0);
    const rec = r2(recAcc.reduce((s, a) => s + eur(p.creditor, a), 0)), pay = r2(payAcc.reduce((s, a) => s + eur(p.debtor, a), 0));
    const diff = r2(rec - pay), matched = Math.abs(diff) <= D.TOLERANCE_EUR;
    const c = D.CAUSES[p.id];
    return { ...p, recLocal, payLocal, rec, pay, diff, state: matched ? "matched" : "diff", cause: matched ? undefined : c?.cause, conf: matched ? undefined : c?.conf };
  });
}

// ---- Simplified consolidation: intercompany sales and costs of the month are eliminated ----
export interface Flow { pair: string; seller: CoId; buyer: CoId; sales: number; costs: number; diff: number; salesLine: string[]; costLine: string[] }

/** One flow per intercompany pair: the seller's income from the buyer and the buyer's cost from the seller (EUR, average rate). */
export function flows(): Flow[] {
  return D.PAIRS.map((p) => {
    const s = D.ACCOUNTS[p.creditor].filter((a) => a.kind === "pl" && a.ic === p.debtor && INCOME_LINES.has(a.line));
    const c = D.ACCOUNTS[p.debtor].filter((a) => a.kind === "pl" && a.ic === p.creditor && !INCOME_LINES.has(a.line));
    const sales = r2(s.reduce((x, a) => x + eur(p.creditor, a), 0)), costs = r2(c.reduce((x, a) => x + eur(p.debtor, a), 0));
    return { pair: p.id, seller: p.creditor, buyer: p.debtor, sales, costs, diff: r2(sales - costs), salesLine: s.map((a) => a.line), costLine: c.map((a) => a.line) };
  });
}

/** Elimination per line of the income statement: minus the intercompany income and minus the intercompany costs. */
export function eliminations(): Map<string, number> {
  const all = D.COMPANIES.map((c) => c.id);
  return evalIs((line) => -all.reduce((s, id) => s + lineSum(id, line, (a) => a.kind === "pl" && !!a.ic), 0));
}

export interface GroupView { cols: CoId[]; is: Record<CoId, Map<string, number>>; elim: Map<string, number>; total: Map<string, number>; cash: Record<CoId, number>; cashTotal: number }

/** The group view: income statement per company, eliminations and the group total; cash per company (closing rate). */
export function groupView(): GroupView {
  const cols = D.COMPANIES.map((c) => c.id);
  const is = Object.fromEntries(cols.map((id) => [id, isOf(id)])) as Record<CoId, Map<string, number>>;
  const elim = eliminations();
  const total = new Map<string, number>();
  for (const row of IS_ROWS) if (row.type !== "head") total.set(row.id, r2(cols.reduce((s, id) => s + (is[id].get(row.id) ?? 0), 0) + (elim.get(row.id) ?? 0)));
  const cash = Object.fromEntries(cols.map((id) => [id, lineSum(id, "cash")])) as Record<CoId, number>;
  return { cols, is, elim, total, cash, cashTotal: r2(cols.reduce((s, id) => s + cash[id], 0)) };
}

// ---- Decisions: package status per subsidiary and the fix per intercompany difference; every change is logged ----
export type PkgStatus = "draft" | "reviewed" | "sent";
export type DecAction = "reviewed" | "sent" | "accepted" | "rejected";
export interface Dec { action: DecAction; text?: string }
export type Decs = Record<string, Dec>;
export type LogAction = DecAction | "undone";
export interface LogRow { at: Date; id: string; action: LogAction; before?: string; after?: string; text?: string }

export const pkgKey = (s: SubId) => `pkg.${s}`;
export const fixKey = (p: string) => `ic.${p}`;
export const statusOf = (decs: Decs, s: SubId): PkgStatus => (decs[pkgKey(s)]?.action as PkgStatus | undefined) ?? "draft";

/** Validation of the reason for rejecting a proposed fix: names the value seen and what is expected. */
export const reasonError = (text: string, min: number): { len: number; min: number } | null => (text.trim().length < min ? { len: text.trim().length, min } : null);

export function kpis(decs: Decs) {
  const ps = pairs();
  const open = ps.filter((p) => p.state === "diff" && decs[fixKey(p.id)]?.action !== "accepted");
  return {
    sent: SUBS.filter((s) => statusOf(decs, s) === "sent").length,
    subs: SUBS.length,
    cleared: ps.length - open.length,
    pairs: ps.length,
    openEur: r2(open.reduce((s, p) => s + Math.abs(p.diff), 0)),
  };
}
