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
  status: ConnStatus; code?: "noRead" | "late" | "onboarding" | "accessMissing" | "accessExpired" | "accessSoon" | "failedRecords";
  /** Records imported per run (typical), and minutes between runs. */
  records: number; every: number;
  /** Results of "Retry now", one per attempt (the last one repeats). */
  retry?: ("ok" | "error")[];
  /** Not run yet (#93/#110): no seeded history; the first run comes from the connector configuration. */
  fresh?: boolean;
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
  // #110: a new client's NAV 2016 server whose web services are not published yet, so its access is missing.
  { id: "k17", client: "n2", system: "Dynamics NAV", method: "api", status: "ok", records: 140, every: D, fresh: true },
];

export type RunResult = "ok" | "partial" | "error";
export interface Run { at: string; seconds: number; records: number; result: RunResult; retry?: boolean }
/** Saved per connection in the admin state (decision `conn:<id>`): pause flag and the runs started with "Retry now". */
export interface ConnState {
  paused?: boolean; runs?: Run[];
  /** #93: minutes between runs set in the connector configuration (0 = manual only). */
  every?: number;
  /** #110: the access expiry after "Renew" or a first setup (ISO day; never a secret). */
  access?: { expires: string; at: string };
}
export const connKey = (id: string) => `conn:${id}`;

