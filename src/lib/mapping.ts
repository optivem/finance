// Code mapping (#109): one store for every translation between our standard codes and the codes of each client's
// systems, in both directions. Inbound: their code -> ours when we import. Outbound: ours -> theirs whenever we generate a
// document or posting for another system (SEF e-invoice, POPDV boxes, PPP-PD, a posting into SAP / NAV, the group package,
// the bank payment file). The hub (src/screens/code-mapping/) edits it; every document-generating screen reads it through
// `useMappingBook()` and shows the fields it used with the shared `MappingUsed` panel (src/module-template/MappingUsed.tsx).
// Everything is invented. Also here: the Serbian domestic account <-> IBAN conversion with its mod-97 checks.
import { useEffect, useState } from "react";
import { api, DEMO_RESET_EVENT } from "./api";
import { schemaOf } from "./connectors";

/** The hub column of a connected system (its connector schema id). */
export const schemaOfConn = (system: string) => schemaOf(system);

// ---- Shapes ----
/** Kinds of our standard codes (labels under common mapping.type.<type>). */
export const CODE_TYPES = ["account", "vat", "costCentre", "payType", "wageType", "customer", "bankAccount"] as const;
export type CodeType = (typeof CODE_TYPES)[number];
/** in: their code -> ours on import; out: ours -> theirs on a generated document; both: the same pair both ways. */
export type Dir = "in" | "out" | "both";
export const DIRS: Dir[] = ["in", "out", "both"];
/** A code in the other system and its name there (shown as-is). */
export interface Theirs { code: string; name?: string }
/** How a cell got its value: set up with the client (seed), suggested by the AI (waiting for a person below 80 %), or set by a person. */
export type Rule = "seed" | "ai" | "person";
export interface Cell {
  /** One or more of their codes (one-to-many); empty = cleared, not mapped. */
  theirs: Theirs[];
  dir: Dir;
  rule: Rule;
  /** AI confidence in % and its reason (rule "ai"). */
  conf?: number; why?: "name" | "history";
  /** Mapping version of the entity when the cell was set (the seed is version 1). */
  v: number;
  by?: string; at?: string;
}
/** One of our codes, with its name (Serbian, shown in the script of the display). */
export interface OurRow { type: CodeType; code: string; name: string }
/** A column of the hub: a connected system (schema id of src/screens/connectors/systems, product name as-is) or a document we generate. */
export interface Target { id: string; name: string | null; kind: "system" | "document"; types: CodeType[] }
/** A client of the firm (or a subsidiary of the group-reporting group) with its systems and our codes. */
export interface Entity { id: string; name: string; group?: boolean; targets: Target[]; rows: OurRow[] }
/** A code of theirs seen in the last import that maps to nothing of ours yet (those records wait in the failed imports). */
export interface Unmapped { id: string; entity: string; target: string; type: CodeType; theirs: Theirs; records: number; file: string; suggest?: { ours: string; conf: number; why: "name" | "history" } }
/** A document or posting a mapping was used in: the screen and its reference (number as-is). */
export interface UsedIn { slug: string; ref: string }
export interface MappingData {
  ENTITIES: Entity[];
  /** Seeded cells, key = cellKey(entity, target, type, code). */
  SEED: Record<string, Cell>;
  /** Allowed values per `target|type` (the "expected" list of a message); missing = the codes the entity already uses there. */
  ALLOWED: Record<string, Theirs[]>;
  /** Which of our codes apply to a `target|type` when not all of them do (e.g. only output VAT codes go to SEF). */
  APPLIES: Record<string, string[]>;
  /** Extra codes known in their system per `entity|target|type` (e.g. cost centres Business Central has). */
  CHART: Record<string, Theirs[]>;
  UNMAPPED: Unmapped[];
  /** Records already imported with an inbound cell (a change re-maps them). */
  RECORDS: Record<string, number>;
  USED_IN: Record<string, UsedIn[]>;
}
/** Saved hub state: the cells a person changed (key -> cell). */
export type Decisions = Record<string, Cell>;
export interface Book { data: MappingData; decisions: Decisions }

