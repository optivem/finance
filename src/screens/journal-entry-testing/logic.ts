import type { ClientId } from "@/lib/clients";
import { CLIENTS } from "@/lib/clients";
import type { JournalData } from "@/lib/contracts";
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

// Decisions on flags: keep as a finding (with a note) or clear (with a reason). The state itself is the shared
// useDecisionStore (src/module-template/useDecisions.ts).
export type Kind = "finding" | "clear";
export type State = Kind | "open";
export interface Dec { kind: Kind; note: string }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Kind | "undone"; before: State; after: State; note: string; bulk?: boolean }

/** Risk scale (#136): an entry scoring this or more is a high-risk flag (the AI suggests keeping it as a finding); from WARN_RISK it needs a closer look. */
export const HIGH_RISK = 70;
export const WARN_RISK = 50;

/** Day of November 2026 as an ISO date. */
export const isoDay = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;

export const stOf = (d: Decs, f: Flag): State => d[f.id]?.kind ?? "open";

/** Entries of a client that may be marked explained in bulk (#129): flags still open, not high risk, not low confidence. */
export const pickable = (d: Decs, client: ClientId) =>
  D.ENTRIES.filter((e) => e.client === client && e.flags.some((f) => stOf(d, f) === "open") && e.score < HIGH_RISK && e.conf >= D.AI_LOW).map((e) => e.id);


/** Figures for one client, or for all clients when `client` is null. */
export function stats(d: Decs, client: ClientId | null) {
  const es = D.ENTRIES.filter((e) => client === null || e.client === client);
  const fl = D.FLAGS.filter((f) => client === null || f.entry.client === client);
  const finds = fl.filter((f) => stOf(d, f) === "finding");
  const decided = fl.filter((f) => stOf(d, f) !== "open").length;
  // Coverage: share of the journal's entries the rules ran over. Every entry in the population is tested, so this is computed, not assumed.
  const population = D.ENTRIES.filter((e) => client === null || e.client === client).length;
  const tested = es.filter((e) => Array.isArray(e.flags)).length;
  return {
    coverage: population ? (tested / population) * 100 : 0,
    openEntries: es.filter((e) => e.flags.some((f) => stOf(d, f) === "open")).length,
    entries: es.length, value: es.reduce((s, e) => s + e.amount, 0), flags: fl.length, flagged: es.filter((e) => e.flags.length).length,
    decided, open: fl.length - decided, findings: finds.length, cleared: decided - finds.length,
    findingsValue: [...new Set(finds.map((f) => f.entry))].reduce((s, e) => s + e.amount, 0),
  };
}

