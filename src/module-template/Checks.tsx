import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

// Check results (#136): passed checks are muted ticks, only failures are coloured; exceptions sit in a neutral card with a
// red left edge; on phones the failed checks can be summed up as chips ("VAT ✗"). Strings under `checks.*` in `common`.

export type CheckResult = "pass" | "fail" | "review" | "pending";
export interface CheckItem { key: string; label: ReactNode; result: CheckResult; detail?: ReactNode }

const GLYPH: Record<CheckResult, string> = { pass: "✓", fail: "✗", review: "!", pending: "·" };

/** List of checks: a muted ✓ for a pass, a red ✗ and the label in ink for a failure, an amber ! for "needs a person". */
export function CheckList({ items }: { items: CheckItem[] }) {
  const { t } = useTranslation();
  return (
    <ul className="checks">
      {items.map((c) => (
        <li key={c.key} className={`check ${c.result}`}>
          <i aria-hidden="true">{GLYPH[c.result]}</i>
          <span><span className="sr-only">{t(`checks.${c.result}`)}: </span>{c.label}{c.detail && <span className="check-detail">{c.detail}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

/** Failed checks as chips for a card summary on phones: "VAT ✗". Renders nothing when nothing failed. */
export function FailChips({ labels }: { labels: string[] }) {
  const { t } = useTranslation();
  if (!labels.length) return null;
  return (
    <span className="fail-chips">
      {labels.map((l) => <span key={l} className="fail-chip" aria-label={`${l}: ${t("checks.fail")}`}>{l} <span aria-hidden="true">✗</span></span>)}
    </span>
  );
}

/** Exception panel: neutral card with a red left edge (amber with `tone="warn"`), never a red-filled panel. */
export function ExceptionCard({ title, tone = "bad", children }: { title?: ReactNode; tone?: "bad" | "warn"; children: ReactNode }) {
  return (
    <div className={`exc-card${tone === "warn" ? " warn" : ""}`}>
      {title && <h4>{title}</h4>}
      {children}
    </div>
  );
}
