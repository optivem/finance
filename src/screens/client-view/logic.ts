// Client view: the rules, kept pure. Both sides (client and accountant) read the same state, so their counts always agree.
import type { ClientViewData, ReminderDto } from "@/lib/contracts";
import { DEFAULT_STAGE_DAYS } from "@/screens/payment-reminders/data";
import { bindData as bindReminders, interestFor, rows as reminderRows, stagesValid, toRsd, type Decs as ReminderDecs, type Row as ReminderRow } from "@/screens/payment-reminders/logic";
import { isCountry } from "@/lib/country-rules";
import type { CompanyId } from "@/lib/session";
import type { Bill, CompanyView, DocRequest, Question } from "./data";

export type Side = "client" | "firm";

// ---- Saved state: one record per client action (and per accountant reply or "done"), plus the decision log ----
// `client`: the company the record belongs to (#88; records saved before that belong to the default company).
// `by`: the person who did it, when someone is signed in.
export interface UploadDec { kind: "upload"; req: string; name: string; size: number; at: Date; client?: CompanyId; by?: string }
export interface ApproveDec { kind: "approved"; at: Date; by?: string }
export interface MsgDec { kind: "message"; q: string; from: Side; text: string; at: Date; by?: string }
export interface DoneDec { kind: "done"; at: Date }
export type Dec = UploadDec | ApproveDec | MsgDec | DoneDec;
export type Decs = Record<string, Dec>;
export type LogAction = "uploaded" | "approved" | "answered" | "replied" | "done" | "undone" | "switched";
/** `subject` is raw data (a file name, a bill or invoice number, a question id, a company id); the screen words it. */
export interface LogRow { at: Date; id: string; action: LogAction; side: Side; subject: string; client?: CompanyId; by?: string }
export type Extra = object;

