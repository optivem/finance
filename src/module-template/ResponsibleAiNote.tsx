import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FIRST_VISIT } from "@/lib/demoVisit";

/**
 * The "responsible AI" note at the top of a screen: the AI suggests, a person decides.
 * After the first visit (#138) it starts as one line and opens in full on click; the small variant always shows in full.
 */
export function ResponsibleAiNote({ children, small, className = "" }: { children: ReactNode; small?: boolean; className?: string }) {
  const { t } = useTranslation();
  const [full, setFull] = useState(FIRST_VISIT || !!small);
  const cls = `guard ${small ? "small" : ""} ${className}`.trim();
  if (full) return <div className={cls}>{children}</div>;
  return (
    <div className={`${cls} guard-min`} data-explainer="min">
      <button type="button" className="guard-line" aria-expanded={false} onClick={() => setFull(true)}>
        <span className="guard-txt">{children}</span><span className="guard-more">{t("explainer.more")}</span>
      </button>
    </div>
  );
}