export const cellKey = (entity: string, target: string, type: CodeType, code: string) => `${entity}|${target}|${type}:${code}`;
export function splitKey(key: string) {
  const [entity, target, rest] = key.split("|");
  const i = rest.indexOf(":");
  return { entity, target, type: rest.slice(0, i) as CodeType, code: rest.slice(i + 1) };
}
/** Address of a cell in the hub (the link a blocked document shows). */
export const hubLink = (entity: string, target?: string, type?: CodeType, code?: string) =>
  `/code-mapping/?client=${encodeURIComponent(entity)}${target ? `&target=${encodeURIComponent(target)}` : ""}${type && code ? `&cell=${encodeURIComponent(`${type}:${code}`)}` : ""}`;

// ---- Reading the book ----
export const entityOf = (b: Book, id: string) => b.data.ENTITIES.find((e) => e.id === id);
/** The cell as it stands: a person's change, else the seed; undefined = never mapped. */
export const cellOf = (b: Book, key: string): Cell | undefined => b.decisions[key] ?? b.data.SEED[key];
export const isMapped = (c: Cell | undefined) => !!c && c.theirs.length > 0;
/** Mapping version of an entity: 1 for the seed, one more for every saved change. */
export function versionOf(b: Book, entity: string): number {
  let v = 1;
  for (const [k, c] of Object.entries(b.decisions)) if (k.startsWith(`${entity}|`) && c.v > v) v = c.v;
  return v;
}
/** Does our code apply to a column at all (wage types never go to SEF)? */
export function applies(b: Book, t: Target, r: OurRow): boolean {
  if (!t.types.includes(r.type)) return false;
  const only = b.data.APPLIES[`${t.id}|${r.type}`];
  return !only || only.includes(r.code);
}
/** What a value in this column may be: the allowed list, else the codes their system is known to have. */
export function expectedOf(b: Book, entity: string, target: string, type: CodeType): Theirs[] {
  const fixed = b.data.ALLOWED[`${target}|${type}`];
  if (fixed) return fixed;
  const out = new Map<string, Theirs>();
  const pre = `${entity}|${target}|${type}:`;
  for (const [k, c] of Object.entries(b.data.SEED)) if (k.startsWith(pre)) c.theirs.forEach((x) => out.set(x.code, x));
  (b.data.CHART[`${entity}|${target}|${type}`] ?? []).forEach((x) => out.set(x.code, x));
  return [...out.values()];
}
/** Our codes of an entity mapped to the same code of theirs (many-to-one), by their code. */
export function manyToOne(b: Book, e: Entity, target: string, type: CodeType): Map<string, string[]> {
  const by = new Map<string, string[]>();
  for (const r of e.rows.filter((x) => x.type === type)) {
    for (const th of cellOf(b, cellKey(e.id, target, type, r.code))?.theirs ?? []) by.set(th.code, [...(by.get(th.code) ?? []), r.code]);
  }
  return new Map([...by].filter(([, v]) => v.length > 1));
}
/** Unmapped codes of the last imports that no cell covers yet. */
export function openUnmapped(b: Book): Unmapped[] {
  return b.data.UNMAPPED.filter((u) => {
    const e = entityOf(b, u.entity);
    return !e?.rows.some((r) => r.type === u.type && cellOf(b, cellKey(u.entity, u.target, u.type, r.code))?.theirs.some((x) => x.code === u.theirs.code));
  });
}

// ---- Outbound: one field of a generated document ----
/** One field a document translated: our value, the value sent (null = no mapping: generation blocked), the rule and the version. */
export interface UsedField {
  key: string; entity: string; target: string; type: CodeType;
  ours: string; oursName?: string;
  sent: Theirs[] | null;
  rule: Rule | null;
  conf?: number; by?: string;
  /** Version of the cell (when it was set) and of the entity's whole mapping at generation time. */
  v: number; version: number;
  /** Allowed values, for the "expected" part of a message. */
  expected: string[];
}
/** Translates one of our codes for a document going to `target`. */
export function resolve(b: Book, entity: string, target: string, type: CodeType, ours: string, oursName?: string): UsedField {
  const key = cellKey(entity, target, type, ours), c = cellOf(b, key);
  const ok = isMapped(c) && c!.dir !== "in";
  return {
    key, entity, target, type, ours, oursName, sent: ok ? c!.theirs : null, rule: ok ? c!.rule : null, conf: c?.conf, by: c?.by,
    v: c?.v ?? 1, version: versionOf(b, entity), expected: expectedOf(b, entity, target, type).map((x) => x.code),
  };
}
export const missingOf = (fields: UsedField[]) => fields.filter((f) => !f.sent);
/** A field's first value sent, or null. */
export const sentCode = (f: UsedField | undefined) => f?.sent?.[0]?.code ?? null;