/** The seeded last 10 runs, newest first; deterministic, so every viewer sees the same history. */
export function seededRuns(c: Connection): Run[] {
  const now = Date.parse(CONN_NOW);
  const n = Number(c.id.slice(1)) || 0;
  if (c.fresh) return [];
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

export interface ConnView extends Connection { state: ConnStatus; runs: Run[]; lastOk: string | null; next: string | null; lastRecords: number; attempts: number; access: Access; /** #99: failed records still waiting (records, not reasons). */ failed: number }
/** A connection as it stands now: seeded runs plus retries (newest first), and the pause flag. */
export function connView(c: Connection, st: ConnState | undefined, failed = 0): ConnView {
  // Saved runs may come back with their times revived as Dates: normalise to ISO strings.
  const extra = (st?.runs ?? []).map((r) => ({ ...r, at: new Date(r.at).toISOString() }));
  const runs = [...extra, ...seededRuns(c)].slice(0, 10);
  const last = extra[0];
  let state: ConnStatus = last ? (last.result === "ok" ? "ok" : "error") : c.status === "paused" ? "paused" : c.status;
  if (st?.paused === true) state = "paused";
  if (st?.paused === false && state === "paused") state = last?.result === "error" ? "error" : "ok";
  // #110: access feeds the health: missing or expired access is an error, access about to expire a warning.
  const access = accessOf(c, st);
  if (state !== "paused" && (access.state === "missing" || access.state === "expired")) state = "error";
  else if (state === "ok" && access.state === "soon") state = "warning";
  // #99: records that failed to import and are not replayed yet turn an otherwise healthy connection into a warning.
  if (state === "ok" && failed > 0) state = "warning";
  const lastOk = runs.find((r) => r.result === "ok")?.at ?? null;
  const every = st?.every ?? c.every;
  const from = runs[0] ? Date.parse(runs[0].at) : 0;
  const next = state === "paused" || every <= 0 ? null : new Date(Math.max(from, Date.parse(CONN_NOW)) + every * 60000).toISOString();
  const code = c.code ?? (access.state === "missing" ? "accessMissing" : access.state === "expired" ? "accessExpired" : access.state === "soon" ? "accessSoon" : failed > 0 ? "failedRecords" : undefined);
  return { ...c, code, every, state, runs, lastOk, next, lastRecords: runs[0]?.records ?? 0, attempts: extra.length, access, failed };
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
  const open = openFailedByConn(decisions);
  return [...list, ...addedConnections(decisions)].map((c) => connView(c, st[c.id], open[c.id] ?? 0));
};

// ---- Connector configuration (#93) and sign-in (#110) ----
// The configuration screen (src/screens/connectors/) has one schema per system type; these helpers tie a connection here to it.

/** The schema id (src/screens/connectors/systems/<id>.ts) of a connection's system. */
const SCHEMA_OF: Record<string, string> = {
  "SAP S/4HANA": "sap-s4", "SAP ECC": "sap-s4", "SAP Business One": "sap-b1", "Business Central": "dynamics", "Dynamics NAV": "dynamics",
  Odoo: "odoo", Pantheon: "pantheon", BMD: "bmd", RZL: "rzl", DATEV: "datev", bank: "bank", sef: "sef", "Excel / CSV": "excel", payroll: "payroll",
};
export const schemaOf = (system: string): string => SCHEMA_OF[system] ?? "excel";
/** Address of a connection's configuration: /connectors/<client>/<schema>/ (the catalog is /connectors/). */
export const configPath = (client: string, system: string) => `/connectors/${client}/${schemaOf(system)}/`;
/** The client's connection for a schema, if it has one. */
export const connectionFor = (client: string, schema: string, list: Connection[] = CONNECTIONS) => list.find((c) => c.client === client && schemaOf(c.system) === schema);
/** A connection made from the catalog for a client that had none (saved as `conn:<id>` like the others, with `added`). */
export const addedId = (client: string, schema: string) => `x-${client}-${schema}`;

/** #110 access status of a connection: valid, expires soon (30 days or less), expired, missing; `file` = drop folder, no token. */
export type AccessState = "valid" | "soon" | "expired" | "missing";
export interface Access { state: AccessState; /** ISO day, null for a file channel or missing access. */ expires: string | null; days: number | null; token: boolean }
export const SOON_DAYS = 30;
/** Made-up expiry per connection (ISO day); `null` = not set up (missing). Not listed: an API token valid for some months, a file channel has none. */
export const ACCESS_EXPIRY: Record<string, string | null> = {
  k06: "2026-12-09", // Hotel Obala's Business Central secret expires in 9 days
  k17: null, // Pekara Klas: NAV web service not published yet
};
const DAY = 86400000;
export function accessOf(c: Connection, st?: ConnState): Access {
  const token = c.method === "api";
  const n = Number(c.id.replace(/\D/g, "")) || 7;
  // Listed with null, or added from the catalog and not set up yet: missing until "Set up access".
  const unset = (c.id in ACCESS_EXPIRY && ACCESS_EXPIRY[c.id] === null) || !!c.fresh;
  const seeded = c.id in ACCESS_EXPIRY ? ACCESS_EXPIRY[c.id] : unset ? null : new Date(Date.parse(CONN_NOW) + (90 + ((n * 37) % 200)) * DAY).toISOString().slice(0, 10);
  const expires = st?.access?.expires ?? seeded;
  if (!token) return { state: unset && !st?.access ? "missing" : "valid", expires: null, days: null, token };
  if (!expires) return { state: "missing", expires: null, days: null, token };
  const days = Math.ceil((Date.parse(`${expires}T00:00:00Z`) - Date.parse(CONN_NOW)) / DAY);
  return { state: days < 0 ? "expired" : days <= SOON_DAYS ? "soon" : "valid", expires, days, token };
}
/** Scripted "Renew": a new secret valid for 12 months from the demo clock (only the expiry is kept, never the secret). */
export const renewedAccess = (): NonNullable<ConnState["access"]> => ({ expires: new Date(Date.parse(CONN_NOW) + 365 * DAY).toISOString().slice(0, 10), at: new Date().toISOString() });

/** Connections added from the catalog, kept in the admin state's decisions under `connAdd:<id>`. */
export const ADD_PREFIX = "connAdd:";
export function addedConnections(decisions: Record<string, unknown> | undefined): Connection[] {
  return Object.entries(decisions ?? {}).filter(([k, v]) => k.startsWith(ADD_PREFIX) && typeof v === "object" && v).map(([, v]) => v as Connection);
}

// ---- Failed imports (#99) ----
// Records that did not fit: each has the reason in plain words, a proposed fix and Replay. One store for the admin page's
// "Failed records" tab and the per-connector view (src/screens/connectors/). A record's state is kept in the admin state's
// decisions under `fail:<id>`; texts live in the connectors namespace under fail.* (names and values are shown as-is).
export type FailKind = "account" | "vat" | "payType" | "supplier" | "bankFormat" | "excelDate" | "excelAmount";
export interface FailedRecord {
  id: string; /** The connection (k01 ...). */ conn: string; kind: FailKind;
  /** When the import failed (ISO). */ at: string;
  /** Records waiting behind this reason (the hub's count for a mapping problem). */ count: number;
  /** Their document or row, as the system names it (shown as-is). */ ref: string;
  /** The value seen, and what was expected (shown as-is); a mapping problem has neither, it has `map`. */ seen: string; expected?: string;
  /** A mapping problem: the code of theirs that maps to nothing (the hub cell: entity, column, type, code). */
  map?: { entity: string; target: string; type: "account" | "vat" | "payType"; code: string };
}
export const FAILED: FailedRecord[] = [
  { id: "f01", conn: "k01", kind: "account", at: "2026-11-30T08:00:00Z", count: 38, ref: "SAP S/4HANA · FI 2026-11-30 08:00", seen: "113150", map: { entity: "c1", target: "sap-s4", type: "account", code: "113150" } },
  { id: "f02", conn: "k11", kind: "vat", at: "2026-11-30T07:00:00Z", count: 5, ref: "SAP Business One · OINV 2026-11-30 07:00", seen: "X0", map: { entity: "c5", target: "sap-b1", type: "vat", code: "X0" } },
  { id: "f03", conn: "k04", kind: "account", at: "2026-11-30T06:00:00Z", count: 22, ref: "Odoo · account.move 2026-11-30 06:00", seen: "433000", map: { entity: "c2", target: "odoo", type: "account", code: "433000" } },
  { id: "f04", conn: "k08", kind: "payType", at: "2026-11-29T21:00:00Z", count: 7, ref: "izvod-205-2026-11-29.xml", seen: "289", map: { entity: "c3", target: "bank", type: "payType", code: "289" } },
  { id: "f05", conn: "k03", kind: "supplier", at: "2026-11-30T08:30:00Z", count: 1, ref: "SEF 2026-1187", seen: "109876543" },
  { id: "f06", conn: "k02", kind: "bankFormat", at: "2026-11-30T06:15:00Z", count: 1, ref: "izvod-101-2026-11-29.csv · line 14", seen: "29/11/26", expected: "29.11.2026" },
  { id: "f07", conn: "k07", kind: "excelDate", at: "2026-11-29T18:00:00Z", count: 1, ref: "fakture-novembar.xlsx · row 23", seen: "", expected: "30.11.2026" },
  { id: "f08", conn: "k14", kind: "excelDate", at: "2026-11-29T17:40:00Z", count: 1, ref: "troskovi-2026.xlsx · row 8", seen: "31.11.2026", expected: "30.11.2026" },
];
/** Saved per record (decision `fail:<id>`): the fix was applied (kinds that are not a mapping), replays tried, and when it was replayed OK. */
export interface FailState { fixed?: boolean; tries?: number; done?: string }
export const failKey = (id: string) => `fail:${id}`;
export function failStates(decisions: Record<string, unknown> | undefined): Record<string, FailState> {
  const out: Record<string, FailState> = {};
  for (const [k, v] of Object.entries(decisions ?? {})) if (k.startsWith("fail:") && typeof v === "object" && v) out[k.slice(5)] = v as FailState;
  return out;
}
/** Records waiting per connection (a replayed record no longer counts). */
export function openFailedByConn(decisions: Record<string, unknown> | undefined): Record<string, number> {
  const st = failStates(decisions), out: Record<string, number> = {};
  for (const f of FAILED) if (!st[f.id]?.done) out[f.conn] = (out[f.conn] ?? 0) + f.count;
  return out;
}
export const failedFor = (conn: string) => FAILED.filter((f) => f.conn === conn);
export const failedOfClient = (client: string, list: Connection[] = CONNECTIONS) => FAILED.filter((f) => list.find((c) => c.id === f.conn)?.client === client);

// ---- SEF outage (#100) ----
/** The "SEF outage" switch of the admin page (decision `sefOutage`): while on, outgoing invoices queue instead of being sent. */
export const OUTAGE_KEY = "sefOutage";
export const sefOutageOn = (decisions: Record<string, unknown> | undefined) => (decisions?.[OUTAGE_KEY] as { on?: boolean } | undefined)?.on === true;
/** Invoices per request SEF accepts when the queue is sent later (a made-up limit; real limits differ). */
export const SEF_BATCH = 2;
