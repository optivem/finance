import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { Decisions } from "./useDecisions";
import { ConfidenceChip, ConfidenceMeter } from "./confidence";
import { EmptyState } from "./EmptyState";
import { QueueTabs, inView, type QueueView } from "./QueueTabs";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "./BulkSelection";
import { emphasis } from "./DecisionButtons";
import { RecordHistory } from "./RecordHistory";
import type { AuditRow } from "./AuditLog";

export interface Suggestion {
  id: string;
  kicker: string;
  title: string;
  body: ReactNode;
  /** 0-100. Below `lowBelow` the card is flagged and a person must check before confirming. */
  confidence: number;
  /** Shown under the body; depends on the decision, so the screen builds it. */
  impact: ReactNode;
  /** What the AI suggests for this row (#135): only that button is filled. Default "confirm"; "none" = both outlined. */
  suggest?: "confirm" | "reject" | "none";
}

interface Props {
  items: Suggestion[];
  decisions: Decisions;
  rejectReasons: string[];
  lowBelow: number;
  lowFlag: string;
  empty: string;
  onConfirm: (id: string) => void;
  onReject: (id: string, reason: number) => void;
  onUndo: (id: string) => void;
  /** Bulk action label for N rows (default "Confirm N selected") and an optional preview in its summary. */
  bulkAction?: (n: number) => string;
  bulkPreview?: ReactNode;
  /** Confirms the picked rows in one go; default calls `onConfirm` per id. Each row still gets its own audit entry. */
  onConfirmMany?: (ids: string[]) => void;
  /** Compact rows (one bordered list, no card per row) for long queues such as journal entry testing and expense checks. */
  compact?: boolean;
  /** The screen's audit rows (with `recordId`): each row gets a "History (n)" disclosure with its own entries (#133). */
  history?: AuditRow[];
}

/** AI suggestion queue (#79 item 2): compact rows with status tabs and counts, a checkbox per open row and "Confirm N selected"
 *  with a summary before it acts (`BulkSelection.tsx`, sticky at the bottom on phones). Each row shows reason and confidence; a person confirms, rejects (with a reason) or undoes.
 *  Low-confidence rows are flagged and never bulk-selectable: a person checks them one by one. */
export function SuggestionQueue({ items, decisions, rejectReasons, lowBelow, lowFlag, empty, onConfirm, onReject, onUndo, bulkAction, bulkPreview, onConfirmMany, compact, history }: Props) {
  const { t } = useTranslation();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [view, setView] = useState<QueueView>("all");
  const select = useRef<HTMLSelectElement>(null);

  const open = items.filter((s) => !decisions[s.id]);
  const sel = useBulkSelection(open.filter((s) => s.confidence >= lowBelow).map((s) => s.id));

  useEffect(() => { if (rejecting) select.current?.focus(); }, [rejecting]);

  if (!items.length) return <EmptyState title={empty} />;

  const confirmed = Object.values(decisions).filter((d) => d.action === "confirmed").length;
  const shown = items.filter((s) => inView(view, !!decisions[s.id]));

  const cancel = (id: string) => {
    setRejecting(null); setInvalid(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-reject="${id}"]`)?.focus());
  };
  const go = (id: string) => {
    const v = select.current?.value;
    if (!v) { setInvalid(true); select.current?.focus(); return; }
    setRejecting(null); setInvalid(false);
    onReject(id, +v);
  };

  return (
    <div className="q-wrap">
      {open.length === 0 && (
        <EmptyState title={empty} totals={[{ label: t("template.total"), value: t("template.decided", { confirmed, rejected: items.length - confirmed }) }]} />
      )}
      <div className="q-tools">
        <QueueTabs view={view} counts={{ open: open.length, done: items.length - open.length, all: items.length }} onChange={setView} />
        <SelectAll sel={sel} />
      </div>
      {shown.length === 0 && <p className="muted">{t("template.nothingHere")}</p>}
      <div className={`ai-list${compact ? " compact" : ""}`}>
      {shown.map((s) => {
        const d = decisions[s.id];
        const low = s.confidence < lowBelow;
        const sug = s.suggest === "reject" ? "reject" : s.suggest === "none" ? "none" : "accept";
        return (
          <article key={s.id} className={`ai ${d ? d.action : ""} ${low ? "flag" : ""}`} id={`b-${s.id}`}>
            <div className="ai-row">
              <RowPick sel={sel} id={s.id} label={s.title} />
              <div className="ai-main">
                <div className="ai-kind">{s.kicker}</div>
                <div className="ai-line"><strong>{s.title}</strong></div>
                {s.body}
                {low && <p className="lowflag">{lowFlag}</p>}
                <p className="impact small">{s.impact}</p>
                <RecordHistory rows={history} id={s.id} />
              </div>
              <div className="ai-side">
                <ConfidenceChip value={s.confidence} />
                <ConfidenceMeter value={s.confidence} />
                <div className="ai-btns">
                  {d ? (
                    <>
                      <span className={`tag ${d.action === "confirmed" ? "approved" : "rejected"}`}>{t(`template.${d.action}`)}</span>
                      <Button variant="link" onClick={() => onUndo(s.id)}>{t("template.undo")}</Button>
                    </>
                  ) : rejecting === s.id ? null : (
                    <>
                      <Button variant="ok" className={emphasis("accept", sug)} onClick={() => onConfirm(s.id)}>{t("template.confirm")}</Button>
                      <Button variant="no" className={emphasis("reject", sug)} data-reject={s.id} onClick={() => { setRejecting(s.id); }}>{t("template.reject")}</Button>
                    </>
                  )}
                </div>
              </div>
            </div>
            {rejecting === s.id && !d && (
              <div className="rej">
                <label htmlFor={`rr-${s.id}`}>{t("template.rejectWhy")}</label>
                <select id={`rr-${s.id}`} ref={select} defaultValue="" aria-invalid={invalid || undefined}>
                  <option value="">{t("template.rejectPick")}</option>
                  {rejectReasons.map((r, i) => <option key={i} value={i}>{r}</option>)}
                </select>
                <div className="rej-btns">
                  <Button variant="no" onClick={() => go(s.id)}>{t("template.rejectGo")}</Button>
                  <Button onClick={() => cancel(s.id)}>{t("template.cancel")}</Button>
                </div>
              </div>
            )}
          </article>
        );
      })}
      </div>
      <BulkConfirmBar sel={sel} items={items.map((s) => ({ id: s.id, label: s.title }))} action={bulkAction} preview={bulkPreview}
        onConfirm={(ids) => (onConfirmMany ? onConfirmMany(ids) : ids.forEach((id) => onConfirm(id)))} />
    </div>
  );
}
