import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ClientPicker } from "@/module-template/ClientPicker";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip } from "@/module-template/SuggestionQueue";
import { api } from "@/lib/api";
import type { CfoDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { reviveDates, usePersist } from "@/lib/wire";
import { bindData, dataOf, BASE, COST, LINES, allFlags, confOf, counts, findFlag, flags, hours, kpis, lineVal, stOf, totalHours, type Action, type Decisions, type Flag, type Kpi, type LogEntry, type Status } from "./logic";
import { GmChart, RevChart } from "./Charts";
import { Help } from "./Help";
import "./style.css";

const GLYPH = { g: "✓", a: "◆", r: "▼" } as const;
const focusSoon = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());

function Dashboard({ dto }: { dto: CfoDto }) {
  bindData(dto.data);
  const { DATA, LOW_CONF } = dto.data;
  const { t } = useTranslation("cfo-dashboard");
  const { tx, locale, lang } = useTx();
  const sr = lang === "sr";
  const [cur, setCur] = useState<ClientId>("c1");
  const [editing, setEditing] = useState<string | null>(null);
  const [st, setSt] = useState<{ dec: Decisions; log: LogEntry[] }>(() => (dto.state ? reviveDates(dto.state) : { dec: {}, log: [] })); // log: newest first
  const { dec, log } = st;
  usePersist(api.cfoDashboard.save, st);

  const nf = (n: number, d = 0) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const sgn = (n: number, d: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: "exceptZero" }).format(n);
  const M = (n: number, signed = false) => `${signed ? sgn(n / 1e6, 1) : nf(n / 1e6, 1)} ${sr ? "мил." : "M"}`;
  const hh = (n: number) => `${nf(n, 1)} ${sr ? "х" : "h"}`;
  const unitPp = sr ? "п.п." : "pp", unitD = sr ? "дана" : "days";
  const month = (i: number) => t(`months.${i}`);
  const shown = (k: Kpi, v: number) => (k.key === "gm" ? `${nf(v, 1)}%` : k.kind === "d" ? `${nf(v)} ${unitD}` : M(v));
  const delta = (k: Kpi, b: number) => (k.kind === "pct" ? `${sgn(((k.act - b) / Math.abs(b)) * 100, 1)}%` : k.kind === "pp" ? `${sgn(k.act - b, 1)} ${unitPp}` : `${sgn(k.act - b, 0)} ${unitD}`);
  const name = (id: ClientId) => tx(clientById(id).name);

  const textOf = (f: Flag) => dec[f.id]?.text ?? t(`comments.${f.id}.text`);

  const record = (id: string, action: Action, after: Status, text?: string) => {
    const before = stOf(dec, id);
    setSt(({ dec: d, log: l }) => {
      const next = { ...d };
      if (after === "pending") delete next[id];
      else next[id] = { status: after, text: text ?? d[id]?.text };
      return { dec: next, log: [{ at: new Date(), id, action, before, after }, ...l] };
    });
  };
  const decide = (id: string, action: "accepted" | "rejected" | "undone") => {
    record(id, action, action === "undone" ? "pending" : action);
    focusSoon(action === "undone" ? `[data-accept="${id}"]` : `[data-undo="${id}"]`);
  };
  const saveEdit = (id: string) => {
    const ta = document.querySelector<HTMLTextAreaElement>(`[data-ta="${id}"]`);
    const v = ta?.value.trim() ?? "";
    if (!v) { ta?.focus(); return; }
    setEditing(null);
    record(id, "edited", "edited", v);
    focusSoon(`[data-edit="${id}"]`);
  };

  const packState = (c: (typeof DATA)[number]) => {
    const fl = flags(c);
    if (!fl.length) return { cls: "", txt: t("noneToExplain") };
    const p = fl.filter((f) => stOf(dec, f.id) === "pending").length;
    return p ? { cls: "", txt: t("toReview", { n: p }) } : { cls: "approved", txt: t("packReady") };
  };

  const kpiItem = (k: Kpi) => (
    <li className="kr" key={k.key}>
      <div className="kr-top"><span className="kr-l">{t(`kpi.${k.key}`)}</span><b>{shown(k, k.act)}</b></div>
      <div className="kr-sub">
        <span>{delta(k, k.bud)} {t("vsBud")} · {delta(k, k.oct)} {t("vsOct")}</span>
        <span className={`lt lt-${k.light}`}><i aria-hidden="true">{GLYPH[k.light]}</i>{t(`light.${k.light}`)}</span>
      </div>
    </li>
  );

  // ---- Step 1: overview ----
  const overview = ({ go }: StepNav) => {
    const c = counts(dec), th = totalHours(dec);
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        <KpiTiles items={[
          { label: t("kClients"), value: DATA.length }, { label: t("kFlagged"), value: c.total, tone: "ai" },
          { label: t("kReview"), value: c.pending, tone: "warn" }, { label: t("kSaved"), value: nf(th.saved, 1), tone: "good" },
        ]} />
        <h3 className="sect">{t("clientsTitle")}</h3>
        <div className="cl-grid">
          {DATA.map((cl) => {
            const k = kpis(cl), red = k.filter((x) => x.light === "r").length, ps = packState(cl);
            return (
              <article className="cl-card" key={cl.id}>
                <div className="cl-head">
                  <div><h4>{name(cl.id)}</h4><small>{tx(t(`sectors.${cl.id}`))}</small></div>
                  <Button variant="mini" aria-label={`${t("open")}: ${name(cl.id)}`} onClick={() => { setCur(cl.id); go(1); }}>{t("open")}</Button>
                </div>
                <p className="cl-state"><span className={`tag ${ps.cls}`}>{ps.txt}</span>{red > 0 && <span className="tag rejected">{t("offTrack", { n: red })}</span>}</p>
                <ul className="krs">{k.map(kpiItem)}</ul>
              </article>
            );
          })}
        </div>
        <p className="muted small">{t("lightNote")}</p>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: client view ----
  const clientView = () => {
    const c = dataOf(cur), fl = flags(c), k = kpis(c), rev = k[0], cash = k[3];
    const nm = name(cur);
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <ClientPicker value={cur} onChange={(id) => { setCur(id); setEditing(null); }} />
        <ul className="krs wide">{k.map(kpiItem)}</ul>
        <InsightLines items={[
          { id: `${c.id}-rev`, label: `${nm} · ${t("kpi.rev")}`, text: t("ins.rev", { name: nm, v: M(rev.act), b: delta(rev, rev.bud), o: delta(rev, rev.oct) }),
            basis: [[t("cols.budget"), M(rev.bud)], [t("cols.actual"), M(rev.act)], [t("vsOct"), M(rev.oct)]] },
          { id: `${c.id}-cash`, label: `${nm} · ${t("kpi.cash")}`, text: t("ins.cash", { v: M(cash.act), b: delta(cash, cash.bud), d: nf(c.dso[0]), db: nf(c.dso[1]) }),
            basis: [[t("cols.budget"), M(cash.bud)], [t("cols.actual"), M(cash.act)], [t("kpi.dso"), nf(c.dso[0])]] },
        ]} />
        <div className="card">
          <h3>{t("trendTitle")}</h3>
          <div className="charts">
            <RevChart c={c} nf={nf} month={month} caption={t("trendRev")} alt={t("trendAlt", { name: nm, first: nf(c.rev12[0] / 1e6, 1), last: nf(c.rev12[11] / 1e6, 1) })} />
            <GmChart c={c} nf={nf} month={month} caption={t("trendGm")} alt={t("gmAlt", { name: nm, first: nf(c.gm12[0], 1), last: nf(c.gm12[11], 1) })} />
          </div>
          <p className="muted small cf-legend"><span><i className="sw-bar" />{t("trendRev")}</span><span><i className="sw-line" />{t("trendGm")}</span><span><i className="sw-bud" />{t("trendLegend")}</span></p>
        </div>
        <div className="card">
          <h3>{t("budTitle")}</h3>
          <StackTable
            columns={[
              { label: t("cols.line"), role: "party" }, { label: t("cols.budget"), className: "num" }, { label: t("cols.actual"), role: "amount", className: "num" },
              { label: t("cols.diff"), role: "date", className: "num" }, { label: t("cols.pct"), className: "num" }, { label: t("cols.flag"), role: "status" },
            ]}
            rows={LINES.map((l) => {
              const b = lineVal(c.bud, l), a = lineVal(c.act, l), d = a - b, p = (d / Math.abs(b)) * 100;
              const good = COST[l] ? d <= 0 : d >= 0;
              const f = fl.find((x) => x.line === l);
              const isBase = (BASE as string[]).includes(l);
              const tag = isBase ? (f ? <span className="tag aic">{t("flagYes")}</span> : <span className="tag">{t("flagNo")}</span>) : <span className="tag calc">{t("flagCalc")}</span>;
              const cls = d === 0 ? "" : good ? "fav" : "unfav";
              return {
                key: l,
                cells: [
                  <>{f && <span className="hotmark" />}<strong>{t(`lines.${l}`)}</strong></>, nf(b), nf(a),
                  <span className={cls}>{sgn(d, 0)}</span>,
                  <span className={cls}>{sgn(p, 1)}%{d !== 0 && <> <small>{good ? t("fav") : t("unfav")}</small></>}</span>, tag,
                ],
              };
            })}
          />
          <p className="muted small">{t("thrNote")}</p>
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 3: variance comments ----
  const comments = () => {
    const fl = flags(dataOf(cur));
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <div className="guard">{t("guard")}</div>
        <ClientPicker value={cur} onChange={(id) => { setCur(id); setEditing(null); }} />
        <div className="ai-list">
          {!fl.length && <div className="card clear-note"><p><span aria-hidden="true">✓</span> {t("s2None")}</p></div>}
          {fl.map((f) => {
            const s = stOf(dec, f.id), conf = confOf(f.id), low = conf < LOW_CONF;
            const level = conf >= 90 ? "high" : low ? "low" : "mid";
            const isEd = editing === f.id;
            return (
              <article key={f.id} className={`ai ${s} ${low ? "flag" : ""}`}>
                <div className="ai-row">
                  <div className="ai-main">
                    <div className="ai-kind">{t(`lines.${f.line}`)}</div>
                    <div className="ai-line"><strong>{M(f.diff, true)} RSD</strong> ({sgn(f.pct, 1)}%) {t("againstBud")}</div>
                    {isEd ? (
                      <>
                        <label className="ed-l" htmlFor={`ed-${f.id}`}>{t("editLabel")}</label>
                        <textarea id={`ed-${f.id}`} rows={4} data-ta={f.id} defaultValue={textOf(f)} autoFocus />
                        <div className="ai-btns">
                          <Button variant="ok" onClick={() => saveEdit(f.id)}>{t("save")}</Button>
                          <Button variant="no" onClick={() => { setEditing(null); focusSoon(`[data-edit="${f.id}"]`); }}>{t("cancel")}</Button>
                        </div>
                      </>
                    ) : <p className="ai-text">{textOf(f)}</p>}
                    <p className="ai-reason small"><b>{t("reason")}:</b> {t(`comments.${f.id}.reason`)}</p>
                    {low && <p className="why small"><span aria-hidden="true">▼</span> {t("lowFlag")}</p>}
                    {s === "rejected" && <p className="muted small">{t("left")}</p>}
                  </div>
                  <div className="ai-side">
                    <ConfidenceChip value={conf} />
                    <div className={`conf ${level}`}><span style={{ width: `${conf}%` }} /></div>
                    <small>{t("conf")} {conf}%</small>
                    {!isEd && (
                      <div className="ai-btns">
                        {s === "pending" ? (
                          <>
                            <Button variant="ok" data-accept={f.id} onClick={() => decide(f.id, "accepted")}>{t("accept")}</Button>
                            <Button className="alt" data-edit={f.id} onClick={() => setEditing(f.id)}>{t("edit")}</Button>
                            <Button variant="no" onClick={() => decide(f.id, "rejected")}>{t("reject")}</Button>
                          </>
                        ) : (
                          <>
                            <span className={`tag ${s === "rejected" ? "rejected" : "approved"}`}>{t(`status.${s}`)}</span>
                            <Button className="alt" data-edit={f.id} onClick={() => setEditing(f.id)}>{t("edit")}</Button>
                            <Button variant="link" data-undo={f.id} onClick={() => decide(f.id, "undone")}>{t("undo")}</Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 4: management pack ----
  const result = () => {
    const c = counts(dec), th = totalHours(dec);
    const decided = c.total - c.pending;
    const pct = th.before ? Math.round((th.saved / th.before) * 100) : 0;
    const tc = (k: string) => t(`tc.${k}`);
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kDecided"), value: `${decided} / ${c.total}`, tone: "ai" }, { label: t("kNotes"), value: c.accepted + c.edited, tone: "good" },
          { label: t("kLeft"), value: c.rejected, tone: "warn" }, { label: t("kHours"), value: nf(th.saved, 1), tone: "good" }, { label: t("kPct"), value: `${pct}%`, tone: "good" },
        ]} />
        <div className="card">
          <h3>{t("packTitle")}</h3>
          <div>
            {DATA.map((cl) => {
              const fl = flags(cl), notes = fl.filter((f) => ["accepted", "edited"].includes(stOf(dec, f.id)));
              return (
                <section className="pack-c" key={cl.id}>
                  <h4>{name(cl.id)}</h4>
                  {!fl.length ? <p className="muted small">{t("packNone")}</p>
                    : !notes.length ? <p className="muted small">{t("packEmpty")}</p>
                    : <ul className="notes">{notes.map((f) => (
                      <li key={f.id}>
                        <div className="note-h"><b>{t(`lines.${f.line}`)}</b> <span>{M(f.diff, true)} RSD</span> <span className={`tag ${stOf(dec, f.id) === "edited" ? "" : "approved"}`}>{t(`packTag.${stOf(dec, f.id)}`)}</span></div>
                        <p>{textOf(f)}</p>
                      </li>
                    ))}</ul>}
                </section>
              );
            })}
          </div>
        </div>
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="cf-bars">
              <div className="cf-bar"><label>{t("timeBefore")}</label><div><span className="cf-manual" style={{ width: "100%" }} /></div><b>{hh(th.before)}</b></div>
              <div className="cf-bar"><label>{t("timeAfter")}</label><div><span className="cf-auto" style={{ width: `${(th.after / th.before) * 100}%` }} /></div><b>{hh(th.after)}</b></div>
            </div>
            <StackTable
              className="cf-time"
              columns={[{ label: tc("client"), role: "party" }, { label: tc("before"), className: "num" }, { label: tc("after"), className: "num" }, { label: tc("saved"), role: "amount", className: "num" }, { label: tc("state"), role: "status" }]}
              rows={DATA.map((cl) => {
                const h = hours(cl, dec), ps = packState(cl);
                return { key: cl.id, cells: [<strong>{name(cl.id)}</strong>, hh(h.before), hh(h.after), hh(h.saved), <span className={`tag ${ps.cls}`}>{ps.txt}</span>] };
              })}
            />
            <p className="muted small">{t("timeNote")}</p>
          </div>
          <div className="card">
            <h3>{t("flowTitle")}</h3>
            <ol className="flow">{(t("flow", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ol>
            <h3 className="sect2">{t("raiTitle")}</h3>
            <ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </div>
        <div className="card">
          <h3>{t("auditTitle")}</h3>
          <p className="muted small">{t("auditLead")}</p>
          <ul className="audit" aria-live="polite">
            {log.length === 0 && <li className="muted">{t("auditEmpty")}</li>}
            {log.map((e, n) => {
              const f = findFlag(e.id);
              return (
                <li key={`${n}-${e.id}`}>
                  <span className="mono">{e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</span>{" "}
                  <span className={`tag ${e.action === "rejected" ? "rejected" : e.action === "undone" ? "" : "approved"}`}>{t(`auditAct.${e.action}`)}</span>{" "}
                  <strong>{name(f.c.id)}</strong> · {t(`lines.${f.line}`)}, {M(f.diff, true)} RSD <small className="muted">{t("auditUser")}</small>{" "}
                  <span className="aud-chg">{t(`status.${e.before}`)} → {t(`status.${e.after}`)}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <StepActions extra={<CsvExportButton label={t("export")} filename="cfo-pack-nov-2026.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", "cfo-dashboard");
    const stamp = (d: Date) => d.toISOString().replace("T", " ").slice(0, 19);
    const rows: (string | number)[][] = [["section", "client", "line", "variance_rsd", "variance_pct", "confidence", "status", "text", "decided_at", "decided_by"]];
    allFlags().forEach((f) => {
      const d = dec[f.id];
      rows.push(["note", clientById(f.c.id).name, en(`lines.${f.line}`), f.diff, f.pct.toFixed(1), confOf(f.id), stOf(dec, f.id), d?.text ?? en(`comments.${f.id}.text`), "", ""]);
    });
    log.slice().reverse().forEach((e) => {
      const f = findFlag(e.id);
      rows.push(["log", clientById(f.c.id).name, en(`lines.${f.line}`), f.diff, f.pct.toFixed(1), confOf(f.id), `${e.action} (${e.before} -> ${e.after})`, "", stamp(e.at), en("auditUser")]);
    });
    return rows;
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, clientView, comments, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/cfo-dashboard/help/" steps={steps} />;
}

export default function CfoDashboard() {
  return (
    <Routes>
      <Route index element={<ApiScreen load={api.cfoDashboard.get}>{(dto) => <Dashboard dto={dto} />}</ApiScreen>} />
      <Route path="help" element={<Help />} />
    </Routes>
  );
}
