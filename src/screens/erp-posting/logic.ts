// ERP posting (#97), kept pure: the target system per client (from the connector store), the posting as the client's
// system receives it (our konto -> their G/L account, our cost centre -> theirs), the four-eyes check against the
// permissions matrix, and the scripted reply of a post. Nothing is ever sent: every reply and document number is made up.
import type { ErpDto } from "@/lib/contracts";
import { connViews, schemaOf, type ConnView } from "@/lib/connectors";
import type { ClientId } from "@/lib/clients";
import { limitOf, may, type Matrix, type ModuleId, type PermRole } from "@/lib/permissions";
import type { Entry, Theirs } from "./data";

/** The screen's reference data from GET /api/erp-posting; bound before rendering, read by the helpers below. */
export let D: ErpDto["data"];
export const bindData = (d: ErpDto["data"]) => { D = d; };

// ---- Target system per client (read from the connector store) ----
/** Connector schemas that are an ERP we can post into; any other client (Excel / CSV only) gets a posting file instead. */
const ERP_SCHEMAS = new Set(["sap-s4", "sap-b1", "dynamics", "odoo", "pantheon", "bmd", "rzl", "datev"]);
export interface Target { client: ClientId; /** Product name as in connectors.ts; null = no write-back, export a file. */ system: string | null; conn: ConnView | null; file: ConnView | null }
export function targetOf(client: ClientId, adminDecisions: Record<string, unknown> | undefined): Target {
  const views = connViews(adminDecisions).filter((v) => v.client === client);
  const erp = views.find((v) => ERP_SCHEMAS.has(schemaOf(v.system))) ?? null;
  const file = views.find((v) => schemaOf(v.system) === "excel") ?? null;
  return { client, system: erp?.system ?? null, conn: erp, file };
}

// ---- Status of an entry ----
export type Status = "pending" | "approved" | "rejected" | "posted" | "failed" | "asked" | "exported";
export type ErrCode = "closedPeriod" | "unknownCostCentre";
/** Saved per entry (decision key = entry id). */
export interface Dec {
  status: Status;
  /** Who approved / rejected it. */
  by?: string;
  /** Reason for a rejection. */
  text?: string;
  /** Document number in the client's system once posted (or the file name once exported). */
  doc?: string;
  /** Posting date when it was moved to the open period. */
  date?: string;
  error?: ErrCode;
  /** Post attempts so far (the first post and every retry). */
  tries?: number;
  /** Their cost centre chosen to fix an unknown one of ours. */
  cc?: { ours: string; theirs: string };
  /** The client was asked to reopen the closed period. */
  asked?: boolean;
  /** #109: the mapping used when it was posted or exported (kept, so the document can be explained after the mapping changes). */
  map?: import("@/lib/mapping").UsedField[];
}
export type Decs = Record<string, Dec>;
export type LogAction = "approved" | "rejected" | "refused" | "posted" | "failed" | "mapped" | "moved" | "asked" | "exported" | "undone";
export type Why = "own" | "role" | "limit" | "post";
export interface LogRow {
  at: Date; id: string; action: LogAction; by: string;
  text?: string; doc?: string; error?: ErrCode; retry?: boolean; why?: Why; limit?: number | null; cc?: string; period?: string;
  /** For a refusal: the role that tried. */
  role?: PermRole;
}

/** An entry's decision as it stands: the saved one, else the seeded starting point. */
export function decOf(e: Entry, decs: Decs): Dec {
  const d = decs[e.id];
  if (d) return d;
  if (e.seed === "approved") return { status: "approved", by: e.approvedBy };
  if (e.seed === "posted") return { status: "posted", by: e.approvedBy, doc: e.doc, tries: 1 };
  return { status: "pending" };
}
export const total = (e: Entry) => e.lines.filter((l) => l.side === "d").reduce((s, l) => s + l.amount, 0);
export const dateOf = (e: Entry, d: Dec) => d.date ?? e.date;

