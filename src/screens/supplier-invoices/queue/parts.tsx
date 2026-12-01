// Parts of the AI suggestion queue that the module template does not have yet: role select, bulk bar, all-clear card,
// approve/reject/undo buttons that respect the role, audit lines for refusals and the data protection panel.
// Shared by supplier invoices and bank reconciliation.
import { useEffect, useId, useRef, useState } from "react";
import { useTx } from "@/i18n/useTx";
import { DecisionButtons as DecisionButtonsBase, type Suggested } from "@/module-template/DecisionButtons";
import { ModuleLink } from "@/shell/ModuleLink";
import { check, reason, refusedText, ROLES, setRole, type Role } from "./roles";
import { PRIVACY, clock, q, roleName, show, type Lang } from "./text";
import type { AuditRow } from "@/module-template/AuditLog";
import type { Decision, Entry } from "./entries";
import "./shared.css";

/**
 * "Working as" select for the page-head actions (#138), with the link to roles and approval limits.
 * The role is stored under the same localStorage key as the roles page.
 */
export function RoleSelect({ role }: { role: Role }) {
  const { lang } = useTx();
  const id = useId();
  return (
    <div className="role-pick" data-role-pick>
      <label htmlFor={id}>{q(lang, "workingAs")}</label>
      <select id={id} value={role} data-role-select onChange={(e) => setRole(e.target.value as Role)}>
        {ROLES.map((r) => <option key={r} value={r}>{roleName(lang, r)}</option>)}
      </select>
      <ModuleLink slug="roles" className="role-link">{q(lang, "link")}</ModuleLink>
    </div>
  );
}

interface BulkItem { id: string; label: string; amount: string }
interface BulkProps {
  /** [singular, plural, Serbian genitive plural] */
  noun: [string, string, string];
  total: string;
  held: number;
  /** Why the role may not bulk approve ("" when it may). */
  blocked: string;
  note: string;
  items: BulkItem[];
  onConfirm: (ids: string[]) => void;
  onRefuse: () => void;
}

/** Bulk approval of high-confidence items: review the list, then confirm. Flagged items are never included. */
export function BulkBar({ noun, total, held, blocked, note, items, onConfirm, onRefuse }: BulkProps) {
  const { lang } = useTx();
  const [open, setOpen] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const reviewBtn = useRef<HTMLButtonElement>(null);
  const k = items.length;
  const isOpen = open && k > 0;
  useEffect(() => { if (isOpen) head.current?.focus(); }, [isOpen]);
  if (!k && !held && !note) return null;
  const close = () => { setOpen(false); requestAnimationFrame(() => reviewBtn.current?.focus()); };
  return (
    <div className="bulk-bar" role="region" aria-label={q(lang, "bar")} onKeyDown={(e) => { if (e.key === "Escape" && isOpen) setOpen(false); }}>
      {k > 0 && (
        <>
          <p className="bulk-text"><span className="band band-high"><i aria-hidden="true">▲</i>{q(lang, "high")}</span> <strong>{q(lang, "title", k, noun, total)}</strong></p>
          {isOpen ? (
            <div className="bulk-sum" role="group" aria-live="polite">
              <h4 tabIndex={-1} ref={head}>{q(lang, "sumTitle", k, total)}</h4>
              <ul>{items.map((x) => <li key={x.id}><span>{x.label}</span><b>{x.amount}</b></li>)}</ul>
              <p className="small muted">{q(lang, "sumNote")}</p>
              <div className="bulk-btns">
                <button type="button" className="ok" onClick={() => { setOpen(false); onConfirm(items.map((x) => x.id)); }}>{q(lang, "confirm", k)}</button>
                <button type="button" className="no" onClick={close}>{q(lang, "cancel")}</button>
              </div>
            </div>
          ) : (
            <>
              <div className="bulk-btns">
                <button type="button" ref={reviewBtn} className={`ok${blocked ? " blocked" : ""}`} aria-disabled={blocked ? true : undefined} onClick={() => { if (blocked) onRefuse(); else setOpen(true); }}>{q(lang, "review", k)}</button>
              </div>
              {blocked && <p className="why small">{blocked}</p>}
            </>
          )}
        </>
      )}
      {held > 0 && <p className="bulk-held small">{q(lang, "held", held)}</p>}
      {note && <p className="bulk-held small">{note}</p>}
    </div>
  );
}

