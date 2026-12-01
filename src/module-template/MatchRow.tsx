import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ConfidenceChip, ConfidenceMeter } from "./confidence";
import "./match-row.css";

/** One side of a match: who, which document or reference, the amount (already formatted) and an optional date. */
export interface MatchSide { party: ReactNode; amount: ReactNode; ref?: ReactNode; doc?: ReactNode; date?: ReactNode; note?: ReactNode }

/**
 * A match row (#117, look-and-feel change 3): the bank line and the ledger entry side by side, the confidence between
 * them and the decision on the right, one tap to confirm. `ledger` null = nothing found in the books. `rule` replaces the
 * confidence for a line matched by a rule. Below the pair: the "why" line and anything else (`children`). Stacks on phones.
 */
export function MatchRow({ id, kind, bank, ledger, confidence, rule, why, state, flag, actions, children }: {
  id: string;
  kind?: ReactNode;
  bank: MatchSide;
  ledger: MatchSide | null;
  confidence?: number;
  rule?: ReactNode;
  why?: ReactNode;
  /** The decision: approved / rejected, or nothing while open. */
  state?: string;
  /** Low confidence or a mismatch a person must check. */
  flag?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const side = (s: MatchSide, k: "bank" | "ledger") => (
    <div className={`mr-side mr-${k}`}>
      <span className="mr-k">{t(`match.${k}`)}</span>
      <span className="mr-party">{s.party}</span>
      {(s.doc || s.ref) && <span className="mr-ref mono">{[s.doc, s.ref].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</span>}
      <span className="mr-amt num">{s.amount}</span>
      {(s.date || s.note) && <small className="mr-note">{s.date}{s.date && s.note ? " · " : ""}{s.note}</small>}
    </div>
  );
  return (
    <article className={`mr ${state ?? ""}${flag ? " flag" : ""}`} data-match={id}>
      {kind && <div className="mr-kind">{kind}</div>}
      <div className="mr-grid">
        {side(bank, "bank")}
        <div className="mr-mid" aria-hidden={confidence === undefined && !rule ? true : undefined}>
          <span className="mr-arrow" aria-hidden="true">⇄</span>
          {rule ?? (confidence !== undefined && <><ConfidenceChip value={confidence} /><ConfidenceMeter value={confidence} /></>)}
        </div>
        {ledger ? side(ledger, "ledger") : <div className="mr-side mr-ledger mr-none"><span className="mr-k">{t("match.ledger")}</span><span className="muted">{t("match.none")}</span></div>}
        {actions && <div className="mr-act">{actions}</div>}
      </div>
      {why && <p className="mr-why small">{why}</p>}
      {children}
    </article>
  );
}

/** Tabs with counts above a list of match rows (reuses .tabs and its .count badge). */
export function MatchTabs<K extends string>({ tabs, view, onChange, label }: { tabs: { key: K; label: string; count: number }[]; view: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="tabs mr-tabs" role="group" aria-label={label}>
      {tabs.map((x) => (
        <button key={x.key} type="button" data-view={x.key} className={x.key === view ? "on" : undefined} aria-pressed={x.key === view} onClick={() => onChange(x.key)}>
          {x.label}<span className="count">{x.count}</span>
        </button>
      ))}
    </div>
  );
}

/** Balance strip: statement, books and the difference, always in view above the match rows. */
export function BalanceStrip({ label, items }: { label: string; items: { key: string; label: string; value: ReactNode; note?: ReactNode; tone?: "ok" | "warn" }[] }) {
  return (
    <section className="mr-bal" aria-label={label}>
      {items.map((x) => (
        <div key={x.key} className={`mr-bal-i${x.tone ? ` ${x.tone}` : ""}`} data-balance={x.key}>
          <small>{x.label}</small>
          <b className="num">{x.value}</b>
          {x.note && <span className="mr-bal-note">{x.note}</span>}
        </div>
      ))}
    </section>
  );
}
