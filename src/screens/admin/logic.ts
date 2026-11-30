// Super administrator (#89): the system audit log reads every screen's own decision log (GET /api/<slug>), read-only,
// and turns each entry into one row. Entries differ per screen, so only the common fields are used.
import { api } from "@/lib/api";
import { isAnyClient } from "@/lib/clients";

export interface SysRow { at: Date; screen: string; action: string; subject: string; by?: string; client?: string }

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
/** A client id named in an entry (its own field, or an id such as "c3-rev" or "c1:bank"). */
const clientIn = (e: Record<string, unknown>) => {
  if (isAnyClient(e.client)) return e.client;
  const m = /(?:^|[^a-z0-9])(c[1-6]|n[1-3])(?![0-9])/.exec(`${str(e.id)} ${str(e.subject)} ${str(e.client)}`);
  return m ? m[1] : undefined;
};

export function rowsOf(slug: string, log: unknown): SysRow[] {
  if (!Array.isArray(log)) return [];
  return log.flatMap((x): SysRow[] => {
    if (typeof x !== "object" || x === null) return [];
    const e = x as Record<string, unknown>;
    const at = new Date(str(e.at));
    if (Number.isNaN(+at)) return [];
    const subject = str(e.subject) || str(e.id);
    return [{ at, screen: slug, action: str(e.action) || str(e.kind) || "logged", subject, by: str(e.by) || undefined, client: clientIn(e) }];
  });
}

/** Every screen's log from GET /api/system-log, except the admin's own (the page shows that one live). */
export async function systemLog(): Promise<SysRow[]> {
  const all = await api.systemLog.get();
  return Object.entries(all).filter(([slug]) => slug !== "admin").flatMap(([slug, log]) => rowsOf(slug, log));
}
