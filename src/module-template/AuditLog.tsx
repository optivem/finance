import { useState } from "react";
import { useTranslation } from "react-i18next";

export interface AuditRow {
  key: string;
  time: string;
  action: string;
  actionLabel: string;
  title?: string;
  subject?: string;
  by?: string;
  change?: string;
  reason?: string;
  /** Overrides the colour of the action tag (e.g. "rejected" for a refused attempt). */
  tone?: string;
  /** Extra small tag after the change (e.g. "bulk"). */
  badge?: string;
  /** The record this entry belongs to (the log entry's `id`), so `RecordHistory` can show a row's own entries (#133). */
  recordId?: string;
}

/** One audit line: time, action tag, title · subject, who, before -> after, badge, reason. Used by `AuditLog` and `RecordHistory`. */
export function AuditEntry({ r, hidden }: { r: AuditRow; hidden?: boolean }) {
  return (
    <li className={hidden ? "aud-off" : undefined}>
      <span className="mono">{r.time}</span>{" "}
      <span className={`tag ${r.tone ?? (r.action === "confirmed" ? "approved" : r.action === "rejected" ? "rejected" : "")}`}>{r.actionLabel}</span>{" "}
      {r.title && <strong>{r.title}</strong>}{r.title && r.subject && " · "}{r.subject}{r.by && <> <small className="muted">{r.by}</small></>}
      {r.change && <> <span className="aud-chg">{r.change}</span></>}
      {r.badge && <> <span className="tag">{r.badge}</span></>}
      {r.reason && <> <small className="muted">{r.reason}</small></>}
    </li>
  );
}

const distinct = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];

/** Audit log: every confirmation, rejection and undo with time, subject, reason and the figures before and after. Newest first.
 *  User and Action filters (#133) show when the log has more than one value to pick from; print keeps the full log. */
export function AuditLog({ rows, title, lead, empty }: { rows: AuditRow[]; title: string; lead: string; empty: string }) {
  const { t } = useTranslation();
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const users = distinct(rows.map((r) => r.by)), actions = distinct(rows.map((r) => r.actionLabel));
  // A filter whose value is gone from the log (e.g. after a client switch) no longer narrows it.
  const u = users.includes(user) ? user : "", a = actions.includes(action) ? action : "";
  const keep = (r: AuditRow) => (!u || r.by === u) && (!a || r.actionLabel === a);
  const shown = rows.filter(keep).length;
  const filters = users.length > 1 || actions.length > 1;
  return (
    <div className="card">
      <h3>{title}</h3>
      <p className="muted small">{lead}</p>
      {filters && (
        <div className="aud-filters noprint">
          {users.length > 1 && (
            <label>{t("template.auditUser")}
              <select value={u} onChange={(e) => setUser(e.target.value)}>
                <option value="">{t("template.auditAll")}</option>
                {users.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          )}
          {actions.length > 1 && (
            <label>{t("template.auditAction")}
              <select value={a} onChange={(e) => setAction(e.target.value)}>
                <option value="">{t("template.auditAll")}</option>
                {actions.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          )}
          <span className="muted small" role="status">{t("template.auditShowing", { x: shown, y: rows.length })}</span>
        </div>
      )}
      <ul className="audit" aria-live="polite">
        {rows.length === 0 && <li className="muted">{empty}</li>}
        {rows.length > 0 && shown === 0 && <li className="muted noprint">{t("template.nothingHere")}</li>}
        {rows.map((r) => <AuditEntry key={r.key} r={r} hidden={!keep(r)} />)}
      </ul>
    </div>
  );
}
