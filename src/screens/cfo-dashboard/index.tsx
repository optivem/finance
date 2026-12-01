import type { CSSProperties } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { ClientPicker } from "@/module-template/ClientPicker";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { PrintButton, PrintHeader } from "@/module-template/PrintButton";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { formatDate, formatNumber, formatMonth, formatPct, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles, type KpiDelta } from "@/module-template/KpiTiles";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { DecisionButtons, actionClass, pageAction, type Suggested } from "@/module-template/DecisionButtons";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { CfoDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { bindData, dataOf, BASE, COST, LINES, allFlags, confOf, counts, findFlag, flags, hours, kpis, lineVal, stOf, totalHours, type Action, type Decision, type Flag, type Kpi, type LogEntry, type Status } from "./logic";
import { GmChart, RevChart } from "./Charts";
import { actingWho, useSession } from "@/lib/session";
import { SourceTrail } from "@/module-template/SourceTrail";
import "./style.css";

const GLYPH = { g: "✓", a: "◆", r: "▼" } as const;
const focusSoon = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());
/** The month the pack covers and the day its data is from. */
const MONTH = "2026-11-15", AS_OF = "2026-11-30";
const KPI_KEYS = ["rev", "gm", "ebitda", "cash", "dso", "dpo"] as const;

// Units written next to numbers (Serbian already in Cyrillic: these strings skip t()).
const UNITS = {
  en: { m: "M", h: "h", pp: "pp", d: "days" },
  de: { m: "Mio.", h: "Std.", pp: "PP", d: "Tage" },
  fr: { m: "M", h: "h", pp: "pts", d: "jours" },
  sr: { m: "мил.", h: "ч", pp: "п.п.", d: "дана" },
};

