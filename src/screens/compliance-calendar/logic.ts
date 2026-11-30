// Compliance calendar: the rules, kept pure. Deadlines come from each client's VAT registrations and the country pack of each
// (filing period, due day, return name) plus the fixed Serbian obligations (PPP-PD, statistics, APR statements, corporate income tax).
import type { ComplianceData } from "@/lib/contracts";
import { CLIENT_IDS, clientById, type ClientId } from "@/lib/clients";
import { countryRules, filingDeadline } from "@/lib/country-rules";
import type { SeedState, Status } from "./data";

/** The screen's reference data from GET /api/compliance-calendar; bound before rendering, read by the helpers below. */
export let D: ComplianceData;
export const bindData = (d: ComplianceData) => { D = d; };

export type Kind = "vat" | "ppp" | "stat" | "apr" | "cit";
export const KINDS: Kind[] = ["vat", "ppp", "stat", "apr", "cit"];

/** One statutory deadline of one client. `form` is the return's own name, shown as-is (from the country pack for VAT). */
export interface Deadline { id: string; client: ClientId; kind: Kind; country: string; period: string; due: string; form: string }

// ---- Dates (ISO days, UTC) ----
const DAY = 86_400_000;
export const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(utc(d) + n * DAY);
const monthAdd = (ym: string, n: number) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const isWeekend = (ms: number) => { const w = new Date(ms).getUTCDay(); return w === 0 || w === 6; };

/**
 * Working days from `from` to `to`: the days after `from` up to and including `to`, Monday to Friday.
 * Negative when `to` is in the past. Public holidays are not taken into account (demo simplification).
 */
export function workingDays(from: string, to: string): number {
  const a = utc(from), b = utc(to);
  let n = 0;
  if (b >= a) { for (let t = a + DAY; t <= b; t += DAY) if (!isWeekend(t)) n++; return n; }
  for (let t = b + DAY; t <= a; t += DAY) if (!isWeekend(t)) n--;
  return n === 0 ? -1 : n; // a weekend day in the past still counts as overdue
}

/** Monday of the week of `d`, and the Sunday after it. */
export function weekOf(d: string): [string, string] {
  const w = (new Date(utc(d)).getUTCDay() + 6) % 7;
  const mon = addDays(d, -w);
  return [mon, addDays(mon, 6)];
}

// ---- Deadlines ----
/** Every deadline of every client, sorted by due date. */
export function deadlines(): Deadline[] {
  const out: Deadline[] = [];
  const first = D.DUE_MONTHS[0], last = D.DUE_MONTHS[D.DUE_MONTHS.length - 1];
  for (const c of CLIENT_IDS) {
    // VAT: one return per registration and period; the pack decides when it is due and what it is called.
    for (const country of D.VAT_REG[c]) {
      const rules = countryRules(country);
      for (let back = 1; back <= 4; back++) {
        const period = monthAdd(last, -back);
        const due = filingDeadline(rules, period);
        if (due.slice(0, 7) < first || due.slice(0, 7) > last) continue;
        out.push({ id: `vat-${c}-${country}-${period}`, client: c, kind: "vat", country, period, due, form: rules.vatReturn.name });
      }
    }
    // Payroll tax return (PPP-PD): due on the day the salaries for the month before are paid.
    for (const m of D.DUE_MONTHS) {
      const period = monthAdd(m, -1);
      out.push({ id: `ppp-${c}-${period}`, client: c, kind: "ppp", country: "RS", period, due: `${m}-${String(D.SALARY_DAY[c]).padStart(2, "0")}`, form: "PPP-PD" });
      const day = D.STATS[c];
      if (day) out.push({ id: `stat-${c}-${period}`, client: c, kind: "stat", country: "RS", period, due: `${m}-${String(day).padStart(2, "0")}`, form: "RZS" });
    }
    // Annual: financial statements to APR by 30 June, corporate income tax return (PDP) 180 days after the year end.
    const y = D.BUSINESS_YEAR;
    out.push({ id: `apr-${c}-${y}`, client: c, kind: "apr", country: "RS", period: String(y), due: `${y + 1}-${D.APR_DUE}`, form: "APR" });
    out.push({ id: `cit-${c}-${y}`, client: c, kind: "cit", country: "RS", period: String(y), due: addDays(`${y}-12-31`, D.CIT_DAYS), form: "PDP" });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.client.localeCompare(b.client) || a.kind.localeCompare(b.kind));
}

