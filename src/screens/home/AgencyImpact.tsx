import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { formatInt, formatMoney } from "@/lib/format";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModuleLink } from "@/shell/ModuleLink";
import { FIELDS, type Field } from "./data";
import { clamp, impact } from "./logic";

// "What this means for your agency": turns hours saved by automation into extra clients and fee income for the same team.
// The fields live in data.ts, the sums in logic.ts.

export function AgencyImpact() {
  const { t } = useTranslation("home");
  const { locale } = useTx();
  const [raw, setRaw] = useState<Record<Field, string>>(() => Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, String(f.def)])) as Record<Field, string>);
  const v = Object.fromEntries((Object.keys(FIELDS) as Field[]).map((f) => [f, clamp(FIELDS[f], parseFloat(raw[f]))])) as Record<Field, number>;
  const r = impact(v);
  // Shared formatting (#130): whole numbers, millions with 2 decimals, amounts in whole RSD (tiles may round).
  const nf = (n: number) => formatInt(n, locale);
  const money = (n: number) => (n >= 1e6 ? t("impact.mio", { n: formatMoney(n / 1e6, locale) }) : formatMoney(n, locale, t("impact.rsd"), { whole: true }));
  return (
    <div className="card impact">
      <h2 className="as-h3">{t("impact.title")}</h2>
      <p className="lead tight">{t("impact.lead")}</p>
      <div className="impact-in">
        {(Object.keys(FIELDS) as Field[]).map((f) => (
          <label key={f}>
            <span>{t(`impact.in.${f}`)}</span>
            <input type="number" inputMode="numeric" min={FIELDS[f].min} max={FIELDS[f].max} step={FIELDS[f].step} value={raw[f]}
              onChange={(e) => setRaw((o) => ({ ...o, [f]: e.target.value }))}
              onBlur={() => setRaw((o) => ({ ...o, [f]: String(v[f]) }))} />
          </label>
        ))}
      </div>
      <div aria-live="polite">
        <KpiTiles items={[
          { label: t("impact.out.capacity", { from: nf(v.clientHours), to: nf(r.hoursAfter) }), value: t("impact.arrow", { from: nf(r.now), to: nf(r.after) }) },
          { label: t("impact.out.extra"), value: `+${nf(r.extra)}` },
          { label: t("impact.out.month"), value: money(r.month) },
          { label: t("impact.out.year"), value: money(r.year) },
        ]} />
      </div>
      <p className="impact-note">{t("impact.note")}</p>
      <p className="impact-more"><ModuleLink slug="time-saved" data-impact-more>{t("impact.more")} →</ModuleLink></p>
    </div>
  );
}
