import { useState } from "react";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { csvNumber } from "@/lib/csv";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { ApiScreen } from "@/components/ApiScreen";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { useDecisionStore } from "@/module-template/useDecisions";
import { ModuleLink } from "@/shell/ModuleLink";
import { api } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import type { TimeSavedDto } from "@/lib/contracts";
import { HOME_AUTO_PCT, HOME_HOURS_PER_PERSON, INPUTS, INPUT_IDS, MODULE_SLUG, TASKS, type InputId } from "./data";
import { inputField, lines, minField, parseField, totals, valuesOf, type Dec, type Field, type LogRow, type Problem } from "./logic";
import "./style.css";


function Calculator({ dto }: { dto: TimeSavedDto }) {
  const { t, i18n } = useTranslation("time-saved");
  const lang = langOf(i18n.language);
  const { locale, tx } = useTx();
  const store = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.timeSaved.save });
  const { decisions, update } = store;
  const v = valuesOf(decisions);
  const ls = lines(v);
  const T = totals(ls);

  // What is typed in each box; a value that is not valid stays on screen with its message and is not used.
  const [raw, setRaw] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Record<string, Problem>>({});
  const nf = (n: number, d = 0) => formatNumber(n, locale, d);
  const rsd = (n: number) => `${nf(n)} ${t("rsd")}`;

  const current = (f: Field, def: number) => decisions[f.key]?.v ?? def;
  const shown = (f: Field, def: number) => raw[f.key] ?? String(current(f, def));
  const defaultOf = (f: Field) => {
    const [kind, a, b] = f.key.split(".");
    return kind === "in" ? INPUTS[a as InputId].def : TASKS.find((x) => x.id === a)![b as "manual" | "auto"];
  };

  const edit = (f: Field, text: string, limit?: { which: "manual" | "auto"; value: number }) => {
    setRaw((o) => ({ ...o, [f.key]: text }));
    const r = parseField(f, text);
    let problem: Problem | null = "problem" in r ? r.problem : null;
    if (!problem && limit) {
      const n = (r as { ok: number }).ok;
      if (limit.which === "auto" ? n > limit.value : n < limit.value) problem = { code: "order", value: n, limit: limit.value, which: limit.which };
    }
    setMsg((o) => { const { [f.key]: _drop, ...rest } = o; return problem ? { ...rest, [f.key]: problem } : rest; });
    if (problem) return;
    const n = (r as { ok: number }).ok;
    update((s) => {
      const d = { ...s.decisions };
      if (n === defaultOf(f)) delete d[f.key]; else d[f.key] = { v: n };
      return { ...s, decisions: d };
    });
  };
  const blur = (f: Field) => { if (!msg[f.key]) setRaw((o) => { const { [f.key]: _drop, ...rest } = o; return rest; }); };
  const reset = () => { setRaw({}); setMsg({}); update((s) => ({ ...s, decisions: {} })); };
  const changed = Object.keys(decisions).length > 0;

  const problemText = (p: Problem) => (p.code === "order"
    ? t(p.which === "auto" ? "err.orderAuto" : "err.orderManual", { value: nf(p.value, 1), limit: nf(p.limit, 1) })
    : t(`err.${p.code}`, { value: p.value || t("err.empty"), min: nf(p.min), max: nf(p.max) }));

  const field = (id: string, f: Field, def: number, label: string, extra?: { which: "manual" | "auto"; value: number }, hint?: string) => (
    <>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" value={shown(f, def)} data-field={f.key}
        aria-label={label} aria-invalid={msg[f.key] ? true : undefined} aria-describedby={msg[f.key] ? `${id}-err` : undefined}
        onChange={(e) => edit(f, e.target.value, extra)} onBlur={() => blur(f)} />
      {hint && <small className="ts-hint">{hint}</small>}
      {msg[f.key] && <small id={`${id}-err`} className="ts-err" role="alert">{problemText(msg[f.key])}</small>}
    </>
  );

  const homeHours = Math.round((v.inputs.staff * HOME_HOURS_PER_PERSON * HOME_AUTO_PCT) / 100);
  const screenName = (slug: string) => t(`common:modules.${slug}`);

  // The CSV is in the display language: headers from the screen's JSON, numbers with the language's decimal mark.
  const csvRows = () => {
    const c = (k: string) => t(`csv.${k}`), n1 = (n: number) => csvNumber(n, lang, 1), n0 = (n: number) => csvNumber(n, lang, 0);
    const out: (string | number)[][] = [[c("title")], [], [c("assumption"), c("value")]];
    INPUT_IDS.forEach((i) => out.push([t(`in.${i}`), n0(v.inputs[i])]));
    out.push([]);
    out.push([c("task"), c("unit"), c("volume"), c("minToday"), c("minWith"), c("hToday"), c("hWith"), c("hSaved"), c("worth"), c("screen")]);
    ls.forEach((l) => out.push([t(`tasks.${l.task.id}.name`), t(`unit.${l.task.unit}`), n0(l.volume), n0(l.manual), n0(l.auto), n1(l.hoursToday), n1(l.hoursWith), n1(l.hoursSaved), n0(l.value), screenName(l.task.slug)]));
    out.push([]);
    out.push([t("totalMonth"), "", "", "", "", n1(T.hoursToday), n1(T.hoursWith), n1(T.hoursSaved), n0(T.value)]);
    out.push([t("totalYear"), "", "", "", "", n1(T.hoursToday * 12), n1(T.hoursWith * 12), n1(T.hoursYear), n0(T.valueYear)]);
    return out;
  };

  return (
    <main className="ts">
      <h1>{t("title")} <span className="tag ai">{t("estimateTag")}</span></h1>
      <p className="lead">{t("lead")}</p>

      <section className="card" aria-labelledby="ts-in-h">
        <h2 className="as-h3" id="ts-in-h">{t("inTitle")}</h2>
        <p className="lead tight">{t("inLead")}</p>
        <div className="ts-in">
          {INPUT_IDS.map((i) => (
            <label key={i} htmlFor={`ts-in-${i}`}>
              <span>{t(`in.${i}`)}</span>
              {field(`ts-in-${i}`, inputField(i), INPUTS[i].def, t(`in.${i}`))}
            </label>
          ))}
        </div>
      </section>

      <div aria-live="polite" className="ts-kpis" data-tour="time-kpis">
        <KpiTiles items={[
          { label: t("kHours"), value: `${nf(T.hoursSaved, 1)} ${t("h")}`, tone: "good" },
          { label: t("kShare", { today: nf(T.hoursToday, 1) }), value: `${T.sharePct}%`, tone: "ai" },
          { label: t("kMonth"), value: rsd(T.value), tone: "good" },
          { label: t("kYear"), value: rsd(T.valueYear), tone: "good" },
        ]} />
      </div>

      <section className="card" aria-labelledby="ts-tasks-h">
        <h2 className="as-h3" id="ts-tasks-h">{t("tasksTitle")}</h2>
        <p className="lead tight">{t("tasksLead")}</p>
        <div className="ts-scroll">
          <table className="ts-table">
            <thead>
              <tr>
                <th>{t("cols.task")}</th><th className="num">{t("cols.volume")}</th><th>{t("cols.today")}</th><th>{t("cols.with")}</th>
                <th className="num">{t("cols.saved")}</th><th className="num">{t("cols.value")}</th><th>{t("cols.screen")}</th>
              </tr>
            </thead>
            <tbody>
              {ls.map((l) => {
                const id = l.task.id, mf = minField(id, "manual"), af = minField(id, "auto");
                return (
                  <tr key={id} data-task={id}>
                    <th scope="row" data-label={t("cols.task")}>{t(`tasks.${id}.name`)}</th>
                    <td className="num" data-label={t("cols.volume")}>{t(`tasks.${id}.vol`, { n: nf(l.volume) })}</td>
                    <td data-label={t("cols.today")}>{field(`ts-${id}-m`, mf, l.task.manual, `${t(`tasks.${id}.name`)}: ${t("cols.today")}`, { which: "manual", value: l.auto }, t(`tasks.${id}.per`))}</td>
                    <td data-label={t("cols.with")}>{field(`ts-${id}-a`, af, l.task.auto, `${t(`tasks.${id}.name`)}: ${t("cols.with")}`, { which: "auto", value: l.manual }, t(`tasks.${id}.per`))}</td>
                    <td className="num" data-label={t("cols.saved")}>{nf(l.hoursSaved, 1)} {t("h")}</td>
                    <td className="num" data-label={t("cols.value")}>{rsd(l.value)}</td>
                    <td data-label={t("cols.screen")}>
                      <ModuleLink slug={l.task.slug} className="ts-open">{tx(screenName(l.task.slug))} →</ModuleLink>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" data-label={t("cols.task")}>{t("totalMonth")}</th>
                <td className="ts-gap" /><td className="ts-gap" /><td className="ts-gap" />
                <td className="num" data-label={t("cols.saved")}>{nf(T.hoursSaved, 1)} {t("h")}</td>
                <td className="num" data-label={t("cols.value")}>{rsd(T.value)}</td>
                <td className="ts-gap" />
              </tr>
              <tr>
                <th scope="row" data-label={t("cols.task")}>{t("totalYear")}</th>
                <td className="ts-gap" /><td className="ts-gap" /><td className="ts-gap" />
                <td className="num" data-label={t("cols.saved")}>{nf(T.hoursYear, 1)} {t("h")}</td>
                <td className="num" data-label={t("cols.value")}>{rsd(T.valueYear)}</td>
                <td className="ts-gap" />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="ts-actions">
          <CsvExportButton label={t("common:actions.export")} filename="time-saved-estimate.csv" rows={csvRows} />
          <Button onClick={reset} disabled={!changed} data-reset>{t("reset")}</Button>
        </div>
        <p className="muted ts-note">{t("exportNote")}</p>
      </section>

      <section className="card" aria-labelledby="ts-how-h">
        <h2 className="as-h3" id="ts-how-h">{t("howTitle")}</h2>
        <ul className="ts-how">
          <li>{t("how.p1")}</li>
          <li>{t("how.p2", { manual: TASKS[0].manual, auto: TASKS[0].auto })}</li>
          <li>{t("how.p3", { manual: TASKS[2].manual, auto: TASKS[2].auto })}</li>
          <li>{t("how.p4")}</li>
          <li data-home>{t("how.home", { staff: v.inputs.staff, hours: HOME_HOURS_PER_PERSON, pct: HOME_AUTO_PCT, home: nf(homeHours), mine: nf(T.hoursSaved), today: nf(T.hoursToday) })}</li>
        </ul>
      </section>
    </main>
  );
}

export default function TimeSaved() {
  return moduleRoutes(MODULE_SLUG, <ApiScreen load={api.timeSaved.get}>{(dto) => <Calculator dto={dto} />}</ApiScreen>);
}
