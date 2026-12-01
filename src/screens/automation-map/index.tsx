import type { CSSProperties } from "react";
import { formatInt } from "@/lib/format";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import type { CsvColumn } from "@/lib/csv";
import { StackTable } from "@/module-template/StackTable";
import { ModuleLink } from "@/shell/ModuleLink";
import { api } from "@/lib/api";
import type { AutomationMapDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { SITE, effort, impact, prio, quad, rank, type Ranked } from "./logic";
import "./style.css";

const KEYS = ["rank", "proc", "hrs", "impact", "effort", "prio", "quad", "status"] as const;
const NUM: string[] = ["rank", "hrs", "prio"];
const ROLE = { proc: "party", hrs: "amount", status: "status" } as const;

function AutomationMap({ dto }: { dto: AutomationMapDto }) {
  const { BIGGEST, BUILT, COVERED_HOURS, RANKED, TOTAL_HOURS } = rank(dto.data.processes);
  const { t } = useTranslation("automation-map");
  const { tx, lang, locale } = useTx();
  const int = (n: number) => formatInt(n, locale);
  const name = (p: Ranked) => p[lang]; // Latin; t() and tx() show it in Cyrillic
  const shown = (p: Ranked) => tx(name(p));
  const top = RANKED[0];
  const pct = Math.round((COVERED_HOURS / TOTAL_HOURS) * 100);

  const status = (p: Ranked) => {
    if (p.status === "built") return <ModuleLink slug={p.slug!} className="tag built">{t("built")} · {t("open")} →</ModuleLink>;
    if (p.status === "planned") return <a className="tag planned" href={p.issue} target="_blank" rel="noopener">{t("planned")} · {t("issue")} #{p.issue!.split("/").pop()}</a>;
    return <span className="tag">{t("idea")}</span>;
  };

  const link = (p: Ranked) => (p.slug ? `${SITE}${p.slug}/` : p.issue ?? "");
  const csvColumns: CsvColumn<Ranked>[] = [
    { header: t("csv.rank"), value: (p) => p.rank, type: "text" }, { header: t("csv.process"), value: shown },
    { header: t("csv.hoursMonth"), value: (p) => p.hrs, type: "number", decimals: 1 }, { header: t("csv.hoursScore"), value: (p) => p.hours, type: "text" },
    { header: t("csv.errorScore"), value: (p) => p.errors, type: "text" }, { header: t("csv.clarityScore"), value: (p) => p.clarity, type: "text" },
    { header: t("csv.dataScore"), value: (p) => p.data, type: "text" }, { header: t("csv.impact"), value: (p) => impact(p), type: "number", decimals: 1 },
    { header: t("csv.effort"), value: (p) => effort(p), type: "number", decimals: 1 }, { header: t("csv.priority"), value: (p) => prio(p), type: "number" },
    { header: t("csv.quadrant"), value: (p) => t(`q.${quad(p)}`) }, { header: t("csv.status"), value: (p) => t(p.status) }, { header: t("csv.link"), value: link },
  ];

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
          <div className="actions"><CsvExportButton label={t("export")} filename="automation-map-ranking.csv" columns={csvColumns} data={RANKED} /></div>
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
