import { useMemo } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { LogAction, LogEntry } from "@/module-template/useDecisions";

export interface Meta { before: number; after: number }

/** Same shape as useDecisions, but the decisions and the audit log live behind /api/month-end-close. `null` while loading. */
export function useCloseState() {
  const { data, error, set } = useApi(api.monthEndClose.get);
  const log = useMemo<LogEntry<Meta>[]>(() => (data?.log ?? []).map((e) => ({ ...e, at: new Date(e.at) })), [data]);
  const decide = (id: string, action: LogAction, meta: Meta, reason?: number) =>
    api.monthEndClose.decide({ id, action, meta, reason }).then(set);
  return { ready: data !== null, error, decisions: data?.decisions ?? {}, log, decide };
}