// ---- The screen's state: one record per deadline the viewer changed ----
export interface Note { at: Date; by: string; text: string }
export interface Dec { status?: Status; owner?: string; ref?: string; filedOn?: string; notes?: Note[] }
export type LogAction = "filed" | "unfiled" | "owner" | "status" | "note";
export interface LogRow { at: Date; id: string; action: LogAction; before?: string; after?: string; text?: string }
export type Extra = object;

export type Risk = "overdue" | "soon" | "waiting";
export interface Row {
  d: Deadline;
  status: Status;
  owner: string;
  ref?: string;
  filedOn?: string;
  /** Note from the starting data (text in i18n under data.notes.<key>). */
  seedNote?: string;
  notes: Note[];
  /** Working days from today to the due date (negative = overdue). */
  wd: number;
  risk: Risk | null;
  /** Filed by the due date (null = not filed). */
  onTime: boolean | null;
}

/** Fake but stable filing reference for a deadline filed in the starting data. */
const seedRef = (d: Deadline) => {
  let h = 0;
  for (const ch of d.id) h = (h * 31 + ch.charCodeAt(0)) % 1_000_000;
  return `${d.form.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}-${d.period}-${String(h).padStart(6, "0")}`;
};

/** Default owner: the accountant who leads the client (src/lib/clients.ts). */
export const leadOf = (c: ClientId) => clientById(c).work.who;

/** At risk: not filed, and overdue, due within 3 working days, or waiting on the client. */
export function riskOf(status: Status, wd: number): Risk | null {
  if (status === "filed") return null;
  if (wd < 0) return "overdue";
  if (status === "waiting") return "waiting";
  if (wd <= 3) return "soon";
  return null;
}

export function rowOf(d: Deadline, dec: Dec | undefined, today: string): Row {
  const seed: SeedState = D.SEED[d.id] ?? (d.due < today ? { status: "filed" } : { status: "notStarted" });
  const status = dec?.status ?? seed.status;
  const filed = status === "filed";
  const filedOn = filed ? (dec?.filedOn ?? seed.filedOn ?? addDays(d.due, -2)) : undefined;
  const ref = filed ? (dec?.ref ?? seed.ref ?? seedRef(d)) : undefined;
  const wd = workingDays(today, d.due);
  return {
    d, status, owner: dec?.owner ?? seed.owner ?? leadOf(d.client), ref, filedOn, seedNote: seed.note, notes: dec?.notes ?? [],
    wd, risk: riskOf(status, wd), onTime: filed ? filedOn! <= d.due : null,
  };
}

export const rows = (decisions: Record<string, Dec>, today: string) => deadlines().map((d) => rowOf(d, decisions[d.id], today));

export function kpis(list: Row[], today: string) {
  const [mon, sun] = weekOf(today);
  const filed = list.filter((r) => r.status === "filed");
  const onTime = filed.filter((r) => r.onTime).length;
  return {
    dueWeek: list.filter((r) => r.status !== "filed" && r.d.due >= mon && r.d.due <= sun).length,
    atRisk: list.filter((r) => r.risk).length,
    onTimePct: filed.length ? Math.round((onTime / filed.length) * 100) : 100,
    onTime, filed: filed.length,
    open: list.length - filed.length,
  };
}

// ---- Filing reference and note checks: the message names the value seen and what was expected (#108) ----
export const REF_MIN = 6, REF_MAX = 40, NOTE_MAX = 280;
export type RefProblem = { code: "empty" } | { code: "short"; n: number } | { code: "long"; n: number } | { code: "chars"; bad: string };
export function refProblem(raw: string): RefProblem | null {
  const v = raw.trim();
  if (!v) return { code: "empty" };
  const bad = [...new Set(v.replace(/[A-Za-z0-9/.-]/g, ""))].join("");
  if (bad) return { code: "chars", bad };
  if (v.length < REF_MIN) return { code: "short", n: v.length };
  if (v.length > REF_MAX) return { code: "long", n: v.length };
  return null;
}
export type NoteProblem = { code: "empty" } | { code: "long"; n: number };
export function noteProblem(raw: string): NoteProblem | null {
  const v = raw.trim();
  if (!v) return { code: "empty" };
  if (v.length > NOTE_MAX) return { code: "long", n: v.length };
  return null;
}
/** A reference in the form the authority would give, as an example in the message. */
export const refExample = (d: Deadline) => seedRef(d);

/** Months that have at least one deadline, in order ("2026-11"). */
export const monthsOf = (list: Row[]) => [...new Set(list.map((r) => r.d.due.slice(0, 7)))].sort();

/** The calendar grid of a month: weeks of 7 ISO days (Monday first), null outside the month. */
export function monthGrid(ym: string): (string | null)[][] {
  const first = `${ym}-01`;
  const lead = (new Date(utc(first)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
