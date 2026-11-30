import type { CSSProperties } from "react";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { StackTable } from "@/module-template/StackTable";
import { ModuleLink } from "@/shell/ModuleLink";
import { api } from "@/lib/api";
import type { AutomationMapDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { CSV_HEAD, SITE, effort, impact, prio, quad, rank, type Ranked } from "./logic";
import "./style.css";

const NS = "automation-map";
const KEYS = ["rank", "proc", "hrs", "impact", "effort", "prio", "quad", "status"] as const;
const NUM: string[] = ["rank", "hrs", "prio"];
const ROLE = { proc: "party", hrs: "amount", status: "status" } as const;

function AutomationMap({ dto }: { dto: AutomationMapDto }) {
  const { BIGGEST, BUILT, COVERED_HOURS, RANKED, TOTAL_HOURS } = rank(dto.data.processes);
  const { t } = useTranslation("automation-map");
  const { tx, lang, locale } = useTx();
  const int = (n: number) => new Intl.NumberFormat(locale).format(n);
  const name = (p: Ranked) => (lang === "sr" ? p.sr : p.en); // Latin; t() and tx() show it in Cyrillic
  const shown = (p: Ranked) => tx(name(p));
  const top = RANKED[0];
  const pct = Math.round((COVERED_HOURS / TOTAL_HOURS) * 100);

  const status = (p: Ranked) => {
    if (p.status === "built") return <ModuleLink slug={p.slug!} className="tag built">{t("built")} · {t("open")} →</ModuleLink>;
    if (p.status === "planned") return <a className="tag planned" href={p.issue} target="_blank" rel="noopener">{t("planned")} · {t("issue")} #{p.issue!.split("/").pop()}</a>;
    return <span className="tag">{t("idea")}</span>;
  };

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const link = (p: Ranked) => (p.slug ? `${SITE}${p.slug}/` : p.issue ?? "");
    return [CSV_HEAD, ...RANKED.map((p): (string | number)[] => [
      p.rank, p.en, p.hrs, p.hours, p.errors, p.clarity, p.data, impact(p), effort(p), prio(p), en(`q.${quad(p)}`), en(p.status), link(p),
    ])];
  };

  return (
    <>
      <main className="amap">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <KpiTiles items={[
          { label: t("kScored"), value: RANKED.length },
          { label: t("kBuilt"), value: BUILT.length, tone: "good" },
          { label: t("kHours"), value: int(TOTAL_HOURS), tone: "ai" },
          { label: t("kCovered"), value: int(COVERED_HOURS), tone: "good" },
        ]} />
        <InsightLines items={[
          { id: "hours", label: t("insHours"), text: t("insHoursText", { count: RANKED.length, hours: int(TOTAL_HOURS), name: name(BIGGEST) }),
            basis: [[t("insBProcesses"), RANKED.length], [t("insBHours"), int(TOTAL_HOURS)], [t("insBLargest"), `${shown(BIGGEST)}, ${BIGGEST.hrs}`]] },
          { id: "covered", label: t("insCovered"), text: t("insCoveredText", { covered: int(COVERED_HOURS), pct, name: name(top) }),
            basis: [[t("insBCovered"), int(COVERED_HOURS)], [t("insBNot"), int(TOTAL_HOURS - COVERED_HOURS)], [t("insBBuilt"), BUILT.length], [t("insBRank1"), shown(top)]] },
        ]} />

        <div className="card">
          <h2 className="as-h3">{t("matrixTitle")}</h2>
          <p className="muted small">{t("matrixLead")}</p>
          <div className="ylab">{t("yAxis")}</div>
          <div className="matrix" role="img" aria-label={t("matrixTitle")}>
            {(["win", "bet", "fill", "not"] as const).map((k) => <div key={k} className={`quad q-${k}`}><span>{t(`q.${k}`)}</span></div>)}
            {/* Impact 2..10 maps onto 1.5..11.5 (high at the top), effort 2..10 onto 0.5..10.5 (low on the left), so dots never sit on the frame. */}
            {RANKED.map((p) => (
              <span key={p.id} className={`dot ${p.status}`} title={shown(p)}
                style={{ "--x": `${((effort(p) - 0.5) / 10) * 100}%`, "--y": `${((11.5 - impact(p)) / 10) * 100}%` } as CSSProperties}>{p.rank}</span>
            ))}
          </div>
          <div className="xlab">{t("xAxis")}</div>
          <ol className="legend">
            {RANKED.map((p) => <li key={p.id} value={p.rank}><span className={`dot ${p.status}`}>{p.rank}</span><span>{shown(p)}</span></li>)}
          </ol>
        </div>

        <div className="card">
          <h2 className="as-h3">{t("rankTitle")}</h2>
          <p className="muted small">{t("rankNote")}</p>
          <StackTable
            columns={KEYS.map((k) => ({
              label: t(`cols.${k}`), role: (ROLE as Record<string, "party" | "amount" | "status">)[k],
              className: NUM.includes(k) ? `num c-${k}` : `c-${k}`,
            }))}
            rows={RANKED.map((p) => ({
              key: p.id,
              cells: [
                p.rank, <b>{shown(p)}</b>, int(p.hrs),
                t("impactFmt", { v: impact(p), h: p.hours, e: p.errors }), t("effortFmt", { v: effort(p), c: p.clarity, d: p.data }),
                (prio(p) > 0 ? "+" : "") + prio(p), t(`q.${quad(p)}`), status(p),
              ],
            }))}
          />
          <div className="actions"><CsvExportButton label={t("export")} filename="automation-map-ranking.csv" rows={csvRows} /></div>
        </div>

        <ResponsibleAiNote>{t("rai")}</ResponsibleAiNote>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

export default function AutomationMapScreen() {
  return <ApiScreen load={api.automationMap.get}>{(dto) => <AutomationMap dto={dto} />}</ApiScreen>;
}
