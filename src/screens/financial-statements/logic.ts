// Financial statements: built from the trial balance (data.ts), kept pure. Balance sheet, income statement and
// cash flow (indirect method); drill-down to the accounts; tie checks and variance flags; decisions and KPIs.
import type { FsData } from "@/lib/contracts";
import { FS_CLIENTS, VAR_MIN_RSD, VAR_PCT, type FsClient } from "./data";

/** The screen's reference data from GET /api/financial-statements; bound before rendering, read by the helpers below. */
export let D: FsData;
export const bindData = (d: FsData) => { D = d; };

export type Stmt = "bs" | "is" | "cf";
export const STMTS: Stmt[] = ["bs", "is", "cf"];
export type Period = "month" | "ytd";
export type Side = "cur" | "ly";
export type RowType = "head" | "line" | "sub" | "total";

/**
 * One row of a statement. A line sums its accounts; a sub-total or total adds up other rows (`-id` subtracts).
 * Cash-flow lines: `delta` = sign of the change in their balance-sheet accounts (assets -1, equity and liabilities +1);
 * `pl` = income-statement accounts with `plSign`; `at: "start"` = the balance at the start of the period.
 */
export interface RowDef { id: string; type: RowType; accounts?: string[]; of?: string[]; delta?: 1 | -1; pl?: string[]; plSign?: 1 | -1; at?: "start" }

// Simplified Serbian statutory layout (bilans stanja, bilans uspeha); amounts in RSD thousand.
export const ROWS: Record<Stmt, RowDef[]> = {
  bs: [
    { id: "hNca", type: "head" },
    { id: "intang", type: "line", accounts: ["014"] },
    { id: "ppe", type: "line", accounts: ["022", "023", "029"] },
    { id: "ncaT", type: "sub", of: ["intang", "ppe"] },
    { id: "hCa", type: "head" },
    { id: "inv", type: "line", accounts: ["101", "132"] },
    { id: "trade", type: "line", accounts: ["204", "205"] },
    { id: "otherRec", type: "line", accounts: ["228", "270"] },
    { id: "prepaid", type: "line", accounts: ["280"] },
    { id: "cash", type: "line", accounts: ["241", "243"] },
    { id: "caT", type: "sub", of: ["inv", "trade", "otherRec", "prepaid", "cash"] },
    { id: "assetsT", type: "total", of: ["ncaT", "caT"] },
    { id: "hEq", type: "head" },
    { id: "capital", type: "line", accounts: ["302"] },
    { id: "retained", type: "line", accounts: ["340"] },
    { id: "result", type: "line", accounts: ["341"] },
    { id: "eqT", type: "sub", of: ["capital", "retained", "result"] },
    { id: "hLtl", type: "head" },
    { id: "loansLt", type: "line", accounts: ["414"] },
    { id: "ltlT", type: "sub", of: ["loansLt"] },
    { id: "hStl", type: "head" },
    { id: "loansSt", type: "line", accounts: ["422"] },
    { id: "payables", type: "line", accounts: ["435", "436"] },
    { id: "wages", type: "line", accounts: ["450"] },
    { id: "taxes", type: "line", accounts: ["470", "481"] },
    { id: "stlT", type: "sub", of: ["loansSt", "payables", "wages", "taxes"] },
    { id: "eqlT", type: "total", of: ["eqT", "ltlT", "stlT"] },
  ],
  is: [
    { id: "hInc", type: "head" },
    { id: "salesGoods", type: "line", accounts: ["604"] },
    { id: "salesServ", type: "line", accounts: ["614"] },
    { id: "otherInc", type: "line", accounts: ["640"] },
    { id: "incT", type: "sub", of: ["salesGoods", "salesServ", "otherInc"] },
    { id: "hExp", type: "head" },
    { id: "cogs", type: "line", accounts: ["501"] },
    { id: "materials", type: "line", accounts: ["511"] },
    { id: "energy", type: "line", accounts: ["513"] },
    { id: "staff", type: "line", accounts: ["520", "521"] },
    { id: "services", type: "line", accounts: ["531", "533", "539"] },
    { id: "depr", type: "line", accounts: ["540"] },
    { id: "otherExp", type: "line", accounts: ["550"] },
    { id: "expT", type: "sub", of: ["cogs", "materials", "energy", "staff", "services", "depr", "otherExp"] },
    { id: "opRes", type: "total", of: ["incT", "-expT"] },
    { id: "finInc", type: "line", accounts: ["662"] },
    { id: "finExp", type: "line", accounts: ["562"] },
    { id: "pbt", type: "total", of: ["opRes", "finInc", "-finExp"] },
    { id: "tax", type: "line", accounts: ["721"] },
    { id: "net", type: "total", of: ["pbt", "-tax"] },
  ],
  cf: [
    { id: "hOp", type: "head" },
    { id: "netProfit", type: "line", accounts: ["341"], delta: 1 },
    { id: "cfDepr", type: "line", pl: ["540"], plSign: 1 },
    { id: "dInv", type: "line", accounts: ["101", "132"], delta: -1 },
    { id: "dTrade", type: "line", accounts: ["204", "205"], delta: -1 },
    { id: "dOtherRec", type: "line", accounts: ["228", "270", "280"], delta: -1 },
    { id: "dPayables", type: "line", accounts: ["435", "436"], delta: 1 },
    { id: "dOtherLiab", type: "line", accounts: ["450", "470", "481"], delta: 1 },
    { id: "opT", type: "sub", of: ["netProfit", "cfDepr", "dInv", "dTrade", "dOtherRec", "dPayables", "dOtherLiab"] },
    { id: "hInv", type: "head" },
    { id: "capex", type: "line", accounts: ["014", "022", "023", "029"], delta: -1, pl: ["540"], plSign: -1 },
    { id: "invT", type: "sub", of: ["capex"] },
    { id: "hFin", type: "head" },
    { id: "dLoans", type: "line", accounts: ["414", "422"], delta: 1 },
    { id: "dEquity", type: "line", accounts: ["302", "340"], delta: 1 },
    { id: "finT", type: "sub", of: ["dLoans", "dEquity"] },
    { id: "netChange", type: "total", of: ["opT", "invT", "finT"] },
    { id: "cashStart", type: "line", accounts: ["241", "243"], at: "start" },
    { id: "cashEnd", type: "total", of: ["cashStart", "netChange"] },
  ],
};

