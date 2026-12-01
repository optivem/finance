import { useTranslation } from "react-i18next";
import { AuditEntry, type AuditRow } from "./AuditLog";

/** Per-record history (#133): a "History (n)" disclosure on a queue row with that record's own audit entries
 *  (time, action, who, before -> after, reason), newest first like the audit log. Pass the screen's audit rows
 *  (with `recordId`) and the row's id. Hidden while the record has no entries. An `ol`, so `ul.audit` still means the screen log. */
export function RecordHistory({ rows, id }: { rows: AuditRow[] | undefined; id: string }) {
  const { t } = useTranslation();
  const mine = (rows ?? []).filter((r) => r.recordId === id);
  if (!mine.length) return null;
  return (
    <details className="rec-hist">
      <summary>{t("template.history", { n: mine.length })}</summary>
      <ol className="audit">{mine.map((r) => <AuditEntry key={r.key} r={r} />)}</ol>
    </details>
  );
}
