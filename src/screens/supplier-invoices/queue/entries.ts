// Audit entries and role rules of the AI suggestion queue (#23, #25, #27). The decision state itself is the shared
// useQueueDecisions (src/module-template/useDecisions.ts); this file only says what the entries look like and who may do what.
import type { QueueAction, QueueItem, QueueRules, QueueState } from "@/module-template/useDecisions";
import { check, getRole, type RefusalWhy, type RefusedAction, type Role } from "./roles";

export type Decision = "approved" | "rejected";
export type Action = QueueAction;

export type Entry =
  | { kind: "decision"; at: Date; action: Action; id: string; before: string; after: string; bulk: boolean }
  | { kind: "clear"; at: Date; n: number; approved: number; rejected: number }
  | { kind: "refused"; at: Date; role: Role; action: RefusedAction; why: RefusalWhy; label: string };

export type State<T extends QueueItem> = QueueState<T, Entry>;

/** `rsd` converts an item amount to RSD for the approval limit; `label` names an item in refusal lines. */
export function queueRules<T extends QueueItem>(o: { rsd: (a: T) => number; label: (a: T) => string }): QueueRules<T, Entry> {
  return {
    refuse(action, item) {
      const r = getRole();
      const chk = action === "approve" ? check(r, "approve", o.rsd(item!)) : action === "bulk" ? check(r, "approve", 0) : check(r, "decide");
      if (chk.ok) return null;
      return { kind: "refused", at: new Date(), role: r, action, why: action === "bulk" ? "role" : chk.why!, label: item ? o.label(item) : "" };
    },
    canApprove: (item) => check(getRole(), "approve", item ? o.rsd(item) : 0).ok,
    decision: (d) => ({ kind: "decision", at: new Date(), ...d }),
    cleared: (c) => ({ kind: "clear", ...c }),
  };
}
