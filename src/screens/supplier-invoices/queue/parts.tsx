// Parts of the AI suggestion queue that the module template does not have yet: role bar, bulk bar, all-clear card,
// approve/reject/undo buttons that respect the role, audit lines for refusals and the data protection panel.
// Shared by supplier invoices and bank reconciliation.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { ModuleLink } from "@/shell/ModuleLink";
import { check, reason, refusedText, ROLES, setRole, type Role } from "./roles";
import { PRIVACY, clock, q, roleName, show } from "./text";
import { type Decision, type Entry } from "./useQueue";
import "./shared.css";

/** "Working as" strip with the "Try it as" buttons. The role is stored under the same localStorage key as the roles page. */
export function RoleBar({ role }: { role: Role }) {
  const { lang } = useTx();
  return (
    <div className="role-bar">
      <p className="role-now">{q(lang, "workingAs")}: <strong>{roleName(lang, role)}</strong> · <ModuleLink slug="roles">{q(lang, "link")}</ModuleLink></p>
      <div className="role-sw">
        <span className="role-lbl">{q(lang, "tryAs")}</span>
        <div className="role-btns" role="group" aria-label={q(lang, "tryAs")}>
          {ROLES.map((r) => <button key={r} type="button" data-role={r} aria-pressed={r === role} className={r === role ? "on" : ""} onClick={() => setRole(r)}>{roleName(lang, r)}</button>)}
        </div>
      </div>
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
}

/** Approve / Reject / Undo. A button the role may not press is greyed out (aria-disabled) but stays clickable: the attempt is refused and logged. */
export function DecisionButtons({ decision, role, amount, labels, onApprove, onReject, onUndo }: BtnProps) {
  const { lang } = useTx();
  const ap = check(role, "approve", amount), dc = check(role, "decide");
  const props = (c: { ok: boolean }) => (c.ok ? {} : { "aria-disabled": true as const, className: "blocked" });
  return (
    <div className="ai-btns">
      {decision ? (
        <>
          <span className={`tag ${decision}`}>{labels[decision]}</span>
          <Button variant="link" {...props(dc)} onClick={onUndo}>{labels.undo}</Button>
        </>
      ) : (
        <>
          <Button variant="ok" {...props(ap)} onClick={onApprove}>{labels.approve}</Button>
          <Button variant="no" {...props(dc)} onClick={onReject}>{labels.reject}</Button>
          {!ap.ok && <p className="why small">{reason(role, dc.ok ? ap.why : dc.why, lang)}</p>}
        </>
      )}
    </div>
  );
}

/** Audit line for entries without a suggestion behind them: the queue reached all clear, or a role check refused an attempt. */
export function SysLine({ e }: { e: Extract<Entry, { kind: "clear" | "refused" }> }) {
  const { lang } = useTx();
  const refused = e.kind === "refused";
  return (
    <li className="sys">
      <time className="mono">{clock(e.at, lang)}</time>
      <span className={`tag ${refused ? "rejected" : "approved"}`}>{q(lang, refused ? "refused" : "cleared")}</span>
      <span className="aud-what">{sysText(e, lang)}</span>
    </li>
  );
}

export function sysText(e: Extract<Entry, { kind: "clear" | "refused" }>, lang: "en" | "sr"): string {
  return e.kind === "clear" ? q(lang, "clearLog", e.n, e.approved, e.rejected) : refusedText(e, lang);
}

/** Status words of a decision before and after: "Pending → Approved". */
export function changeText(before: string, after: string, lang: "en" | "sr") {
  const w = (s: string) => q(lang, s as "pending" | "approved" | "rejected");
  return `${w(before)} → ${w(after)}`;
}

/** Audit list: newest first, with an empty line. */
export function AuditList({ empty, children, plain }: { empty: string; children: ReactNode[]; plain?: boolean }) {
  return <ul className={plain ? "audit" : "audit q-audit"} aria-live="polite">{children.length ? children : <li className="empty muted">{empty}</li>}</ul>;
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
