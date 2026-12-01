import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { riskTone } from "./tone";

/** The one confidence scale: 90% and over is high, 70-89% medium, under 70% low. */
export type ConfidenceBand = "high" | "med" | "low";
export const confidenceBand = (c: number): ConfidenceBand => (c >= 90 ? "high" : c >= 70 ? "med" : "low");
const GLYPH = { high: "▲", med: "◆", low: "▼" } as const;

/** Confidence chip: colour + glyph + word, never colour alone. */
export function ConfidenceChip({ value }: { value: number }) {
  const { t } = useTranslation();
  const b = confidenceBand(value);
  return <span className={`band band-${b}`}><i aria-hidden="true">{GLYPH[b]}</i>{t(`template.band.${b}`)} {t("template.confidence")}</span>;
}

/** Bar plus "NN% confidence" under the chip, on the same scale as the chip. */
export function ConfidenceMeter({ value, label }: { value: number; label?: string }) {
  const { t } = useTranslation();
  const b = confidenceBand(value);
  return (
    <>
      <div className={`conf ${b === "med" ? "mid" : b}`}><span style={{ "--w": `${value}%` } as CSSProperties} /></div>
      <small>{label ?? t("template.confidence")} {value}%</small>
    </>
  );
}

/** Risk bar (#136): coloured on the risk scale, not by confidence. At or above `threshold` (the flag threshold) bad, from `warnFrom` warn, else neutral.
 *  `label` is the text under the bar (e.g. "Risk 82 / 100"); the tone is never the only signal, so the label says the figure. */
export function RiskMeter({ value, threshold, warnFrom, max = 100, label }: { value: number; threshold: number; warnFrom?: number; max?: number; label: string }) {
  const tone = riskTone(value, threshold, warnFrom);
  return (
    <>
      <div className={`conf risk-${tone}`}><span style={{ "--w": `${Math.min(100, Math.max(0, (value / max) * 100))}%` } as CSSProperties} /></div>
      <small>{label}</small>
    </>
  );
}