/** Every account the statements use, in chart-of-accounts order (labels in i18n under acc.<code>). */
export const ACCOUNTS = [...new Set(ROWS.bs.concat(ROWS.is).flatMap((r) => r.accounts ?? []))].sort();

// ---- Trial balance access ----
const pl = (c: FsClient, code: string, j: number) => D.TB[c].pl[code]?.[j] ?? 0;
/** Net result of an income-statement period (index into the pl arrays): classes 6 minus classes 5 and 7. */
export const netResult = (c: FsClient, j: number) =>
  Object.keys(D.TB[c].pl).reduce((s, code) => s + (code.startsWith("6") ? 1 : -1) * pl(c, code, j), 0);
/** Profit of the current year (341) at a balance-sheet date: the year-to-date result (0 right after the year-end close). */
const resultAt = (c: FsClient, i: number) => [0, netResult(c, 1) - netResult(c, 0), netResult(c, 1), 0, netResult(c, 3) - netResult(c, 2), netResult(c, 3)][i];
/** Natural balance of a balance-sheet account at BS_DATES[i], in RSD thousand. */
export const bal = (c: FsClient, code: string, i: number) => (code === "341" ? resultAt(c, i) : D.TB[c].bs[code]?.[i] ?? 0);

/** Index into the pl arrays and the balance-sheet dates a statement column uses. */
const plIdx = (p: Period, s: Side) => (p === "month" ? (s === "cur" ? 2 : 0) : s === "cur" ? 3 : 1);
const span = (p: Period, s: Side): [number, number] => (p === "month" ? (s === "cur" ? [4, 5] : [1, 2]) : s === "cur" ? [3, 5] : [0, 2]);
/** The balance sheet is at the end of the period: 30.11.2026 against 30.11.2025, whatever the period. */
export const bsIdx = (s: Side) => (s === "cur" ? 5 : 2);

export interface AccountLine { code: string; cur: number; ly: number }

/** What one account contributes to a row, for one column. */
function accountValue(c: FsClient, st: Stmt, row: RowDef, code: string, p: Period, s: Side, fromPl = false): number {
  if (st === "bs") return bal(c, code, bsIdx(s));
  if (st === "is") return pl(c, code, plIdx(p, s));
  if (fromPl) return (row.plSign ?? 1) * pl(c, code, plIdx(p, s));
  const [a, b] = span(p, s);
  if (row.at === "start") return bal(c, code, a);
  return (row.delta ?? 1) * (bal(c, code, b) - bal(c, code, a));
}

/** The accounts behind a line, with their values in both columns (the drill-down). */
export function accountsOf(c: FsClient, st: Stmt, row: RowDef, p: Period): AccountLine[] {
  const own = (row.accounts ?? []).map((code) => ({ code, cur: accountValue(c, st, row, code, p, "cur"), ly: accountValue(c, st, row, code, p, "ly") }));
  const fromPl = (row.pl ?? []).map((code) => ({ code, cur: accountValue(c, st, row, code, p, "cur", true), ly: accountValue(c, st, row, code, p, "ly", true) }));
  return own.concat(fromPl);
}

export interface Line { row: RowDef; cur: number; ly: number }

