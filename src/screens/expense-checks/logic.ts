import type { ClientId } from "@/lib/clients";
import type { ExpenseData } from "@/lib/contracts";
import type { Flag, Line, Order } from "./data";

/** The screen's reference data from GET /api/expense-checks with the order/line/flag links restored. Bound before rendering. */
export type ExpenseRuntime = Omit<ExpenseData, "ORDERS" | "LINES" | "FLAGS"> & { ORDERS: Order[]; LINES: Line[]; FLAGS: Flag[] };
export let D: ExpenseRuntime;
let boundFrom: ExpenseData | undefined;
export function bindData(w: ExpenseData) {
  if (w === boundFrom) return;
  boundFrom = w;
  const orders = w.ORDERS.map((o) => ({ ...o, lines: [] as Line[] }));
  const oById = new Map(orders.map((o) => [o.id, o]));
  const lines = w.LINES.map((l) => ({ ...l, order: oById.get(l.order)!, rflags: [] as Flag[] }));
  const lById = new Map(lines.map((l) => [l.id, l]));
  const flags: Flag[] = w.FLAGS.map((f) => ({ ...f, line: lById.get(f.line)! }));
  const fById = new Map(flags.map((f) => [f.id, f]));
  w.ORDERS.forEach((o, i) => { orders[i].lines = o.lines.map((id) => lById.get(id)!); });
  w.LINES.forEach((l, i) => { lines[i].rflags = l.rflags.map((id) => fById.get(id)!); });
  D = { ...w, ORDERS: orders, LINES: lines, FLAGS: flags };
}

// Decisions on flags: a flag is returned, accepted, or an AI suggestion is confirmed or changed, each with its own form.
// The state itself is the shared useDecisionStore (src/module-template/useDecisions.ts).
export type Kind = "returned" | "accepted" | "business" | "private" | "query";
export type State = Kind | "open";
export type How = "" | "confirmed" | "changed";
export interface Dec { kind: Kind; note: string; how: How }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Kind | "undone"; before: State; after: State; note: string; how: How; bulk?: boolean }

export const stOf = (d: Decs, f: Flag): State => d[f.id]?.kind ?? "open";
/** AI "unclear" maps to the category "ask the employee". */
export const catOf = (s: string): Kind => (s === "unclear" ? "query" : (s as Kind));

/** Day of November 2026 as an ISO date. */
export const isoDay = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;

/** Lines of a client that may be confirmed in bulk (#129): every open flag is an AI suggestion with normal confidence. Rule flags need a person's reason. */
export const pickable = (d: Decs, client: ClientId) =>
  D.LINES.filter((l) => {
    const open = l.rflags.filter((f) => stOf(d, f) === "open");
    return l.client === client && open.length > 0 && open.every((f) => f.rule === "ai" && f.ai && f.ai.conf >= D.AI_LOW);
  }).map((l) => l.id);

/** Money that a decision holds back from reimbursement. */
export function held(d: Decs, f: Flag): number {
  const x = d[f.id];
  if (!x) return 0;
  if (x.kind === "returned") return f.excess !== undefined ? f.excess : f.line.amount;
  if (x.kind === "private" || x.kind === "query") return f.line.amount;
  return 0;
}

/** Figures for one client, or for all clients when `client` is null. */
export function stats(d: Decs, client: ClientId | null) {
  const os = D.ORDERS.filter((o) => client === null || o.client === client);
  const ls = D.LINES.filter((l) => client === null || l.client === client);
  const fl = D.FLAGS.filter((f) => client === null || f.line.client === client);
  const decided = fl.filter((f) => stOf(d, f) !== "open").length;
  const manual = os.length * D.MIN_MANUAL, auto = os.length * D.MIN_ORDER + fl.length * D.MIN_FLAG;
  return {
    orders: os.length, lines: ls.length, claimed: ls.reduce((s, l) => s + l.amount, 0), flags: fl.length, decided, open: fl.length - decided,
    held: fl.reduce((s, f) => s + held(d, f), 0), manual, auto, savedMin: manual - auto,
  };
}
