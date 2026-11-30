import { useCallback, useState } from "react";
import type { ClientId } from "@/lib/clients";
import { CLIENTS } from "@/lib/clients";
import type { JournalData } from "@/lib/contracts";
import { reviveDates, usePersist, type Wire } from "@/lib/wire";
import type { Entry, Flag } from "./data";

/** The screen's reference data from GET /api/journal-entry-testing with the entry/flag links restored. Bound before rendering. */
export type JournalRuntime = Omit<JournalData, "ENTRIES" | "FLAGS"> & { ENTRIES: Entry[]; FLAGS: Flag[] };
export let D: JournalRuntime;
export let manualMin = 0, autoMin = 0, samplePct = 0;
let boundFrom: JournalData | undefined;
export function bindData(w: JournalData) {
  if (w === boundFrom) return;
  boundFrom = w;
  const entries = w.ENTRIES.map((e) => ({ ...e, flags: [] as Flag[] }));
  const byId = new Map(entries.map((e) => [e.id, e]));
  const flags: Flag[] = w.FLAGS.map((f) => ({ ...f, entry: byId.get(f.entry)! }));
  const fById = new Map(flags.map((f) => [f.id, f]));
  w.ENTRIES.forEach((e, i) => { entries[i].flags = e.flags.map((id) => fById.get(id)!); });
  D = { ...w, ENTRIES: entries, FLAGS: flags };
  manualMin = CLIENTS.length * D.MANUAL_SAMPLE * 8;
  autoMin = CLIENTS.length * 5 + D.FLAGS.length * 3;
  const sampled = CLIENTS.reduce((s, c) => s + Math.min(D.MANUAL_SAMPLE, D.ENTRIES.filter((e) => e.client === c.id).length), 0);
  samplePct = Math.round((sampled / D.ENTRIES.length) * 100);
}

// Decisions on flags: keep as a finding (with a note) or clear (with a reason). The template's confirm/reject queue
// does not fit here (the decision is per flag and has its own form), so the decision state lives in this screen.
export type Kind = "finding" | "clear";
export type State = Kind | "open";
export interface Dec { kind: Kind; note: string }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Kind | "undone"; before: State; after: State; note: string }

export const stOf = (d: Decs, f: Flag): State => d[f.id]?.kind ?? "open";

/** Decisions plus the audit log (newest first). A person decides every flag; every decision and undo is logged. */
export function useFlagDecisions(persist: { saved: Wire<{ decs: Decs; log: LogRow[] }> | null; save: (s: Wire<{ decs: Decs; log: LogRow[] }>) => Promise<unknown> }) {
  const [st, setSt] = useState<{ decs: Decs; log: LogRow[] }>(() => (persist.saved ? reviveDates(persist.saved) : { decs: {}, log: [] }));
  usePersist(persist.save, st);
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
  const es = D.ENTRIES.filter((e) => client === null || e.client === client);
  const fl = D.FLAGS.filter((f) => client === null || f.entry.client === client);
  const finds = fl.filter((f) => stOf(d, f) === "finding");
  const decided = fl.filter((f) => stOf(d, f) !== "open").length;
  return {
    entries: es.length, value: es.reduce((s, e) => s + e.amount, 0), flags: fl.length, flagged: es.filter((e) => e.flags.length).length,
    decided, open: fl.length - decided, findings: finds.length, cleared: decided - finds.length,
    findingsValue: [...new Set(finds.map((f) => f.entry))].reduce((s, e) => s + e.amount, 0),
  };
}

