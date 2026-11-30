// Decisions on AI suggestions with role limits, bulk approval, the all-clear moment and the audit log (#23, #25, #27).
// Port of the state handling in app/supplier-invoices/app.js and app/bank-reconciliation/app.js.
import { useCallback, useState } from "react";
import { reviveDates, usePersist, type Wire } from "@/lib/wire";
import { check, getRole, useRole, type RefusalWhy, type RefusedAction, type Role } from "./roles";

export interface QItem { id: string; conf: number; amount: number; flag?: boolean }
export type Decision = "approved" | "rejected";
export type Action = Decision | "undone";

export type Entry =
  | { kind: "decision"; at: Date; action: Action; id: string; before: string; after: string; bulk: boolean }
  | { kind: "clear"; at: Date; n: number; approved: number; rejected: number }
  | { kind: "refused"; at: Date; role: Role; action: RefusedAction; why: RefusalWhy; label: string };

/** Confidence bands: high >= 90, medium 70-89, low < 70. */
export const band = (c: number) => (c >= 90 ? "high" : c >= 70 ? "med" : "low");

export interface State<T> { items: T[]; decisions: Record<string, Decision>; log: Entry[]; clearAt: Date | null; sampleN: number }

const countsOf = <T extends QItem>(s: State<T>) => {
  const v = Object.values(s.decisions);
  const approved = v.filter((d) => d === "approved").length, rejected = v.filter((d) => d === "rejected").length;
  return { approved, rejected, pending: s.items.length - approved - rejected };
};

/**
 * `rsd` converts an item amount to RSD for the approval limit; `label` names an item in refusal lines.
 * `persist.saved` is the state the API returned (null = start from `initial`); every change is saved through `persist.save`.
 */
export function useQueue<T extends QItem>(
  initial: T[], o: { rsd: (a: T) => number; label: (a: T) => string },
  persist: { saved: Wire<State<T>> | null; save: (s: Wire<State<T>>) => Promise<unknown> },
) {
  const role = useRole();
  const [s, setS] = useState<State<T>>(() => (persist.saved ? reviveDates<State<T>>(persist.saved) : { items: initial, decisions: {}, log: [], clearAt: null, sampleN: 0 }));
  usePersist(persist.save, s);

  const refused = (p: State<T>, id: string | null, action: RefusedAction, why: RefusalWhy): State<T> => {
    const a = id ? p.items.find((x) => x.id === id) : undefined;
    return { ...p, log: [{ kind: "refused", at: new Date(), role: getRole(), action, why, label: a ? o.label(a) : "" }, ...p.log] };
  };
  // One audit line per item: before -> after. Bulk approvals log every item separately.
  const apply = (p: State<T>, id: string, action: Action, bulk: boolean): State<T> => {
    const before = p.decisions[id] ?? "pending";
    const decisions = { ...p.decisions };
    if (action === "undone") delete decisions[id]; else decisions[id] = action;
    return { ...p, decisions, log: [{ kind: "decision", at: new Date(), action, id, before, after: action === "undone" ? "pending" : action, bulk }, ...p.log] };
  };
  // All clear: the moment the last pending suggestion is decided, one line goes to the audit log.
  const afterDecide = (p: State<T>, wasPending: number): State<T> => {
    const c = countsOf(p);
    if (c.pending === 0 && wasPending > 0) { const at = new Date(); return { ...p, clearAt: at, log: [{ kind: "clear", at, n: p.items.length, approved: c.approved, rejected: c.rejected }, ...p.log] }; }
    return c.pending > 0 ? { ...p, clearAt: null } : p;
  };

  const decide = useCallback((id: string, action: Action) => setS((p) => {
    const a = p.items.find((x) => x.id === id);
    if (!a) return p;
    const r = getRole();
    const chk = action === "approved" ? check(r, "approve", o.rsd(a)) : check(r, "decide");
    if (!chk.ok) return refused(p, id, action === "approved" ? "approve" : action === "rejected" ? "reject" : "undo", chk.why!);
    return afterDecide(apply(p, id, action, false), countsOf(p).pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const bulkApprove = useCallback((ids: string[]) => setS((p) => {
    if (!check(getRole(), "approve", 0).ok) return refused(p, null, "bulk", "role");
    let n = p;
    ids.forEach((id) => { if (!n.decisions[id]) n = apply(n, id, "approved", true); });
    return afterDecide(n, countsOf(p).pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const refuseBulk = useCallback(() => setS((p) => refused(p, null, "bulk", "role")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);

  /** Adds one invented suggestion (id s1, s2, ...) so the queue can be tried again. */
  const addSample = useCallback((make: (id: string, n: number) => T) => setS((p) => {
    const n = p.sampleN + 1;
    return { ...p, items: [...p.items, make("s" + n, n)], clearAt: null, sampleN: n };
  }), []);

  // Flagged items (duplicate, missing SEF, any check flag) are never bulk-approvable, even at high confidence.
  const pendingHigh = s.items.filter((a) => !s.decisions[a.id] && band(a.conf) === "high");
  const candidates = pendingHigh.filter((a) => !a.flag);
  const canAny = check(role, "approve", 0).ok;
  const highPending = canAny ? candidates.filter((a) => check(role, "approve", o.rsd(a)).ok) : candidates;
  const heldBack = pendingHigh.filter((a) => a.flag).length;

  return {
    role, items: s.items, decisions: s.decisions, log: s.log, clearAt: s.clearAt, counts: countsOf(s),
    decide, bulkApprove, refuseBulk, addSample,
    highPending, heldBack, over: candidates.length - highPending.length, canAny,
  };
}