/** All-clear card: shown when the last pending suggestion has a decision. */
export function AllClear({ n, approved, rejected, at, nextLabel, onNext, onSample }: { n: number; approved: number; rejected: number; at: Date | null; nextLabel: string; onNext: () => void; onSample: () => void }) {
  const { lang } = useTx();
  return (
    <div className="clear-card" role="status">
      <h3><span aria-hidden="true">✓</span> {q(lang, "clearTitle")}</h3>
      <p>{q(lang, "clearChecked", n, approved, rejected)} {at ? q(lang, "clearWhen", clock(at, lang)) : ""}</p>
      <p>{q(lang, "clearNext")}: <button type="button" className="link" onClick={onNext}>{nextLabel}</button></p>
      <div className="bulk-btns"><button type="button" className="no" onClick={onSample}>{q(lang, "sample")}</button></div>
      <p className="muted small">{q(lang, "sampleNote")}</p>
    </div>
  );
}

interface BtnProps {
  decision?: Decision;
  role: Role;
  /** Amount in RSD checked against the approval limit. */
  amount: number;
  labels: { approve: string; reject: string; undo: string; approved: string; rejected: string };
  onApprove: () => void;
  onReject: () => void;
  onUndo: () => void;
  /** The AI's suggestion (#135): only that button is filled; "none" (e.g. low confidence) outlines both. Default "accept". */
  suggested?: Suggested;
}

/** Approve / Reject / Undo. A button the role may not press is greyed out (aria-disabled) but stays clickable: the attempt is refused and logged. */
export function DecisionButtons({ decision, role, amount, labels, onApprove, onReject, onUndo, suggested }: BtnProps) {
  const { lang } = useTx();
  const ap = check(role, "approve", amount), dc = check(role, "decide");
  return (
    <DecisionButtonsBase
      decision={decision === "approved" ? "accepted" : decision}
      labels={{ accept: labels.approve, reject: labels.reject, undo: labels.undo, accepted: labels.approved, rejected: labels.rejected }}
      blocked={{ accept: !ap.ok, reject: !dc.ok, undo: !dc.ok }} suggested={suggested}
      note={!ap.ok && <p className="why small">{reason(role, dc.ok ? ap.why : dc.why, lang)}</p>}
      onAccept={onApprove} onReject={onReject} onUndo={onUndo} />
  );
}

/** Audit row for entries without a suggestion behind them: the queue reached all clear, or a role check refused an attempt. */
export function sysRow(e: Extract<Entry, { kind: "clear" | "refused" }>, lang: Lang, key: string): AuditRow {
  const refused = e.kind === "refused";
  return { key, time: clock(e.at, lang), action: e.kind, actionLabel: q(lang, refused ? "refused" : "cleared"), tone: refused ? "rejected" : "approved", subject: sysText(e, lang) };
}

export function sysText(e: Extract<Entry, { kind: "clear" | "refused" }>, lang: Lang): string {
  return e.kind === "clear" ? q(lang, "clearLog", e.n, e.approved, e.rejected) : refusedText(e, lang);
}

/** Status words of a decision before and after: "Pending → Approved". */
export function changeText(before: string, after: string, lang: Lang) {
  const w = (s: string) => q(lang, s as "pending" | "approved" | "rejected");
  return `${w(before)} → ${w(after)}`;
}

/** "Data protection: what the AI sees" panel (port of app/shared/privacy.js). */
export function Privacy({ fields }: { fields: (keyof typeof PRIVACY.en.f)[] }) {
  const { lang } = useTx();
  const L = PRIVACY[lang];
  const t = (s: string) => show(lang, s);
  return (
    <details className="privacy">
      <summary>{t(L.title)}</summary>
      <div className="privacy-body">
        <dl className="privacy-list">
          <div><dt>{t(L.leaves)}</dt><dd>{t(L.leavesText)}</dd></div>
          <div><dt>{t(L.masked)}</dt><dd><ul>{fields.map((f) => <li key={f}>{t(L.f[f])}</li>)}</ul></dd></div>
          <div><dt>{t(L.where)}</dt><dd>{t(L.whereText)}</dd></div>
          <div><dt>{t(L.retention)}</dt><dd>{t(L.retentionText)}</dd></div>
          <div><dt>{t(L.access)}</dt><dd>{t(L.accessText)}</dd></div>
        </dl>
        <p className="privacy-rule">{t(L.rule)}</p>
      </div>
    </details>
  );
}
