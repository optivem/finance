// Code mapping hub (#109): the rules, kept pure. The store's reading helpers (cellOf, resolve, versionOf, the IBAN check)
// live in src/lib/mapping.ts because every document-generating screen uses them too.
import {
  applies, cellKey, cellOf, expectedOf, isMapped, parseAccount, versionOf, type Book, type Cell, type CodeType, type Dir, type Entity, type OurRow, type Target, type Theirs,
} from "@/lib/mapping";
import { CONFIRM_BELOW } from "./data";

export type LogAction = "mapped" | "changed" | "confirmed" | "cleared";
/** One change in the decision log: the cell, its value before and after (codes joined), the version it made and the records it re-mapped. */
export interface LogRow { at: Date; id: string; action: LogAction; from: string; to: string; dir: Dir; v: number; records: number; by: string }

/** The state of one cell of the matrix. */
export type CellState = "na" | "gap" | "waiting" | "ok";
export function stateOf(b: Book, e: Entity, t: Target, r: OurRow): CellState {
  if (!applies(b, t, r)) return "na";
  const c = cellOf(b, cellKey(e.id, t.id, r.type, r.code));
  if (!isMapped(c)) return "gap";
  return c!.rule === "ai" && (c!.conf ?? 0) < CONFIRM_BELOW ? "waiting" : "ok";
}

export interface Filters { target: string; type: CodeType | ""; dir: Dir | ""; open: boolean }
/** Rows of an entity under the filters; `open` keeps rows with a gap or a suggestion waiting in a shown column. */
export function shownRows(b: Book, e: Entity, f: Filters): OurRow[] {
  const cols = e.targets.filter((t) => !f.target || t.id === f.target);
  return e.rows.filter((r) => {
    if (f.type && r.type !== f.type) return false;
    const states = cols.map((t) => ({ t, s: stateOf(b, e, t, r) })).filter((x) => x.s !== "na");
    if (!states.length) return false;
    if (f.dir && !states.some((x) => cellOf(b, cellKey(e.id, x.t.id, r.type, r.code))?.dir === f.dir)) return false;
    return !f.open || states.some((x) => x.s === "gap" || x.s === "waiting");
  });
}
export function counts(b: Book, e: Entity) {
  let ok = 0, gap = 0, waiting = 0;
  for (const r of e.rows) for (const t of e.targets) {
    const s = stateOf(b, e, t, r);
    if (s === "ok") ok++; else if (s === "gap") gap++; else if (s === "waiting") waiting++;
  }
  return { rows: e.rows.length, ok, gap, waiting };
}

/** What a value must look like in a column, checked before saving: the value seen and what was expected (#108). */
export type EditProblem = { code: "empty" | "notAllowed" | "pib" | "account"; seen: string; expected: string };
/** Reads the editor's text ("S" or "3a, 8e": one-to-many) into codes, or the first problem. */
export function parseCodes(b: Book, entity: string, target: string, type: CodeType, raw: string): { theirs: Theirs[] } | { problem: EditProblem } {
  const parts = raw.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const allowed = expectedOf(b, entity, target, type), fixed = b.data.ALLOWED[`${target}|${type}`];
  const list = allowed.map((x) => x.code).join(", ");
  if (!parts.length) return { problem: { code: "empty", seen: "", expected: list } };
  const out: Theirs[] = [];
  for (const p of parts) {
    if (type === "bankAccount") {
      const a = parseAccount(p);
      if (!a.ok) return { problem: { code: "account", seen: p, expected: `${a.error.code}:${a.error.seen}:${a.error.expected}` } };
      out.push({ code: a.iban });
      continue;
    }
    if (type === "customer" && target === "sef" && !/^\d{9}$/.test(p)) return { problem: { code: "pib", seen: p, expected: "100000000" } };
    if (fixed) {
      const hit = fixed.find((x) => x.code.toLowerCase() === p.toLowerCase());
      if (!hit) return { problem: { code: "notAllowed", seen: p, expected: list } };
      out.push(hit);
      continue;
    }
    out.push(allowed.find((x) => x.code === p) ?? { code: p });
  }
  return { theirs: out };
}

/** The cell after a person's change, with the next version of the entity's mapping. */
export function nextCell(b: Book, entity: string, theirs: Theirs[], dir: Dir, by: string): Cell {
  return { theirs, dir, rule: "person", v: versionOf(b, entity) + 1, by, at: new Date().toISOString() };
}
export const codesText = (c: Cell | undefined) => (c?.theirs ?? []).map((x) => x.code).join(", ");
/** Adds one of their codes to a cell (an unmapped import code mapped to ours): an outbound-only cell becomes both ways. */
export function withInbound(prev: Cell | undefined, th: Theirs): { theirs: Theirs[]; dir: Dir } {
  if (!prev || !prev.theirs.length) return { theirs: [th], dir: "in" };
  return { theirs: prev.theirs.some((x) => x.code === th.code) ? prev.theirs : [...prev.theirs, th], dir: prev.dir === "out" ? "both" : prev.dir };
}