/** GET /api/code-mapping for the screens that generate documents; reloads after "Reset demo data". null while loading. */
export function useMappingBook(): Book | null {
  const [b, setB] = useState<Book | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => api.codeMapping.get()
      .then((dto) => { if (on) setB({ data: dto.data, decisions: (dto.state?.decisions ?? {}) as Decisions }); })
      .catch(() => { /* the panel stays hidden; generation stays blocked */ });
    void load();
    window.addEventListener(DEMO_RESET_EVENT, load);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, load); };
  }, []);
  return b;
}

// ---- Serbian bank accounts: domestic format <-> IBAN, both with a mod-97 check ----
/** Remainder of a long decimal string divided by 97 (the number is too long for a float). */
export function mod97(digits: string): number {
  let r = 0;
  for (const ch of digits) r = (r * 10 + Number(ch)) % 97;
  return r;
}
const pad2 = (n: number) => String(n).padStart(2, "0");
/** Control number of a domestic account: 98 - (bank + account) * 100 mod 97. */
export const domesticControl = (bank: string, account: string) => pad2(98 - mod97(`${bank}${account}00`));
/** IBAN check digits of a Serbian BBAN: 98 - (BBAN + "RS00" as digits) mod 97. */
export const ibanCheck = (bban: string) => pad2(98 - mod97(`${bban}272800`));

export type AcctErrorCode = "format" | "control" | "country" | "length" | "check";
/** What was seen and what was expected, never just "invalid" (#108). */
export interface AcctError { code: AcctErrorCode; seen: string; expected: string }
export type AcctResult = { ok: true; domestic: string; iban: string } | { ok: false; error: AcctError };
export const DOMESTIC_EXAMPLE = "160-0000000123456-78";

/** "160-0000000123456-78" as the bank prints it; a short account part is padded with zeros to 13 digits. */
export const formatDomestic = (bank: string, account: string, control: string) => `${bank}-${account}-${control}`;
/** The IBAN in groups of four, as on paper. */
export const formatIban = (iban: string) => iban.replace(/(.{4})/g, "$1 ").trim();

function fromDomestic(raw: string): AcctResult {
  const m = /^(\d{3})-?(\d{1,13})-?(\d{2})$/.exec(raw.replace(/\s+/g, ""));
  if (!m) return { ok: false, error: { code: "format", seen: raw.trim(), expected: DOMESTIC_EXAMPLE } };
  const [, bank, acc, ctl] = m;
  const account = acc.padStart(13, "0"), want = domesticControl(bank, account);
  if (ctl !== want) return { ok: false, error: { code: "control", seen: ctl, expected: want } };
  const bban = `${bank}${account}${ctl}`;
  return { ok: true, domestic: formatDomestic(bank, account, ctl), iban: `RS${ibanCheck(bban)}${bban}` };
}
function fromIban(raw: string): AcctResult {
  const s = raw.replace(/\s+/g, "").toUpperCase();
  if (!s.startsWith("RS")) return { ok: false, error: { code: "country", seen: s.slice(0, 2), expected: "RS" } };
  if (s.length !== 22 || !/^RS\d{20}$/.test(s)) return { ok: false, error: { code: "length", seen: String(s.length), expected: "22" } };
  const bban = s.slice(4), want = ibanCheck(bban);
  if (s.slice(2, 4) !== want) return { ok: false, error: { code: "check", seen: s.slice(2, 4), expected: want } };
  const inner = fromDomestic(`${bban.slice(0, 3)}-${bban.slice(3, 16)}-${bban.slice(16)}`);
  return inner.ok ? { ok: true, domestic: inner.domestic, iban: s } : inner;
}
/** Reads an account in either form (starts with letters = IBAN) and returns both forms, or what was seen and expected. */
export const parseAccount = (raw: string): AcctResult => (/^\s*[A-Za-z]/.test(raw) ? fromIban(raw) : fromDomestic(raw));
/** The same account written two ways? */
export function sameAccount(a: string, b: string): boolean {
  const x = parseAccount(a), y = parseAccount(b);
  return x.ok && y.ok && x.iban === y.iban;
}
