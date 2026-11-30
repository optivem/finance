// Connector statuses (#89), shared: the admin page's Connectors tab shows and changes them, the client view's
// "My company" page shows them read-only, and later screens (#93 connector configuration, #99 failed imports) reuse them.
// Everything is scripted: no system is ever reached. Product names are shown as-is; texts live in the admin namespace
// under conn.* (messages and fixes under conn.msg.<code> / conn.fix.<code>).
import type { AnyClientId } from "./clients";

export type ConnStatus = "ok" | "warning" | "error" | "paused";
export type ConnMethod = "api" | "file" | "schedule";
/** `system` is a product name (shown as-is) or a key under conn.sys.* ("bank", "sef"). */
export interface Connection {
  id: string; client: AnyClientId; system: string; method: ConnMethod;
  /** Seeded status; `code` names the message and the suggested fix for a warning or an error. */
  status: ConnStatus; code?: "noRead" | "late" | "onboarding";
  /** Records imported per run (typical), and minutes between runs. */
  records: number; every: number;
  /** Results of "Retry now", one per attempt (the last one repeats). */
  retry?: ("ok" | "error")[];
}
export const TRANSLATED_SYSTEMS = ["bank", "sef"] as const;

/** The demo's clock: seeded runs count back from here. */
export const CONN_NOW = "2026-11-30T09:00:00Z";
const H = 60, D = 24 * 60;

export const CONNECTIONS: Connection[] = [
  { id: "k01", client: "c1", system: "SAP S/4HANA", method: "api", status: "ok", records: 412, every: H },
  { id: "k02", client: "c1", system: "bank", method: "schedule", status: "ok", records: 86, every: D },
  { id: "k03", client: "c1", system: "sef", method: "api", status: "ok", records: 37, every: H },
  { id: "k04", client: "c2", system: "Odoo", method: "api", status: "ok", records: 268, every: H },
  { id: "k05", client: "c2", system: "bank", method: "file", status: "warning", code: "late", records: 54, every: D, retry: ["ok"] },
  { id: "k06", client: "c3", system: "Business Central", method: "api", status: "error", code: "noRead", records: 190, every: H, retry: ["error", "ok"] },
  { id: "k07", client: "c3", system: "Excel / CSV", method: "file", status: "ok", records: 64, every: D },
  { id: "k08", client: "c3", system: "bank", method: "schedule", status: "ok", records: 71, every: D },
  { id: "k09", client: "c4", system: "Pantheon", method: "schedule", status: "ok", records: 122, every: D },
  { id: "k10", client: "c4", system: "sef", method: "api", status: "ok", records: 18, every: H },
  { id: "k11", client: "c5", system: "SAP Business One", method: "api", status: "ok", records: 355, every: H },
  { id: "k12", client: "c5", system: "bank", method: "file", status: "ok", records: 93, every: D },
  { id: "k13", client: "c5", system: "sef", method: "api", status: "ok", records: 41, every: H },
  { id: "k14", client: "c6", system: "Excel / CSV", method: "file", status: "ok", records: 48, every: D },
  { id: "k15", client: "c6", system: "bank", method: "schedule", status: "ok", records: 39, every: D },
  { id: "k16", client: "n1", system: "sef", method: "api", status: "paused", code: "onboarding", records: 0, every: H },
];

export type RunResult = "ok" | "partial" | "error";
export interface Run { at: string; seconds: number; records: number; result: RunResult; retry?: boolean }
/** Saved per connection in the admin state (decision `conn:<id>`): pause flag and the runs started with "Retry now". */
export interface ConnState { paused?: boolean; runs?: Run[] }
export const connKey = (id: string) => `conn:${id}`;

/** The seeded last 10 runs, newest first; deterministic, so every viewer sees the same history. */
export function seededRuns(c: Connection): Run[] {
  const now = Date.parse(CONN_NOW);
  const n = Number(c.id.slice(1));
  return Array.from({ length: 10 }, (_, i) => {
    // A paused connection stopped two days ago; a late one has not run for a day and a half.
    const shift = c.status === "paused" ? 2 * D : c.status === "warning" ? 1.5 * D : 0;
    const at = new Date(now - (shift + i * c.every + ((n * 7) % 13)) * 60000).toISOString();
    const seconds = 8 + ((n * 13 + i * 7) % 40);
    let result: RunResult = "ok";
    if (c.status === "error" && i < 4) result = "error";
    if (c.status === "warning" && i === 0) result = "partial";
    const records = result === "error" ? 0 : Math.max(1, c.records + ((n * 5 + i * 11) % 21) - 10 - (result === "partial" ? Math.round(c.records / 2) : 0));
    return { at, seconds: result === "error" ? 3 : seconds, records, result };
  });
}

export interface ConnView extends Connection { state: ConnStatus; runs: Run[]; lastOk: string | null; next: string | null; lastRecords: number; attempts: number }
/** A connection as it stands now: seeded runs plus retries (newest first), and the pause flag. */
export function connView(c: Connection, st: ConnState | undefined): ConnView {
  // Saved runs may come back with their times revived as Dates: normalise to ISO strings.
  const extra = (st?.runs ?? []).map((r) => ({ ...r, at: new Date(r.at).toISOString() }));
  const runs = [...extra, ...seededRuns(c)].slice(0, 10);
  const last = extra[0];
  let state: ConnStatus = last ? (last.result === "ok" ? "ok" : "error") : c.status === "paused" ? "paused" : c.status;
  if (st?.paused === true) state = "paused";
  if (st?.paused === false && state === "paused") state = last?.result === "error" ? "error" : "ok";
  const lastOk = runs.find((r) => r.result === "ok")?.at ?? null;
  const next = state === "paused" ? null : new Date(Math.max(Date.parse(runs[0].at), Date.parse(CONN_NOW)) + c.every * 60000).toISOString();
  return { ...c, state, runs, lastOk, next, lastRecords: runs[0]?.records ?? 0, attempts: extra.length };
}
/** The scripted result of the next "Retry now". */
export function retryRun(c: Connection, attempts: number): Run {
  const script = c.retry ?? ["ok"];
  const result = script[Math.min(attempts, script.length - 1)];
  return { at: new Date().toISOString(), seconds: result === "ok" ? 12 : 3, records: result === "ok" ? c.records : 0, result, retry: true };
}
/** Failed runs in the 24 hours before the demo clock, plus failed retries (they are always recent). */
export const failedLast24h = (views: ConnView[]) =>
  views.reduce((s, v) => s + v.runs.filter((r) => r.result === "error" && (r.retry || Date.parse(r.at) >= Date.parse(CONN_NOW) - D * 60000)).length, 0);

/** Reads the connector states out of the admin state's decisions. */
export function connStates(decisions: Record<string, unknown> | undefined): Record<string, ConnState> {
  const out: Record<string, ConnState> = {};
  for (const [k, v] of Object.entries(decisions ?? {})) if (k.startsWith("conn:") && typeof v === "object" && v) out[k.slice(5)] = v as ConnState;
  return out;
}
export const connViews = (decisions: Record<string, unknown> | undefined, list: Connection[] = CONNECTIONS) => {
  const st = connStates(decisions);
  return list.map((c) => connView(c, st[c.id]));
};