// ---- The posting as their system receives it (kept as data: #109 shows it as "Mapping used") ----
export interface CcMap { ours: string; oursName: string; theirs: string; theirsName: string | null; known: boolean; fixed: boolean }
export interface PostingLine { konto: string; kontoName: string; gl: Theirs | null; cc: CcMap | null; debit: number; credit: number }
/** One field the posting maps from our code to theirs: an account or a cost centre. */
export interface MapField { kind: "account" | "costCentre"; ours: string; oursName: string; theirs: string | null; theirsName: string | null; fixed: boolean }

// ---- #109: the code mapping hub is the one store of these maps; GL_MAP / CC_MAP are its seed ----
/** The hub's outbound value for one of our codes: a code, null (removed there: not mapped), or undefined (hub not loaded: the seed). */
export type HubLookup = (client: ClientId, type: "account" | "costCentre", ours: string) => Theirs | null | undefined;
let HUB: HubLookup = () => undefined;
export const bindHub = (f: HubLookup) => { HUB = f; };
const hubGl = (client: ClientId, konto: string): Theirs | null => { const h = HUB(client, "account", konto); return h === undefined ? D.GL_MAP[client][konto] ?? null : h; };
const hubCc = (client: ClientId, ours: string): string | undefined => { const h = HUB(client, "costCentre", ours); return h === undefined ? D.CC_MAP[client]?.[ours] : h?.code; };

export function ccOf(client: ClientId, ours: string, d: Dec): CcMap {
  const list = D.THEIR_CC[client];
  const over = d.cc?.ours === ours ? d.cc.theirs : undefined;
  const fixed = !!over && hubCc(client, ours) !== over;
  const theirs = over ?? hubCc(client, ours) ?? ours;
  const hit = list?.find((c) => c.code === theirs) ?? null;
  return { ours, oursName: D.OUR_CC[client]?.[ours] ?? ours, theirs, theirsName: hit?.name ?? null, known: !list || !!hit, fixed };
}
export function linesOf(e: Entry, d: Dec): PostingLine[] {
  return e.lines.map((l) => ({
    konto: l.konto, kontoName: D.KONTO[l.konto] ?? l.konto, gl: hubGl(e.client, l.konto),
    cc: l.cc ? ccOf(e.client, l.cc, d) : null,
    debit: l.side === "d" ? l.amount : 0, credit: l.side === "c" ? l.amount : 0,
  }));
}
/** The distinct field mappings used by a posting (accounts, then cost centres). */
export function mappingOf(e: Entry, d: Dec): MapField[] {
  const out: MapField[] = [], seen = new Set<string>();
  for (const l of linesOf(e, d)) {
    if (!seen.has(`a:${l.konto}`)) { seen.add(`a:${l.konto}`); out.push({ kind: "account", ours: l.konto, oursName: l.kontoName, theirs: l.gl?.code ?? null, theirsName: l.gl?.name ?? null, fixed: false }); }
  }
  for (const l of linesOf(e, d)) {
    if (l.cc && !seen.has(`c:${l.cc.ours}`)) { seen.add(`c:${l.cc.ours}`); out.push({ kind: "costCentre", ours: l.cc.ours, oursName: l.cc.oursName, theirs: l.cc.theirs, theirsName: l.cc.theirsName, fixed: l.cc.fixed }); }
  }
  return out;
}
/** Our cost centre of the entry that the client's system does not know (null when all are known). */
export const unknownCc = (e: Entry, d: Dec) => linesOf(e, d).find((l) => l.cc && !l.cc.known)?.cc ?? null;

