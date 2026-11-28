import { useCallback, useState } from "react";
import type { ClientId } from "@/lib/clients";
import { CLIENTS } from "@/lib/clients";
import { ENTRIES, FLAGS, MANUAL_SAMPLE, type Flag } from "./data";

// Decisions on flags: keep as a finding (with a note) or clear (with a reason). The template's confirm/reject queue
// does not fit here (the decision is per flag and has its own form), so the decision state lives in this screen.
export type Kind = "finding" | "clear";
export type State = Kind | "open";
export interface Dec { kind: Kind; note: string }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Kind | "undone"; before: State; after: State; note: string }

export const stOf = (d: Decs, f: Flag): State => d[f.id]?.kind ?? "open";

/** Decisions plus the audit log (newest first). A person decides every flag; every decision and undo is logged. */
export function useFlagDecisions() {
  const [st, setSt] = useState<{ decs: Decs; log: LogRow[] }>({ decs: {}, log: [] });
  const decide = useCallback((id: string, kind: Kind, note: string) => {
    setSt(({ decs, log }) => ({
      decs: { ...decs, [id]: { kind, note } },
      log: [{ at: new Date(), id, action: kind, before: decs[id]?.kind ?? "open", after: kind, note }, ...log],
    }));
  }, []);
  const undo = useCallback((id: string) => {
    setSt(({ decs, log }) => {
      const next = { ...decs }; delete next[id];
      return { decs: next, log: [{ at: new Date(), id, action: "undone", before: decs[id]?.kind ?? "open", after: "open", note: "" }, ...log] };
    });
  }, []);
  return { decs: st.decs, log: st.log, decide, undo };
}

/** Figures for one client, or for all clients when `client` is null. */
export function stats(d: Decs, client: ClientId | null) {
  const es = ENTRIES.filter((e) => client === null || e.client === client);
  const fl = FLAGS.filter((f) => client === null || f.entry.client === client);
  const finds = fl.filter((f) => stOf(d, f) === "finding");
  const decided = fl.filter((f) => stOf(d, f) !== "open").length;
  return {
    entries: es.length, value: es.reduce((s, e) => s + e.amount, 0), flags: fl.length, flagged: es.filter((e) => e.flags.length).length,
    decided, open: fl.length - decided, findings: finds.length, cleared: decided - finds.length,
    findingsValue: [...new Set(finds.map((f) => f.entry))].reduce((s, e) => s + e.amount, 0),
  };
}

export const manualMin = CLIENTS.length * MANUAL_SAMPLE * 8;
export const autoMin = CLIENTS.length * 5 + FLAGS.length * 3;
const sampled = CLIENTS.reduce((s, c) => s + Math.min(MANUAL_SAMPLE, ENTRIES.filter((e) => e.client === c.id).length), 0);
export const samplePct = Math.round((sampled / ENTRIES.length) * 100);
