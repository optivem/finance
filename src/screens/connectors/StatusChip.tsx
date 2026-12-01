import { useTranslation } from "react-i18next";
import type { ConnStatus } from "@/lib/connectors";

// The connector status chip, as on the admin page's Connectors tab (#89): colour + glyph + word. Reused by client setup (#116).
const TONE: Record<ConnStatus, string> = { ok: "approved", warning: "warn", error: "rejected", paused: "" };
const GLYPH: Record<ConnStatus, string> = { ok: "✓", warning: "◆", error: "✕", paused: "❚❚" };

export function StatusChip({ state }: { state: ConnStatus }) {
  const { t } = useTranslation("connectors");
  return <span className={`tag cn-chip ${TONE[state]}`} data-status={state}><i aria-hidden="true">{GLYPH[state]}</i> {t(`st.${state}`)}</span>;
}
