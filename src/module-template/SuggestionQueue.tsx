import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { Decisions } from "./useDecisions";

export interface Suggestion {
  id: string;
  kicker: string;
  title: string;
  body: ReactNode;
  /** 0-100. Below `lowBelow` the card is flagged and a person must check before confirming. */
  confidence: number;
  /** Shown under the body; depends on the decision, so the screen builds it. */
  impact: ReactNode;
}

const band = (c: number) => (c >= 90 ? "high" : c >= 70 ? "med" : "low");
const GLYPH = { high: "▲", med: "◆", low: "▼" } as const;

/** Confidence chip: colour + glyph + word, never colour alone. */
export function ConfidenceChip({ value }: { value: number }) {
  const { t } = useTranslation();
  const b = band(value);
  return <span className={`band band-${b}`}><i aria-hidden="true">{GLYPH[b]}</i>{t(`template.band.${b}`)} {t("template.confidence")}</span>;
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
}

/** AI suggestion queue: each card shows reason and confidence; a person confirms, rejects (with a reason) or undoes. */
export function SuggestionQueue({ items, decisions, rejectReasons, lowBelow, lowFlag, empty, onConfirm, onReject, onUndo }: Props) {
  const { t } = useTranslation();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const select = useRef<HTMLSelectElement>(null);

  useEffect(() => { if (rejecting) select.current?.focus(); }, [rejecting]);

  if (!items.length) return <div className="card clear"><h3><span aria-hidden="true">✓</span> {empty}</h3></div>;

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
    <div className="ai-list">
      {items.map((s) => {
        const d = decisions[s.id];
        const level = band(s.confidence);
        const low = s.confidence < lowBelow;
        return (
          <article key={s.id} className={`ai ${d ? d.action : ""} ${low ? "flag" : ""}`} id={`b-${s.id}`}>
            <div className="ai-row">
              <div className="ai-main">
                <div className="ai-kind">{s.kicker}</div>
                <div className="ai-line"><strong>{s.title}</strong></div>
                {s.body}
                {low && <p className="lowflag">{lowFlag}</p>}
                <p className="impact small">{s.impact}</p>
              </div>
              <div className="ai-side">
                <ConfidenceChip value={s.confidence} />
                <div className={`conf ${level === "high" ? "high" : level === "med" ? "mid" : "low"}`}><span style={{ width: `${s.confidence}%` }} /></div>
                <small>{s.confidence}% {t("template.confidence")}</small>
                <div className="ai-btns">
                  {d ? (
                    <>
                      <span className={`tag ${d.action === "confirmed" ? "approved" : "rejected"}`}>{t(`template.${d.action}`)}</span>
                      <Button variant="link" onClick={() => onUndo(s.id)}>{t("template.undo")}</Button>
                    </>
                  ) : rejecting === s.id ? null : (
                    <>
                      <Button variant="ok" onClick={() => onConfirm(s.id)}>{t("template.confirm")}</Button>
                      <Button variant="no" data-reject={s.id} onClick={() => { setRejecting(s.id); }}>{t("template.reject")}</Button>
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
  );
}
