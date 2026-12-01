// Connector configuration (#93) and sign-in (#110): the shape of one system type's schema. One file per system type in
// systems/*.ts; adding a system is adding one file (data.ts finds them, like the country packs). All values are made up:
// no real host, tenant or key, and nothing connects anywhere. Technical names (OData API, MT940, Entra ID) are shown as-is.
import type { ConnMethod } from "@/lib/connectors";

/** Catalog group of a system. */
export type Group = "erp" | "bank" | "einv" | "payroll" | "file";
export const GROUPS: Group[] = ["erp", "bank", "einv", "payroll", "file"];

/** Fields render from the schema: text, a select or a multi-select (objects to read). */
export interface Field {
  id: string;
  kind: "text" | "select" | "multi";
  /** Choices. With `tr` they are keys translated under opt.<value>; otherwise technical names shown as-is. */
  options?: string[];
  tr?: boolean;
  /** Product name put before a translated choice, kept as-is (e.g. "Business Central · on-premises"). */
  prefix?: Record<string, string>;
  /** Value of a new configuration; "@client" = the client's name. */
  default: string | string[];
  /** Text rule (a regular expression) and an example that is shown in the message when the value does not fit. */
  pattern?: string;
  example?: string;
}

/** One line of the field mapping preview: their field (as-is) → our standard field (std.<ours>) with a made-up sample. */
export interface MapRow { theirs: string; ours: string; sample: string }

/** How a connection signs in (#110). Texts under auth.<method>.*; `[1]`, `[2]` in them are replaced by `names` (kept as-is). */
export type AuthMethod = "bcOnline" | "bcOnPrem" | "nav" | "sapOauth" | "sapRfc" | "sapB1" | "apiKey" | "sefKey" | "bankConsent" | "file";
export interface AuthVariant {
  method: AuthMethod;
  /** Applies when the form's field has one of these values (the first variant without `when` is the fallback). */
  when?: { field: string; values: string[] };
  /** Technical names put into the texts at [1], [2], ... */
  names: string[];
  /** Made-up identifiers shown as-is (label key under authV.<key>). Never a secret. */
  values: [string, string][];
  /** Number of setup steps "what your IT does once" (texts under auth.<method>.steps). */
  steps: number;
  /** A token or key with an expiry (false: a file channel, access to a drop folder only). */
  token: boolean;
}

export interface SystemSchema {
  /** Schema id = file name = the last part of /connectors/<client>/<id>/. */
  id: string;
  /** Product name shown as-is; null = translated under sys.<id>. */
  name: string | null;
  /** The `system` a new connection gets in the connector store (src/lib/connectors.ts). */
  system: string;
  group: Group;
  /** How it connects (the catalog chips and the admin page's "how"). */
  how: ConnMethod[];
  /** Countries where it is common (shown as-is), for the catalog. */
  where?: string;
  fields: Field[];
  /** Field values that differ per connection system (e.g. Dynamics NAV starts on the NAV environment). */
  presets?: Record<string, Record<string, string | string[]>>;
  mapping: MapRow[];
  auth: AuthVariant[];
}

/** Schedules of the common part, in minutes between runs (0 = manual only). */
export const SCHEDULES = { realtime: 5, hourly: 60, daily: 1440, manual: 0 } as const;
export type Schedule = keyof typeof SCHEDULES;
