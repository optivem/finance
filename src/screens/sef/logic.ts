// SEF e-invoice lifecycle: the rules, kept pure. Statuses go through the mapping table (data.ts STATUS_MAP), so the screen
// works with standard statuses and another country's system (#103) only adds rows.
import type { SefData } from "@/lib/contracts";
import { MONTH, TODAY, WARN_DAYS, type Incoming, type Outgoing, type RejectReason, type StdStatus, type SystemId, type TimelineEvent } from "./data";

/** The screen's reference data from GET /api/sef; bound before rendering, read by the helpers below. */
export let D: SefData;
export const bindData = (d: SefData) => { D = d; };

export const systemOf = (id: SystemId) => D.SYSTEMS.find((s) => s.id === id)!;
/** The mapping row of a status code (unknown codes fall back to "sent", so a new code never breaks the screen). */
export const mappingOf = (system: SystemId, code: string) =>
  D.STATUS_MAP.find((m) => m.system === system && m.code === code) ?? { system, code, native: code, std: "sent" as StdStatus };
export const stdOf = (system: SystemId, code: string): StdStatus => mappingOf(system, code).std;

const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Last day to accept or reject an incoming invoice: arrival + the system's deadline. */
export const deadlineOf = (inv: Incoming) => isoDay(utc(inv.received) + (systemOf(inv.system).deadlineDays ?? 0) * DAY);
/** Days left to the deadline on `on` (0 = today is the last day, negative = lapsed). */
export const daysLeft = (inv: Incoming, on = TODAY) => Math.round((utc(deadlineOf(inv)) - utc(on)) / DAY);

// ---- Decisions: a person sends, fixes, accepts, rejects or posts; every change is logged ----
export type Action = "queued" | "sent" | "corrected" | "credit" | "accepted" | "rejected" | "posted";
/** `map` (#109): the mapping an outgoing document was generated with (VAT code -> SEF category, customer -> PIB). */
export interface Dec { action: Action; at: Date; reason?: RejectReason; map?: import("@/lib/mapping").UsedField[] }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Action | "undone"; before?: string; after?: string; reason?: RejectReason }

/** Posting in the ERP is its own decision, kept under this key. */
export const postKey = (id: string) => `post:${id}`;

const hhmm = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export interface OutRow {
  inv: Outgoing;
  code: string;
  std: StdStatus;
  timeline: TimelineEvent[];
  /** A fix the person still has to make (rejected → corrected invoice, accepted but too high → credit note). */
  open: boolean;
  dec?: Dec;
}

/** Outgoing invoices with their current status after the person's decisions; the ones needing action first. */
export function outRows(decs: Decs): OutRow[] {
  return D.OUTGOING.map((inv): OutRow => {
    const dec = decs[inv.id];
    let code = inv.code, timeline = inv.timeline;
    if (dec?.action === "sent") { code = "Sent"; timeline = [...timeline, ["Sent", hhmm(new Date(dec.at))]]; }
    const std = stdOf(inv.system, code);
    const open = (std === "draft" && !dec) || (!!inv.fix && !dec);
    return { inv, code, std, timeline, open, dec };
  }).sort((a, b) => Number(b.open) - Number(a.open));
}

export interface InRow {
  inv: Incoming;
  code: string;
  std: StdStatus;
  deadline: string;
  left: number;
  /** Still to accept or reject. */
  waiting: boolean;
  /** Waiting and the deadline is near (WARN_DAYS or fewer left). */
  warn: boolean;
  /** What the software suggests, with the reason key (match) and its confidence (inv.conf). */
  suggest: "accept" | "reject";
  dec?: Dec;
  posted?: Dec;
}

export function inRows(decs: Decs): InRow[] {
  return D.INCOMING.map((inv): InRow => {
    const dec = decs[inv.id];
    const code = dec?.action === "accepted" ? "Approved" : dec?.action === "rejected" ? "Rejected" : inv.code;
    const left = daysLeft(inv), waiting = !dec;
    return {
      inv, code, std: stdOf(inv.system, code), deadline: deadlineOf(inv), left, waiting, warn: waiting && left <= WARN_DAYS,
      suggest: inv.match === "ok" || inv.match === "none" ? "accept" : "reject", dec, posted: decs[postKey(inv.id)],
    };
  });
}

/** The suggested rejection reason for an invoice the software would reject. */
export const suggestedReason = (r: InRow): RejectReason => (r.inv.match === "dup" ? "duplicate" : "amount");

/** KPIs of both directions. */
export function kpis(outs: OutRow[], ins: InRow[]) {
  const rejectedOut = outs.filter((r) => r.std === "rejected" && r.timeline.some(([c, at]) => c === r.code && at.startsWith(MONTH))).length;
  return {
    waiting: ins.filter((r) => r.waiting).length,
    due3: ins.filter((r) => r.warn).length,
    rejectedMonth: rejectedOut + ins.filter((r) => r.dec?.action === "rejected").length,
    toPost: ins.filter((r) => r.dec?.action === "accepted" && !r.posted).length,
    posted: ins.filter((r) => r.posted).length,
    awaitingBuyer: outs.filter((r) => r.std === "sent" || r.std === "delivered").length,
    toFix: outs.filter((r) => r.open).length,
  };
}
