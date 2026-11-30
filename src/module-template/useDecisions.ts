import { useCallback, useState } from "react";
import { reviveDates, usePersist, type Wire } from "@/lib/wire";

export type DecisionAction = "confirmed" | "rejected";
export type LogAction = DecisionAction | "undone";

export interface Decision { action: DecisionAction; reason?: number }
export type Decisions = Record<string, Decision>;

/** One audit-log entry. `meta` is whatever the screen wants to keep (before/after figures, ...). */
export interface LogEntry<M = undefined> {
  at: Date;
  id: string;
  action: LogAction;
  reason?: number;
  meta: M;
}

export interface DecisionsState<M = undefined> { decisions: Decisions; log: LogEntry<M>[] }

/**
 * Decisions on AI suggestions plus the audit log (newest first). A person decides; every change is logged.
 * With `persist`, the state starts from `persist.saved` (what the API returned) and every change is saved through `persist.save`.
 */
export function useDecisions<M = undefined>(persist?: { saved: Wire<DecisionsState<M>> | null; save: (s: Wire<DecisionsState<M>>) => Promise<unknown> }) {
  const [st, setSt] = useState<DecisionsState<M>>(() => (persist?.saved ? reviveDates<DecisionsState<M>>(persist.saved) : { decisions: {}, log: [] }));
  usePersist(persist?.save ?? (() => Promise.resolve()), st);

  const decide = useCallback((id: string, action: LogAction, meta: M, reason?: number) => {
    setSt(({ decisions, log }) => {
      const next = { ...decisions };
      if (action === "undone") delete next[id];
      else next[id] = { action, reason };
      return { decisions: next, log: [{ at: new Date(), id, action, reason, meta }, ...log] };
    });
  }, []);

  return { decisions: st.decisions, log: st.log, decide };
}