// ---- Four-eyes and rights (src/lib/permissions.ts) ----
/** Journal entries are bookkeeping; a payroll entry is approved under payroll, with that cell's limit. */
export const moduleOf = (e: Entry): ModuleId => (e.kind === "payroll" ? "payroll" : "bookkeeping");
export type Check = { ok: true } | { ok: false; why: Why; limit?: number | null };
export function canApprove(m: Matrix, role: PermRole, person: string, e: Entry): Check {
  const mod = moduleOf(e);
  if (person === e.preparedBy) return { ok: false, why: "own" };
  if (!may(m, role, mod, "approve")) return { ok: false, why: "role" };
  if (!may(m, role, mod, "approve", total(e))) return { ok: false, why: "limit", limit: limitOf(m[role][mod]) };
  return { ok: true };
}
/** Posting an approved entry is preparing work in the client's books: edit or approve rights on the module. */
export function canPost(m: Matrix, role: PermRole, e: Entry): Check {
  const mod = moduleOf(e);
  return may(m, role, mod, "edit") || may(m, role, mod, "approve") ? { ok: true } : { ok: false, why: "post" };
}

// ---- Document numbers and periods in each system's own style (as in src/mocks/lineage.ts) ----
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pad = (n: number, w: number) => String(n).padStart(w, "0");
/** A made-up journal document number in the system's own format. */
export function docNumber(system: string, seed: string): string {
  const h = hash(seed), n5 = pad(h % 100000, 5);
  switch (system) {
    case "SAP S/4HANA": return `51000${n5}`;
    case "SAP Business One": return String(100000 + (h % 900000));
    case "Odoo": return `MISC/2026/${n5}`;
    case "Business Central": case "Dynamics NAV": return `GJNL-${pad(10000 + (h % 90000), 5)}`;
    case "Pantheon": return `26-900-${pad(h % 1000000, 6)}`;
    default: return `JE-${n5}`;
  }
}
/** The posting period as the system shows it: SAP fiscal period "011/2026", the others "11/2026". */
export function periodOf(system: string | null, iso: string): string {
  const [y, mo] = iso.split("-");
  return system?.startsWith("SAP") ? `${pad(Number(mo), 3)}/${y}` : `${mo}/${y}`;
}
/** The posting file an Excel / CSV client imports itself. */
export const fileNameOf = (e: Entry) => `knjizenja-${e.client}-${e.id}-2026-11.csv`;

// ---- The scripted post ----
export interface PostResult { next: Dec; row: Omit<LogRow, "at" | "by"> }
/**
 * Posts (or retries) an approved entry. Scripted replies: a period before the open one is refused unless the client
 * reopened it (after "Ask the client to reopen"); an unknown cost centre is refused until it is mapped; else posted.
 */
export function post(e: Entry, d: Dec, t: Target): PostResult {
  const tries = (d.tries ?? 0) + 1, retry = tries > 1;
  const date = dateOf(e, d);
  if (!t.system) {
    return { next: { ...d, status: "exported", tries, doc: fileNameOf(e), error: undefined }, row: { id: e.id, action: "exported", doc: fileNameOf(e), retry } };
  }
  const period = periodOf(t.system, date);
  if (e.outcome === "closedPeriod" && date.slice(0, 7) < D.OPEN_FROM && !d.asked) {
    return { next: { ...d, status: "failed", tries, error: "closedPeriod" }, row: { id: e.id, action: "failed", error: "closedPeriod", retry, period } };
  }
  if (e.outcome === "unknownCostCentre" && unknownCc(e, d)) {
    return { next: { ...d, status: "failed", tries, error: "unknownCostCentre" }, row: { id: e.id, action: "failed", error: "unknownCostCentre", retry, cc: unknownCc(e, d)!.theirs } };
  }
  const doc = docNumber(t.system, `${e.id}|${tries}|${date}`);
  return { next: { ...d, status: "posted", tries, doc, error: undefined }, row: { id: e.id, action: "posted", doc, retry, period } };
}

export function kpis(entries: Entry[], decs: Decs) {
  const st = entries.map((e) => decOf(e, decs).status);
  const n = (...s: Status[]) => st.filter((x) => s.includes(x)).length;
  return { pending: n("pending"), ready: n("approved", "asked"), failed: n("failed"), done: n("posted", "exported"), total: entries.length };
}

/** Validation of the reason for rejecting an entry: the length seen and the minimum expected. */
export const reasonError = (text: string, min: number): { len: number; min: number } | null => (text.trim().length < min ? { len: text.trim().length, min } : null);