function Dashboard({ dto }: { dto: CfoDto }) {
  // A client signed in (#88) sees only their own company; the firm (and a visitor who has not signed in) sees every client.
  const who = actingWho(useSession());
  const scope = who?.side === "client" ? who.company : null;
  const data = scope ? { ...dto.data, DATA: dto.data.DATA.filter((c) => c.id === scope) } : dto.data;
  bindData(data);
  const { DATA, LOW_CONF } = data;
  const { t } = useTranslation("cfo-dashboard");
  const { tx, locale, lang } = useTx();
  const U = UNITS[lang];
  const [picked, setCur] = useClient("c1"); // the shared client choice (#128)
  const cur: ClientId = scope ?? picked;
  const [editing, setEditing] = useState<string | null>(null);
  const { decisions: dec, log, decide: put, decideMany, undo: drop } = useDecisionStore<Decision, LogEntry>({ saved: dto.state, save: api.cfoDashboard.save }); // log: newest first

  const nf = (n: number, d = 0) => formatNumber(Number(n.toFixed(d)) || 0, locale, d);
  const sgn = (n: number, d: number) => (Number(Math.abs(n).toFixed(d)) === 0 ? nf(0, d) : `${n > 0 ? "+" : "-"}${nf(Math.abs(n), d)}`);
  const pctS = (p: number) => (Number(Math.abs(p).toFixed(1)) === 0 ? formatPct(0, locale, 1) : `${p > 0 ? "+" : "-"}${formatPct(Math.abs(p), locale, 1)}`);
  const M = (n: number, signed = false) => `${signed ? sgn(n / 1e6, 1) : nf(n / 1e6, 1)} ${U.m}`;
  const hh = (n: number) => `${nf(n, 1)} ${U.h}`;
  const unitPp = U.pp, unitD = U.d;
  const month = (i: number) => t(`months.${i}`);
  const shown = (k: Kpi, v: number) => (k.key === "gm" ? formatPct(v, locale, 1) : k.kind === "d" ? `${nf(v)} ${unitD}` : M(v));
  const delta = (k: Kpi, b: number) => (k.kind === "pct" ? pctS(((k.act - b) / Math.abs(b)) * 100) : k.kind === "pp" ? `${sgn(k.act - b, 1)} ${unitPp}` : `${sgn(k.act - b, 0)} ${unitD}`);
  const name = (id: ClientId) => tx(clientById(id).name);

  const textOf = (f: Flag) => dec[f.id]?.text ?? t(`comments.${f.id}.text`);

  // Bulk accept (#129): open comments of the client shown in step 3 that are not low confidence. One audit entry per comment.
  const sel = useBulkSelection(flags(dataOf(cur)).filter((f) => stOf(dec, f.id) === "pending" && confOf(f.id) >= LOW_CONF).map((f) => f.id));
  const acceptMany = (ids: string[]) =>
    decideMany(ids, () => ({ status: "accepted" }), (id, prev): LogEntry => ({ at: new Date(), id, action: "accepted", before: prev?.status ?? "pending", after: "accepted" }));

  const record = (id: string, action: Action, after: Status, text?: string) => {
    const entry = (prev?: Decision): LogEntry => ({ at: new Date(), id, action, before: prev?.status ?? "pending", after });
    if (after === "pending") drop(id, entry);
    else put(id, { status: after, text: text ?? dec[id]?.text }, entry);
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

  const kpiItem = (k: Kpi, cid: ClientId) => (
    <li className="kr" key={k.key}>
      <div className="kr-top"><span className="kr-l">{t(`kpi.${k.key}`)}</span><b>{shown(k, k.act)}<SourceTrail figure={`cfo:${k.key}`} amount={k.act} label={`${name(cid)} · ${t(`kpi.${k.key}`)}`} client={cid} /></b></div>
      <div className="kr-sub">
        <span>{delta(k, k.bud)} {t("vsBud")} · {delta(k, k.oct)} {t("vsOct")}</span>
        <span className={`lt lt-${k.light}`}><i aria-hidden="true">{GLYPH[k.light]}</i>{t(`light.${k.light}`)}</span>
      </div>
    </li>
  );

  // Client × KPI matrix (#139): one row per client, the six headline figures with their traffic light. On screen a figure
  // jumps to that client's card; on paper (the CFO pack) the figures are plain text.
  const showCard = (id: ClientId) => {
    const el = document.getElementById(`cf-card-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  };
  const matrix = (live: boolean) => (
    <div className="cf-mx" tabIndex={live ? 0 : undefined} role={live ? "region" : undefined} aria-label={live ? t("mx.title") : undefined}>
      <StackTable
        className="cf-matrix"
        columns={[{ label: t("mx.client"), role: "party" }, ...KPI_KEYS.map((k) => ({ label: t(`mx.kpi.${k}`), role: "amount" as const, className: "num" }))]}
        rows={DATA.map((cl) => ({
          key: cl.id,
          cells: [<strong>{name(cl.id)}</strong>, ...kpis(cl).map((k) => {
            const v = shown(k, k.act), light = t(`light.${k.light}`);
            const body = <><span className="mx-v">{v}</span><span className={`mx-dot lt-${k.light}`} aria-hidden="true">{GLYPH[k.light]}</span><span className="sr-only">{light}</span></>;
            return live
              ? <button type="button" className="mx-cell" data-mx={`${cl.id}-${k.key}`} aria-label={t("mx.open", { client: name(cl.id), kpi: t(`kpi.${k.key}`), value: v, light })} onClick={() => showCard(cl.id)}>{body}</button>
              : <span className="mx-cell">{body}</span>;
          })],
        }))}
      />
    </div>
  );

  // ---- Step 1: overview ----
  const overview = ({ go }: StepNav) => {
    const c = counts(dec), th = totalHours(dec);
    // Portfolio figures against the previous month (#117: KPI tiles with a comparison where a previous period exists).
    const sum = (f: (x: (typeof DATA)[number]) => number) => DATA.reduce((n, x) => n + f(x), 0);
    const rev = sum((x) => x.act.rev), revOct = sum((x) => x.oct.rev), cash = sum((x) => x.cash[0]), cashOct = sum((x) => x.oct.cash);
    const vsOct = (now: number, prev: number): KpiDelta => {
      const p = ((now - prev) / Math.abs(prev)) * 100;
      return { value: `${nf(Math.abs(p), 1)}%`, vs: t("vsOct"), good: p >= 0, dir: p >= 0 ? "up" : "down" };
    };
    return (
      <>
        <StepHeading title={t("s0Title")} lead={scope ? t("scope.lead", { name: name(scope) }) : t("s0Lead")} />
        {scope && <p className="cf-scope" data-scope={scope}>{t("scope.note", { name: name(scope) })}</p>}
        <KpiTiles items={[
          { label: t("kPortRev"), value: nf(rev / 1e6, 1), unit: U.m, delta: vsOct(rev, revOct) },
          { label: t("kPortCash"), value: nf(cash / 1e6, 1), unit: U.m, delta: vsOct(cash, cashOct) },
          { label: t("common:kpi.clients"), value: DATA.length }, { label: t("kFlagged"), value: c.total, tone: "ai" },
          { label: t("kReview"), value: c.pending, state: { done: c.total - c.pending, total: c.total, attention: c.pending } }, { label: t("kSaved"), value: nf(th.saved, 1), unit: U.h },
        ]} />
        {!scope && <NeedsAttention />}
        <div className="card cf-mx-card">
          <h3>{t("mx.title")}</h3>
          <p className="muted small">{t("mx.lead")}</p>
          {matrix(true)}
        </div>
        <h3 className="sect">{t("clientsTitle")}</h3>
        <div className="cl-grid">
          {DATA.map((cl) => {
            const k = kpis(cl), red = k.filter((x) => x.light === "r").length, ps = packState(cl);
            return (
              <article className="cl-card" key={cl.id} id={`cf-card-${cl.id}`} tabIndex={-1} aria-label={name(cl.id)}>
                <div className="cl-head">
                  <div><h4>{name(cl.id)}</h4><small>{tx(t(`sectors.${cl.id}`))}</small></div>
                  <Button variant="mini" className={pageAction(false)} aria-label={`${t("open")}: ${name(cl.id)}`} onClick={() => { setCur(cl.id); go(1); }}>{t("open")}</Button>
                </div>
                <p className="cl-state"><span className={`tag ${ps.cls}`}>{ps.txt}</span>{red > 0 && <span className="tag rejected">{t("offTrack", { n: red })}</span>}</p>
                <ul className="krs">{k.map((x) => kpiItem(x, cl.id))}</ul>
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
        {!scope && <ClientPicker value={cur} onChange={(id) => { setCur(id); setEditing(null); }} />}
        <ul className="krs wide">{k.map((x) => kpiItem(x, cur))}</ul>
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
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {!scope && <ClientPicker value={cur} onChange={(id) => { setCur(id); setEditing(null); sel.clear(); }} />}
        {fl.length > 0 && <div className="q-tools"><SelectAll sel={sel} /></div>}
        <div className="ai-list">
          {!fl.length && <div className="card clear-note"><p><span aria-hidden="true">✓</span> {t("s2None")}</p></div>}
          {fl.map((f) => {
            const s = stOf(dec, f.id), conf = confOf(f.id), low = conf < LOW_CONF;
            const isEd = editing === f.id;
            // One filled action per row (#135): Accept for a confident draft, Edit for a low-confidence one.
            const sug: Suggested = low ? "other" : "accept";
            const edit = sug === "other"
              ? <Button className={actionClass("other", sug)} data-edit={f.id} onClick={() => setEditing(f.id)}>{t("edit")}</Button>
              : <Button variant="link" data-edit={f.id} onClick={() => setEditing(f.id)}>{t("edit")}</Button>;
            return (
              <article key={f.id} className={`ai ${s} ${low ? "flag" : ""}`}>
                <div className="ai-row">
                  <RowPick sel={sel} id={f.id} label={`${t(`lines.${f.line}`)}, ${M(f.diff, true)} RSD`} />
                  <div className="ai-main">
                    <div className="ai-kind">{t(`lines.${f.line}`)}</div>
                    <div className="ai-line"><strong>{M(f.diff, true)} RSD</strong> ({sgn(f.pct, 1)}%) {t("againstBud")}</div>
                    {isEd ? (
                      <>
                        <label className="ed-l" htmlFor={`ed-${f.id}`}>{t("editLabel")}</label>
                        <textarea id={`ed-${f.id}`} rows={4} data-ta={f.id} defaultValue={textOf(f)} autoFocus />
                        <div className="ai-btns">
                          <Button variant="ok" className="fill" onClick={() => saveEdit(f.id)}>{t("save")}</Button>
                          <Button variant="no" className="out" onClick={() => { setEditing(null); focusSoon(`[data-edit="${f.id}"]`); }}>{t("common:template.cancel")}</Button>
                        </div>
                      </>
                    ) : <p className="ai-text">{textOf(f)}</p>}
                    <p className="ai-reason small"><b>{t("reason")}:</b> {t(`comments.${f.id}.reason`)}</p>
                    {low && <p className="why small"><span aria-hidden="true">▼</span> {t("lowFlag")}</p>}
                    {s === "rejected" && <p className="muted small">{t("left")}</p>}
                  </div>
                  <div className="ai-side">
                    <ConfidenceChip value={conf} />
                    <ConfidenceMeter value={conf} label={t("conf")} />
                    {!isEd && (
                      <DecisionButtons decision={s === "pending" ? null : s === "rejected" ? "rejected" : "accepted"} suggested={sug} oneRow
                        labels={{ accept: t("accept"), reject: t("common:template.reject"), undo: t("common:template.undo"), accepted: t(`status.${s}`), rejected: t(`status.${s}`) }}
                        other={edit}
                        acceptAttrs={{ "data-accept": f.id }} undoAttrs={{ "data-undo": f.id }}
                        onAccept={() => decide(f.id, "accepted")} onReject={() => decide(f.id, "rejected")} onUndo={() => decide(f.id, "undone")} />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <BulkConfirmBar sel={sel} action={(n) => t("bulkAccept", { count: n })} onConfirm={acceptMany}
          items={fl.map((f) => ({ id: f.id, label: t(`lines.${f.line}`), detail: `${M(f.diff, true)} RSD` }))} />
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
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<>
          <PrintButton variant="default" className={pageAction(false)} />
          <CsvExportButton variant="default" className={pageAction(false)} label={t("export")} filename="cfo-pack-nov-2026.csv" columns={csvCols} data={csvData} />
        </>} />
        <PrintHeader title={t("printTitle")} client={scope ? name(scope) : t("printAll", { n: DATA.length })}
          period={formatMonth(MONTH, locale, { long: true })} asOf={formatDate(AS_OF, locale)} />
        <div className="noprint"><KpiTiles items={[
          { label: t("kDecided"), value: `${decided} / ${c.total}`, state: { done: decided, total: c.total } }, { label: t("kNotes"), value: c.accepted + c.edited },
          { label: t("kLeft"), value: c.rejected, state: { done: 0, total: 0, attention: c.rejected } }, { label: t("kHours"), value: nf(th.saved, 1), unit: U.h }, { label: t("kPct"), value: formatPct(pct, locale) },
        ]} /></div>
        <div className="print-only cf-print-mx">
          <h3>{t("mx.title")}</h3>
          {matrix(false)}
        </div>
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
        <div className="grid2 noprint">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("timeBefore")}</label><div><span className="b-manual" /></div><b>{hh(th.before)}</b></div>
              <div className="bar"><label>{t("timeAfter")}</label><div><span className="b-auto" style={{ "--w": `${(th.after / th.before) * 100}%` } as CSSProperties} /></div><b>{hh(th.after)}</b></div>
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
            <h3 className="sect2">{t("common:rai.title")}</h3>
            <ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </div>
        <div className="noprint"><AuditLog rows={log.map((e, n): AuditRow => {
          const f = findFlag(e.id);
          return {
            key: `${n}-${e.id}`, time: formatTime(e.at, locale, true),
            action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "rejected" ? "rejected" : e.action === "undone" ? "" : "approved",
            title: name(f.c.id), subject: `${t(`lines.${f.line}`)}, ${M(f.diff, true)} RSD`, by: t("auditUser"),
            change: `${t(`status.${e.before}`)} → ${t(`status.${e.after}`)}`,
          };
        })} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} /></div>

        <StepActions />
      </>
    );
  };

  // CSV (#131): one line per comment, then one per logged decision, in the active language.
  interface CsvLine { section: "note" | "log"; f: Flag; status: string; text: string; at?: Date; by?: string }
  const csvCols: CsvColumn<CsvLine>[] = [
    { header: t("csv.section"), value: (r) => t(`csv.${r.section}`) },
    { header: t("csv.client"), value: (r) => name(r.f.c.id) },
    { header: t("csv.line"), value: (r) => t(`lines.${r.f.line}`) },
    { header: t("csv.variance"), value: (r) => r.f.diff, type: "number", decimals: 0 },
    { header: t("csv.variancePct"), value: (r) => r.f.pct, type: "number", decimals: 1 },
    { header: t("csv.confidence"), value: (r) => confOf(r.f.id), type: "number", decimals: 0 },
    { header: t("csv.status"), value: (r) => r.status },
    { header: t("csv.text"), value: (r) => r.text },
    { header: t("csv.decidedAt"), value: (r) => r.at, type: "datetime" },
    { header: t("csv.decidedBy"), value: (r) => r.by },
  ];
  const csvData = (): CsvLine[] => [
    ...allFlags().map((f): CsvLine => ({ section: "note", f, status: t(`status.${stOf(dec, f.id)}`), text: textOf(f) })),
    ...log.slice().reverse().map((e): CsvLine => ({
      section: "log", f: findFlag(e.id), status: `${t(`auditAct.${e.action}`)}: ${t(`status.${e.before}`)} → ${t(`status.${e.after}`)}`, text: "", at: e.at, by: t("auditUser"),
    })),
  ];

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, clientView, comments, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/cfo-dashboard/help/" steps={steps} />;
}

export default function CfoDashboard() {
  return moduleRoutes("cfo-dashboard", <ApiScreen load={api.cfoDashboard.get}>{(dto) => <Dashboard dto={dto} />}</ApiScreen>);
}
