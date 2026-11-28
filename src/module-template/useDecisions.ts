import { useCallback, useState } from "react";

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

/** Decisions on AI suggestions plus the audit log (newest first). A person decides; every change is logged. */
export function useDecisions<M = undefined>() {
  const [decisions, setDecisions] = useState<Decisions>({});
  const [log, setLog] = useState<LogEntry<M>[]>([]);

  const decide = useCallback((id: string, action: LogAction, meta: M, reason?: number) => {
    setDecisions((d) => {
      const next = { ...d };
      if (action === "undone") delete next[id];
      else next[id] = { action, reason };
      return next;
    });
    setLog((l) => [{ at: new Date(), id, action, reason, meta }, ...l]);
  }, []);

  return { decisions, log, decide };
}
