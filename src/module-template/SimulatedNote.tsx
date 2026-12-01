import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** One muted line under a button whose action is simulated; wraps under the button on narrow screens. */
export function SimulatedNote({ children, className }: { children?: ReactNode; className?: string }) {
  const { t } = useTranslation();
  return <p className={`small muted sim-note${className ? ` ${className}` : ""}`} style={{ margin: "6px 0 0", overflowWrap: "anywhere", flexBasis: "100%" }}>{children ?? t("common:template.simulated")}</p>;
}
