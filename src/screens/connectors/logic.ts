// Connector configuration (#93) and sign-in (#110): the pure rules. The connection, its runs and its access live in the
// shared connector store (src/lib/connectors.ts, saved in the admin state); this screen's own state holds the saved
// configuration, the setup checklist ticks and its decision log.
import { CLIENT_IDS, NEW_CLIENT_IDS, clientName, type AnyClientId } from "@/lib/clients";
import { addedId, type Connection } from "@/lib/connectors";
import { FROM_DEFAULT, FROM_MAX, FROM_MIN } from "./data";
import { SCHEDULES, type AuthVariant, type Field, type Schedule, type SystemSchema } from "./types";

export const ALL_CLIENTS: AnyClientId[] = [...CLIENT_IDS, ...NEW_CLIENT_IDS];

export type Values = Record<string, string | string[]>;
export interface Cfg { values: Values; schedule: Schedule; from: string; at: Date }
export interface Ticks { ticks: number[] }
export type Dec = Cfg | Ticks;
export type Action = "saved" | "tested" | "imported" | "renewed" | "setUp" | "ticked" | "unticked";
export type Result = "ok" | "error" | "noAccess";
export interface LogRow { at: Date; id: string; action: Action; by: string; client: AnyClientId; subject: string; result?: Result; changed?: string[]; detail?: string }

export const cfgKey = (client: string, schema: string) => `cfg:${client}:${schema}`;
export const tickKey = (client: string, schema: string, method: string) => `tick:${client}:${schema}:${method}`;
export const logId = (client: string, schema: string) => `${client}:${schema}`;

/** Values of a new configuration: the schema defaults, the connection system's presets, the client's name. */
export function defaultsOf(s: SystemSchema, client: AnyClientId, conn?: Connection): Values {
  const v: Values = {};
  for (const f of s.fields) v[f.id] = f.default === "@client" ? clientName(client) : Array.isArray(f.default) ? [...f.default] : f.default;
  return { ...v, ...(conn ? s.presets?.[conn.system] : undefined) };
}
/** The schedule closest to a connection's minutes between runs. */
export const scheduleOf = (every?: number): Schedule => {
  if (every === undefined) return "daily";
  if (every <= 0) return "manual";
  return every < 30 ? "realtime" : every < 360 ? "hourly" : "daily";
};
export const startCfg = (s: SystemSchema, client: AnyClientId, conn: Connection | undefined, every: number | undefined): Omit<Cfg, "at"> =>
  ({ values: defaultsOf(s, client, conn), schedule: scheduleOf(conn ? every : undefined), from: FROM_DEFAULT });

/** The sign-in variant that applies to the form's current values. */
export function authOf(s: SystemSchema, values: Values): AuthVariant {
  return s.auth.find((a) => a.when && a.when.values.includes(String(values[a.when.field]))) ?? s.auth.find((a) => !a.when) ?? s.auth[0];
}

/** One problem with a field: which field, the value seen and what was expected (#108). */
export type Problem = { field: string; kind: "pattern"; seen: string; example: string } | { field: string; kind: "multi"; seen: number } | { field: "from"; kind: "from"; seen: string };
export function problems(s: SystemSchema, values: Values, from: string): Problem[] {
  const out: Problem[] = [];
  for (const f of s.fields) {
    const v = values[f.id];
    if (f.kind === "text" && f.pattern && !new RegExp(f.pattern).test(String(v ?? "").trim())) out.push({ field: f.id, kind: "pattern", seen: String(v ?? ""), example: f.example ?? "" });
    if (f.kind === "multi" && (!Array.isArray(v) || v.length === 0)) out.push({ field: f.id, kind: "multi", seen: 0 });
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(from) || from < FROM_MIN || from > FROM_MAX) out.push({ field: "from", kind: "from", seen: from });
  return out;
}

/** Field ids whose value changed between two configurations (plus schedule and from). */
export function changedFields(a: Omit<Cfg, "at">, b: Omit<Cfg, "at">, fields: Field[]): string[] {
  const out = fields.filter((f) => JSON.stringify(a.values[f.id]) !== JSON.stringify(b.values[f.id])).map((f) => f.id);
  if (a.schedule !== b.schedule) out.push("schedule");
  if (a.from !== b.from) out.push("from");
  return out;
}

/** A connection the catalog creates for a client that had none (fresh: no runs, access missing until set up). */
export const newConnection = (s: SystemSchema, client: AnyClientId, schedule: Schedule): Connection =>
  ({ id: addedId(client, s.id), client, system: s.system, method: s.how[0], status: "ok", records: 60, every: SCHEDULES[schedule], fresh: true });

/** Distinct clients that use a schema, from the connection list. */
export const clientsUsing = (schema: string, list: Connection[], schemaOf: (sys: string) => string) =>
  [...new Set(list.filter((c) => schemaOf(c.system) === schema).map((c) => c.client))];

/** Splits a translated text at [1], [2], ... so technical names stay as-is (never transliterated). */
export function splitNames(text: string): (string | number)[] {
  return text.split(/\[(\d)\]/).map((p, i) => (i % 2 ? Number(p) - 1 : p));
}
