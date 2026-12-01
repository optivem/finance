// Integrations rules: which screens the diagram links to, and the audit line a simulated fallback (#100) writes.
import type { AdminLogRow } from "@/lib/contracts";

/** Every screen except this one: the diagram's "our screens" column. */
export const diagramScreens = <M extends { slug: string }>(modules: readonly M[]) => modules.filter((m) => m.slug !== "integrations");

/** The admin audit-log line for a simulated fallback: `key` is the card's log name, `id` the card. */
export const fallbackRow = (by: string, id: string, key: string, at = new Date()): AdminLogRow => ({ at, by, id: `fb:${key}`, action: "fallback", subject: key, detail: id });