/** A statement for one client and period: every row with both columns. */
export function statement(c: FsClient, st: Stmt, p: Period): Line[] {
  const vals = new Map<string, { cur: number; ly: number }>();
  for (const row of ROWS[st]) {
    if (row.type === "head") continue;
    let cur = 0, ly = 0;
    if (row.of) for (const ref of row.of) {
      const sign = ref.startsWith("-") ? -1 : 1, v = vals.get(ref.replace(/^-/, ""))!;
      cur += sign * v.cur; ly += sign * v.ly;
    } else for (const a of accountsOf(c, st, row, p)) { cur += a.cur; ly += a.ly; }
    vals.set(row.id, { cur, ly });
  }
  return ROWS[st].map((row) => ({ row, ...(vals.get(row.id) ?? { cur: 0, ly: 0 }) }));
}
export const lineOf = (lines: Line[], id: string) => lines.find((l) => l.row.id === id)!;

// ---- Checks ----
export interface Tie { id: "balance" | "cashFlow" | "bank"; ok: boolean; a: number; b: number; diff: number }

/**
 * The three tie checks, in RSD: assets = equity + liabilities; the cash-flow statement's closing cash = the balance
 * sheet's cash (month and year to date); the business account (241) = the bank statement balance.
 */
export function ties(c: FsClient): Tie[] {
  const bs = statement(c, "bs", "ytd"), a = lineOf(bs, "assetsT").cur * 1000, e = lineOf(bs, "eqlT").cur * 1000;
  const cashBs = lineOf(bs, "cash").cur * 1000;
  const cfY = lineOf(statement(c, "cf", "ytd"), "cashEnd").cur * 1000, cfM = lineOf(statement(c, "cf", "month"), "cashEnd").cur * 1000;
  const cfDiff = Math.abs(cfY - cashBs) > Math.abs(cfM - cashBs) ? cfY - cashBs : cfM - cashBs;
  const books = bal(c, "241", 5) * 1000, bank = D.BANK[c];
  return [
    { id: "balance", ok: a === e, a, b: e, diff: a - e },
    { id: "cashFlow", ok: cfDiff === 0, a: cfY, b: cashBs, diff: cfDiff },
    { id: "bank", ok: books === bank, a: books, b: bank, diff: books - bank },
  ];
}

export interface Flag { key: string; client: FsClient; stmt: "bs" | "is"; line: string; cur: number; ly: number; d: number; pct: number | null; conf: number; scripted: boolean }

/** Lines that follow from the others are not flagged on their own: the current-year result and income tax. */
const NO_FLAG = new Set(["result", "tax"]);

/** Variance flags, year to date against the same period last year: at least VAR_PCT % and VAR_MIN_RSD. Amounts in RSD. */
export function flags(c: FsClient): Flag[] {
  const out: Flag[] = [];
  for (const st of ["bs", "is"] as const) for (const l of statement(c, st, "ytd")) {
    if (l.row.type !== "line" || NO_FLAG.has(l.row.id)) continue;
    const cur = l.cur * 1000, ly = l.ly * 1000, d = cur - ly, pct = ly ? (d / Math.abs(ly)) * 100 : null;
    if (Math.abs(d) < VAR_MIN_RSD || (pct !== null && Math.abs(pct) < VAR_PCT)) continue;
    const key = `${c}.${l.row.id}`, conf = D.CONF[key];
    out.push({ key, client: c, stmt: st, line: l.row.id, cur, ly, d, pct, conf: conf ?? D.CONF_GENERIC, scripted: conf !== undefined });
  }
  return out;
}

// ---- Decisions: a person accepts or edits each explanation and signs the statements off; every change is logged ----
export type DecAction = "accepted" | "edited" | "signed";
export interface Dec { action: DecAction; text?: string }
export type Decs = Record<string, Dec>;
export type LogAction = DecAction | "undone" | "reopened";
export interface LogRow { at: Date; id: string; action: LogAction; before?: string; after?: string; text?: string }

export const signKey = (c: FsClient) => `sign.${c}`;
export const bankKey = (c: FsClient) => `${c}.bank`;

/** Checks of one client that still need a person: failed ties without an accepted explanation, and undecided flags. */
export function openChecks(c: FsClient, decs: Decs): number {
  const t = ties(c);
  const tieOpen = t.filter((x) => !x.ok && (x.id !== "bank" || !decs[bankKey(c)])).length;
  return tieOpen + flags(c).filter((f) => !decs[f.key]).length;
}
/** Explanations to give (flags plus a failed bank check) and how many are decided. */
export function explanations(c: FsClient, decs: Decs) {
  const keys = flags(c).map((f) => f.key).concat(ties(c).some((x) => x.id === "bank" && !x.ok) ? [bankKey(c)] : []);
  return { total: keys.length, done: keys.filter((k) => decs[k]).length };
}

export function kpis(decs: Decs) {
  const ex = FS_CLIENTS.map((c) => explanations(c, decs));
  return {
    ready: FS_CLIENTS.filter((c) => decs[signKey(c)]).length,
    clients: FS_CLIENTS.length,
    open: FS_CLIENTS.reduce((s, c) => s + openChecks(c, decs), 0),
    explained: ex.reduce((s, e) => s + e.done, 0),
    toExplain: ex.reduce((s, e) => s + e.total, 0),
  };
}
