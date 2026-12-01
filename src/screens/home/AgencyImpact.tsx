import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { CLIENTS } from "@/lib/clients";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModuleLink } from "@/shell/ModuleLink";

// "What this means for your agency": turns hours saved by automation into extra clients and fee income for the same team.
type Field = "team" | "teamHours" | "clientHours" | "auto" | "fee";
const avgPlanned = Math.round(CLIENTS.reduce((s, c) => s + c.work.budget, 0) / CLIENTS.length);
const FIELDS: Record<Field, { def: number; min: number; max: number; step: number }> = {
  team: { def: 3, min: 1, max: 50, step: 1 },
  teamHours: { def: 140, min: 20, max: 180, step: 5 },
  clientHours: { def: avgPlanned, min: 1, max: 200, step: 1 },
  auto: { def: 30, min: 0, max: 60, step: 5 },
  fee: { def: 40000, min: 0, max: 1000000, step: 5000 },
};
const clamp = (f: Field, n: number) => Math.min(FIELDS[f].max, Math.max(FIELDS[f].min, Number.isFinite(n) ? n : FIELDS[f].def));

/** Clients a team can carry, and the effect of automating a share of the routine work. Pure, so the card only formats. */
export function impact(v: Record<Field, number>) {
  const hoursAfter = v.clientHours * (1 - v.auto / 100);
  const teamHours = v.team * v.teamHours;
  const now = Math.floor(teamHours / v.clientHours);
  const after = hoursAfter > 0 ? Math.floor(teamHours / hoursAfter) : now;
  const extra = Math.max(0, after - now);
  return { hoursAfter, now, after, extra, month: extra * v.fee, year: extra * v.fee * 12 };
}

export function AgencyImpact() {
  const { t } = useTranslation("home");
  const { locale } = useTx();
  const [raw, setRaw] = useState<Record<Field, string>>(() => Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, String(f.def)])) as Record<Field, string>);
  const v = Object.fromEntries((Object.keys(FIELDS) as Field[]).map((f) => [f, clamp(f, parseFloat(raw[f]))])) as Record<Field, number>;
  const r = impact(v);
  const nf = (n: number, d = 0) => n.toLocaleString(locale, { maximumFractionDigits: d });
  const money = (n: number) => (n >= 1e6 ? t("impact.mio", { n: nf(n / 1e6, 2) }) : `${nf(n)} ${t("impact.rsd")}`);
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
          { label: t("impact.out.capacity", { from: nf(v.clientHours, 1), to: nf(r.hoursAfter, 1) }), value: t("impact.arrow", { from: nf(r.now), to: nf(r.after) }) },
          { label: t("impact.out.extra"), value: `+${nf(r.extra)}`, tone: "good" },
          { label: t("impact.out.month"), value: money(r.month), tone: "good" },
          { label: t("impact.out.year"), value: money(r.year), tone: "good" },
        ]} />
      </div>
      <p className="impact-note">{t("impact.note")}</p>
      <p className="impact-more"><ModuleLink slug="time-saved" data-impact-more>{t("impact.more")} →</ModuleLink></p>
    </div>
  );
}