/** Keys of the records: `up:<n>` upload, `bill:<id>` bill approved, `rem:<invoice>` reminder approved, `msg:<n>` message, `done:<key>`. */
export const billKey = (id: string) => `bill:${id}`;
export const remKey = (inv: string) => `rem:${inv}`;
export const doneKey = (key: string) => `done:${key}`;
export const newKey = (prefix: "up" | "msg") => `${prefix}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The screen's reference data, bound before rendering. */
export let D: ClientViewData;
/** The company shown and its part of the data. */
export let CO: CompanyId;
export let V: CompanyView;
export const bindData = (d: ClientViewData, co: CompanyId = d.CLIENT as CompanyId) => { D = d; CO = d.VIEWS[co] ? co : "c1"; V = d.VIEWS[CO]; };

// ---- The client's side of the payment reminders (#80): same records, same rules, read from /api/payment-reminders ----
/** Every open invoice of this client, with the reminder status from the accountant's reminder run. */
export function clientReminders(dto: ReminderDto): ReminderRow[] {
  bindReminders(dto.data);
  const s = dto.state;
  const decs = (s?.decisions ?? {}) as unknown as ReminderDecs;
  const stages = s?.stages && stagesValid(s.stages) ? s.stages : DEFAULT_STAGE_DAYS;
  const country = isCountry(s?.country) ? s.country : null;
  return reminderRows(decs, stages, (c) => interestFor(c, country)).filter((r) => r.inv.client === CO);
}
/** Late invoices shown to the client (not yet due ones are left out). */
export const lateRows = (rows: ReminderRow[]) => rows.filter((r) => r.days > 0);
/** How a late invoice stands for the client. */
export type RemStatus = "wait" | "ok" | "sent" | "held" | "plan" | "dispute" | "grace";
export function remStatus(r: ReminderRow, decs: Decs): RemStatus {
  if (r.status === "sent") return "sent";
  if (r.status === "skipped" || r.status === "paused") return "held";
  if (r.status === "plan" || r.status === "dispute" || r.status === "grace") return r.status;
  return decs[remKey(r.inv.id)] ? "ok" : "wait";
}
/** Totals owed by the client's customers, in RSD. */
export const owed = (rows: ReminderRow[]) => ({
  all: rows.reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur), 0),
  late: lateRows(rows).reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur), 0),
});

// ---- Derived lists: what the client still has to do, the threads and the accountant's inbox ----
const uploadsFor = (decs: Decs, req: string) => Object.values(decs).filter((d): d is UploadDec => d.kind === "upload" && d.req === req).length;

/** The company a record belongs to; `invoices` are the shown company's open invoice ids (reminder approvals). */
export function ofCompany(key: string, decs: Decs, invoices: Set<string>): boolean {
  const k = key.startsWith("done:") ? key.slice(5) : key;
  const d = decs[k];
  if (k.startsWith("bill:")) return V.bills.some((b) => `bill:${b.id}` === k);
  if (k.startsWith("rem:")) return invoices.has(k.slice(4));
  if (!d) return false;
  if (d.kind === "upload") return (d.client ?? (V.requests.some((r) => r.id === d.req) ? CO : "c1")) === CO;
  if (d.kind === "message") return V.questions.some((q) => q.id === d.q);
  return false;
}

export interface Msg { key: string; from: Side; at: Date; text?: string; /** i18n key for seeded text */ seed?: string; by?: string }
export interface Thread { q: Question; msgs: Msg[]; open: boolean }
export function threads(decs: Decs): Thread[] {
  return V.questions.map((q) => {
    const msgs: Msg[] = [{ key: `${q.id}:q`, from: "firm", at: new Date(q.at), seed: `data.q.${q.id}` }];
    if (q.answered) msgs.push({ key: `${q.id}:a`, from: "client", at: new Date(q.answered), seed: `data.a.${q.id}` });
    for (const [key, d] of Object.entries(decs)) if (d.kind === "message" && d.q === q.id) msgs.push({ key, from: d.from, at: new Date(d.at), text: d.text, by: d.by });
    msgs.sort((a, b) => +a.at - +b.at);
    return { q, msgs, open: msgs[msgs.length - 1].from === "firm" };
  });
}

export interface Todo {
  missing: { req: DocRequest; left: number }[];
  questions: Thread[];
  bills: Bill[];
  reminders: ReminderRow[];
  /** Number of things the client has to do (each missing document counts once). */
  total: number;
}
export function todo(decs: Decs, rows: ReminderRow[]): Todo {
  const missing = V.requests.map((req) => ({ req, left: Math.max(0, req.needed - uploadsFor(decs, req.id)) })).filter((m) => m.left > 0);
  const questions = threads(decs).filter((t) => t.open);
  const bills = V.bills.filter((b) => !decs[billKey(b.id)]);
  const reminders = lateRows(rows).filter((r) => remStatus(r, decs) === "wait");
  const total = missing.reduce((s, m) => s + m.left, 0) + questions.length + bills.length + reminders.length;
  return { missing, questions, bills, reminders, total };
}

/** One client action in the accountant's inbox, newest first; `done` once the accountant has filed it. */
export interface InboxItem { key: string; dec: UploadDec | ApproveDec | MsgDec; done: boolean }
export function inbox(decs: Decs, invoices: Set<string>): InboxItem[] {
  return Object.entries(decs)
    .filter(([k, d]) => d.kind !== "done" && (d.kind !== "message" || d.from === "client") && !k.startsWith("done:") && ofCompany(k, decs, invoices))
    .map(([key, d]) => ({ key, dec: d as InboxItem["dec"], done: !!decs[doneKey(key)] }))
    .sort((a, b) => +new Date(b.dec.at) - +new Date(a.dec.at));
}

/** File size in KB or MB, one decimal. */
export const sizeText = (bytes: number, fmt: (n: number) => string) => (bytes >= 1024 * 1024 ? `${fmt(bytes / 1024 / 1024)} MB` : `${fmt(Math.max(0.1, bytes / 1024))} KB`);
