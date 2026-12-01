// Bank reconciliation rules: the balance strip, the time-saved sums and small helpers the steps share. Pure; the screen only formats.
import type { AiItem } from "./data";

const sum = (xs: readonly { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);

/** Translation key of a suggestion: added sample rows ("s…") share one text. */
export const textKey = (id: string) => (id.startsWith("s") ? "sample" : id);

/** Saved state from before the match rows (#117) has items without ref / date / ledger: take those from the seed. */
export const withSeed = (seed: readonly AiItem[], a: AiItem): AiItem => ({ ...seed.find((x) => x.id === a.id), ...a });

/** A copy of the set with `id` added or removed. */
export function toggled(s: ReadonlySet<string>, id: string): Set<string> {
  const n = new Set(s);
  if (n.has(id)) n.delete(id); else n.add(id);
  return n;
}

/**
 * Balance strip (#117): statement vs books (bank account 2410). The books hold the rule matches and the confirmed suggestions;
 * `open` counts what is still unmatched (pending and rejected suggestions plus the manual items).
 */
export function balance(opening: number, auto: readonly { amount: number }[], items: readonly AiItem[], manual: readonly { amount: number }[],
  decisions: Record<string, string | undefined>, counts: { pending: number; rejected: number }) {
  const stmt = opening + sum(auto) + sum(items) + sum(manual);
  const books = opening + sum(auto) + sum(items.filter((a) => decisions[a.id] === "approved"));
  return { stmt, books, diff: stmt - books, open: counts.pending + counts.rejected + manual.length };
}

/** Minutes by hand (4 per statement line) vs with automation (2 per suggestion, 4 per manual item, 2 to import), and the share saved. */
export function timeSaved(statementTx: number, suggestions: number, manual: number) {
  const manualMin = statementTx * 4;
  const autoMin = suggestions * 2 + manual * 4 + 2;
  return { manualMin, autoMin, savedPct: Math.round((1 - autoMin / manualMin) * 100) };
}

/** The statement's booking dates are written "27.11." (day and month of 2026): the ISO date "2026-11-27" for formatting and sorting. */
export const isoDay = (s: string) => {
  const m = /^(\d{1,2})\.(\d{1,2})\.$/.exec(s);
  return m ? `2026-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s;
};

/** A client's statement deadline (day and month; December is still 2026) as an ISO date. */
export const dueOf = (x: { d: number; m: number }) => `2026-${String(x.m).padStart(2, "0")}-${String(x.d).padStart(2, "0")}`;
