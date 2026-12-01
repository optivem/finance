import { Fragment, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { FsDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { BS_DATES, FILING_DUE, FS_CLIENTS, LOW_CONF, USER, VAR_MIN_RSD, VAR_PCT, type FsClient } from "./data";
import {
  STMTS, accountsOf, bankKey, bindData, explanations, flags, kpis, openChecks, signKey, statement, ties,
  type Dec, type Flag, type Line, type LogRow, type Period, type Stmt,
} from "./logic";
import { SourceTrail } from "@/module-template/SourceTrail";
import { hasTrail } from "@/mocks/lineage";
import { PrintButton, PrintHeader } from "@/module-template/PrintButton";
import { pageAction } from "@/module-template/DecisionButtons";
import { formatDate, formatInt, formatMoney, formatPct } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import "./style.css";

/** The ledger date the statements are built on (the last balance sheet date). */
const AS_OF = BS_DATES[BS_DATES.length - 1];
const FILE: Record<Stmt, string> = { bs: "balance-sheet", is: "income-statement", cf: "cash-flow" };

function Statements({ dto }: { dto: FsDto }) {
  bindData(dto.data);
  const { t } = useTranslation("financial-statements");
  const { locale, tx } = useTx();
  const { decisions: decs, log, decide: put, undo: drop } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.financialStatements.save });
  const [cur, setCur] = useState<FsClient>("c1");
  const [stmt, setStmt] = useState<Stmt>("bs");
  const [period, setPeriod] = useState<Period>("ytd");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const pickId = useId();

  // Numbers and dates through src/lib/format.ts (#130); month names have no shared helper yet.
  const nf = (n: number) => formatInt(n, locale);
  const sgn = (n: number) => (Math.round(n) > 0 ? "+" : "") + formatInt(n, locale);
  const pctS = (n: number) => (n > 0 ? "+" : "") + formatPct(n, locale, 1);
  const rsd = (n: number) => t("rsd", { v: nf(n) });
  const mil = (n: number) => formatMoney(Math.abs(n) / 1e6, locale);
  const name = (c: FsClient) => tx(clientById(c).name);
  const day = (iso: string) => formatDate(iso, locale);
  const mon = (y: number, m: number, withYear: boolean) =>
    new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(locale, { month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
  /** Column headings: the balance sheet at a date, the other two for the month or January to November. */
  const colLabel = (st: Stmt, p: Period, y: number) =>
    st === "bs" ? day(`${y}-11-30`) : p === "month" ? mon(y, 11, true) : `${mon(y, 1, false)}–${mon(y, 11, true)}`;
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const signed = (c: FsClient) => !!decs[signKey(c)];

  const fl = flags(cur), tie = ties(cur), isSigned = signed(cur);
  const flagged = new Set(fl.map((f) => `${f.stmt}.${f.line}`));
  const K = kpis(decs);

  // ---- Decisions (each one goes to the decision log) ----
  const now = () => new Date();
  const accept = (key: string) => put(key, { action: "accepted" }, (prev) => ({ at: now(), id: key, action: "accepted", before: prev?.action ?? "pending", after: "accepted" }));
  const saveEdit = (key: string, text: string) => put(key, { action: "edited", text }, (prev) => ({ at: now(), id: key, action: "edited", before: prev?.action ?? "pending", after: "edited", text }));
  const undo = (key: string) => drop(key, (prev) => ({ at: now(), id: key, action: "undone", before: prev?.action ?? "pending", after: "pending" }));
  const sign = (c: FsClient) => put(signKey(c), { action: "signed" }, () => ({ at: now(), id: signKey(c), action: "signed", before: "pending", after: "signed" }));
  const reopen = (c: FsClient) => drop(signKey(c), () => ({ at: now(), id: signKey(c), action: "reopened", before: "signed", after: "pending" }));

  const picker = (
    <div className="picker">
      <label htmlFor={pickId}>{t("common:template.clientLabel")}</label>
      <select id={pickId} value={cur} onChange={(e) => { setCur(e.target.value as FsClient); setEditing(null); }}>
        {FS_CLIENTS.map((c) => <option key={c} value={c}>{name(c)}</option>)}
      </select>
    </div>
  );
  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kReady"), value: `${K.ready} / ${K.clients}`, tone: "good" },
      { label: t("kOpen"), value: K.open, tone: "warn" },
      { label: t("kExplained"), value: `${K.explained} / ${K.toExplain}`, tone: "ai" },
    ]} />
  );

  // ---- Step 1: the statements with drill-down ----
  const table = (st: Stmt, p: Period) => {
    const lines = statement(cur, st, p);
    const cell = (n: number, cls = "") => <td className={`num ${cls}`}>{nf(n)}</td>;
    const change = (l: { cur: number; ly: number }) => (
      <>
        <td className="num">{sgn(l.cur - l.ly)}</td>
        <td className="num">{l.ly ? pctS(((l.cur - l.ly) / Math.abs(l.ly)) * 100) : "–"}</td>
      </>
    );
    return (
      <div className="fs-scroll" role="region" aria-label={t(`stmt.${st}`)} tabIndex={0}>
        <table className="fs-t" data-stmt={st}>
          <thead>
            <tr>
              <th scope="col">{t("cols.line")}</th>
              <th scope="col" className="num">{colLabel(st, p, 2026)}</th>
              <th scope="col" className="num">{colLabel(st, p, 2025)}</th>
              <th scope="col" className="num">{t("cols.change")}</th>
              <th scope="col" className="num">{t("cols.pct")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l: Line) => {
              const id = l.row.id, k = `${st}.${id}`;
              if (l.row.type === "head") return <tr key={id} className="fs-head"><th scope="rowgroup" colSpan={5}><span>{t(`lines.${id}`)}</span></th></tr>;
              if (l.row.type !== "line") return <tr key={id} className={`fs-${l.row.type}`} data-row={id}><th scope="row">{t(`lines.${id}`)}</th>{cell(l.cur)}{cell(l.ly)}{change(l)}</tr>;
              const isOpen = !!open[k], hot = p === "ytd" && flagged.has(k);
              return (
                <Fragment key={id}>
                  <tr className={`fs-line ${hot ? "fs-hot" : ""}`} data-row={id}>
                    <th scope="row">
                      <button type="button" className="fs-drill" aria-expanded={isOpen} data-drill={id} onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}>
                        <i aria-hidden="true">{isOpen ? "▾" : "▸"}</i><span>{t(`lines.${id}`)}</span>
                      </button>
                      {hot && <span className="tag warn fs-flagtag">{t("flagTag")}</span>}
                    </th>
                    {cell(l.cur)}{cell(l.ly)}{change(l)}
                  </tr>
                  {isOpen && accountsOf(cur, st, l.row, p).map((a) => (
                    <tr key={`${id}-${a.code}`} className="fs-acc" data-acc={a.code}>
                      <th scope="row"><span className="mono">{a.code}</span> {t(`acc.${a.code}`)}</th>
                      {cell(a.cur)}{cell(a.ly)}{change(a)}
                    </tr>
                  ))}
                  {isOpen && l.cur !== 0 && hasTrail(`fs:${id}`) && (
                    <tr className="fs-acc fs-trail noprint" data-trail={id}>
                      <th scope="row" colSpan={5}><span>{t("common:trail.title")}</span><SourceTrail figure={`fs:${id}`} amount={l.cur * 1000} label={t(`lines.${id}`)} client={cur} /></th>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const statementsStep = () => {
    const cashTie = tie.find((x) => x.id === "cashFlow")!;
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={<>
          <PrintButton variant="default" className={pageAction(false)} />
          <CsvExportButton variant="default" className={pageAction(false)} label={t(`csv.${stmt}`)} filename={`${FILE[stmt]}-${cur}-${period}-2026-11.csv`} columns={csvCols(stmt)} data={() => csvData(stmt)} />
        </>} />
        <PrintHeader title={`${t(`stmt.${stmt}`)} · ${name(cur)}`} client={name(cur)}
          period={stmt === "bs" ? colLabel(stmt, period, 2026) : `${colLabel(stmt, period, 2026)} (${t(`period.${period}`)})`} asOf={day(AS_OF)} />
        <div className="noprint">{kpiTiles()}</div>
        <div className="noprint">{picker}</div>
        <div className="fs-bar noprint">
          <div className="tabs" role="tablist" aria-label={t("stmtLabel")}>
            {STMTS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={stmt === s} className={stmt === s ? "on" : undefined} data-tab={s} onClick={() => setStmt(s)}>{t(`stmt.${s}`)}</button>
            ))}
          </div>
          <div className="tabs" role="group" aria-label={t("periodLabel")}>
            {(["month", "ytd"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={period === p} className={period === p ? "on" : undefined} data-period={p} onClick={() => setPeriod(p)}>{t(`period.${p}`)}</button>
            ))}
          </div>
        </div>
        <div className="card" data-tour="fs-statement">
          <h3 className="noprint">{t(`stmt.${stmt}`)} · {name(cur)}</h3>
          <p className="muted small">{t("unit")} {t(`note.${stmt}`)}</p>
          {table(stmt, period)}
          <p className="muted small noprint">{t("drillNote")}</p>
          {stmt === "cf" && (
            <p className={`fs-tie ${cashTie.ok ? "ok" : "bad"}`} role="status">
              <span aria-hidden="true">{cashTie.ok ? "✓" : "✗"}</span> {t("cfTie", { v: rsd(cashTie.b) })}
            </p>
          )}
          {stmt !== "cf" && period === "ytd" && flagged.size > 0 && <p className="muted small noprint">{t("flagNote", { pct: formatPct(VAR_PCT, locale), min: nf(VAR_MIN_RSD) })}</p>}
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: checks and explanations ----
  const textOf = (key: string, draft: string) => decs[key]?.text ?? draft;
  const draftOf = (f: Flag) => {
    const v = { amt: mil(f.d), pct: f.pct === null ? "–" : formatPct(Math.abs(f.pct), locale) };
    return f.scripted ? t(`expl.${f.key}`, v) : t("generic", { ...v, line: t(`lines.${f.line}`), dir: t(f.d > 0 ? "up" : "down") });
  };
  const decisionCard = (key: string, kind: string, headline: string, draft: string, basis: string, conf: number) => {
    const d = decs[key], isEd = editing === key, low = conf < LOW_CONF;
    const st = d?.action ?? "pending";
    return (
      <article key={key} className={`ai ${d ? "approved" : ""} ${low ? "flag" : ""}`} data-check={key}>
        <div className="ai-row">
          <div className="ai-main">
            <div className="ai-kind">{kind} · <span className={`tag ${d ? "approved" : "warn"}`}>{t(`status.${st}`)}</span></div>
            <div className="ai-line"><strong>{headline}</strong></div>
            {isEd ? (
              <>
                <label className="ed-l" htmlFor={`ed-${key}`}>{t("editLabel")}</label>
                <textarea id={`ed-${key}`} className="fs-ta" rows={4} data-ta={key} defaultValue={textOf(key, draft)} autoFocus />
                <div className="ai-btns">
                  <Button variant="ok" onClick={() => {
                    const v = document.querySelector<HTMLTextAreaElement>(`[data-ta="${key}"]`)?.value.trim() ?? "";
                    if (v) { saveEdit(key, v); setEditing(null); }
                  }}>{t("save")}</Button>
                  <Button variant="ghost" onClick={() => setEditing(null)}>{t("common:template.cancel")}</Button>
                </div>
              </>
            ) : <p className="fs-text">{textOf(key, draft)}</p>}
            <p className="small"><b>{t("basisLabel")}:</b> {basis}</p>
            {low && <p className="why small"><span aria-hidden="true">▼</span> {t("lowFlag")}</p>}
          </div>
          <div className="ai-side">
            <ConfidenceChip value={conf} />
            <ConfidenceMeter value={conf} label={t("draftBy")} />
            {!isEd && (
              <div className="ai-btns">
                {isSigned ? <p className="muted small">{t("lockedNote")}</p> : d ? (
                  <>
                    <Button variant="ghost" onClick={() => setEditing(key)}>{t("edit")}</Button>
                    <Button variant="link" data-undo={key} onClick={() => undo(key)}>{t("common:template.undo")}</Button>
                  </>
                ) : (
                  <>
                    <Button variant="ok" data-accept={key} onClick={() => accept(key)}>{t("accept")}</Button>
                    <Button variant="ghost" onClick={() => setEditing(key)}>{t("edit")}</Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  const checksStep = () => {
    const bank = tie.find((x) => x.id === "bank")!;
    const open = openChecks(cur, decs);
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {kpiTiles()}
        {picker}
        <div className="card">
          <h3>{t("tiesTitle")}</h3>
          <ul className="fs-ties">
            {tie.map((x) => {
              const explained = !x.ok && x.id === "bank" && !!decs[bankKey(cur)];
              return (
                <li key={x.id} className={x.ok ? "ok" : explained ? "expl" : "bad"} data-tie={x.id}>
                  <span className="fs-mark" aria-hidden="true">{x.ok ? "✓" : explained ? "◆" : "✗"}</span>
                  <div>
                    <strong>{t(`tie.${x.id}`)}</strong>
                    <p className="small muted">{t(`tieText.${x.id}`, { a: rsd(x.a), b: rsd(x.b) })}</p>
                    <span className={`tag ${x.ok ? "approved" : explained ? "approved" : "rejected"}`}>
                      {x.ok ? t("tieOk") : explained ? t("tieExplained") : t("tieDiff", { v: rsd(Math.abs(x.diff)) })}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        {open === 0 && (
          <div className="done-card" role="status">
            <h3>{t("allClear")}</h3>
            <p>{isSigned ? t("allClearSigned") : t("allClearText")}</p>
          </div>
        )}
        <div className="ai-list">
          {!bank.ok && decisionCard(bankKey(cur), t("tie.bank"), t("bankHead", { v: rsd(Math.abs(bank.diff)) }),
            t(`expl.${bankKey(cur)}`, { v: rsd(Math.abs(bank.diff)) }), t("bankBasis", { a: rsd(bank.a), b: rsd(bank.b) }), dto.data.CONF[bankKey(cur)] ?? dto.data.CONF_GENERIC)}
          {fl.map((f) => decisionCard(f.key, `${t(`stmt.${f.stmt}`)} · ${t(`lines.${f.line}`)}`,
            t("flagHead", { d: `${f.d > 0 ? "+" : "−"}${mil(f.d)}`, pct: f.pct === null ? "–" : pctS(f.pct) }),
            draftOf(f), t("flagBasis", { cur: rsd(f.cur), ly: rsd(f.ly), pct: formatPct(VAR_PCT, locale), min: nf(VAR_MIN_RSD) }), f.conf))}
          {fl.length === 0 && bank.ok && <div className="card"><p><span aria-hidden="true">✓</span> {t("noFlags")}</p></div>}
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 3: sign-off, export and the log ----
  const label = (id: string) => {
    if (id.startsWith("sign.")) return t("statementsWord");
    const [, line] = id.split(".");
    return line === "bank" ? t("tie.bank") : t(`lines.${line}`);
  };
  const clientOfId = (id: string) => (id.startsWith("sign.") ? id.slice(5) : id.split(".")[0]) as FsClient;
  const auditRows = (): AuditRow[] => log.map((e, n) => ({
    key: String(n),
    time: new Date(e.at).toLocaleTimeString(locale, { hour12: false }),
    action: e.action,
    actionLabel: t(`audit.${e.action}`),
    tone: e.action === "signed" || e.action === "accepted" ? "approved" : e.action === "edited" ? "prog" : "warn",
    title: name(clientOfId(e.id)),
    subject: label(e.id),
    by: tx(USER),
    change: `${t(`status.${e.before ?? "pending"}`)} → ${t(`status.${e.after ?? "pending"}`)}`,
    reason: e.text,
  }));

  // CSV (#131): headers in the active language, amounts in RSD with its decimal mark; a line, then the accounts behind it.
  interface CsvRow { stmt: Stmt; line: string; code: string; acc: string; cur: number; ly: number }
  const csvData = (st: Stmt): CsvRow[] => statement(cur, st, period).filter((l) => l.row.type !== "head").flatMap((l) => [
    { stmt: st, line: t(`lines.${l.row.id}`), code: "", acc: "", cur: l.cur * 1000, ly: l.ly * 1000 },
    ...(l.row.type === "line" ? accountsOf(cur, st, l.row, period).map((a) => ({ stmt: st, line: t(`lines.${l.row.id}`), code: a.code, acc: t(`acc.${a.code}`), cur: a.cur * 1000, ly: a.ly * 1000 })) : []),
  ]);
  const csvCols = (st: Stmt): CsvColumn<CsvRow>[] => [
    { header: t("common:template.clientLabel"), value: () => name(cur) },
    { header: t("stmtLabel"), value: (r) => t(`stmt.${r.stmt}`) },
    { header: t("cols.line"), value: (r) => r.line },
    { header: t("csvCols.account"), value: (r) => r.code, type: "text" },
    { header: t("csvCols.accountName"), value: (r) => r.acc },
    { header: t("csvCols.rsd", { col: colLabel(st, period, 2026) }), value: (r) => r.cur, type: "number", decimals: 0 },
    { header: t("csvCols.rsd", { col: colLabel(st, period, 2025) }), value: (r) => r.ly, type: "number", decimals: 0 },
    { header: t("csvCols.changeRsd"), value: (r) => r.cur - r.ly, type: "number", decimals: 0 },
    { header: t("cols.pct"), value: (r) => (r.ly ? ((r.cur - r.ly) / Math.abs(r.ly)) * 100 : null), type: "number", decimals: 1 },
  ];

  const signStep = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      {kpiTiles()}
      <div className="fs-clients">
        {FS_CLIENTS.map((c) => {
          const o = openChecks(c, decs), ex = explanations(c, decs), s = signed(c);
          return (
            <article key={c} className={`card fs-client ${s ? "signed" : ""}`} data-client={c}>
              <h3>{name(c)}</h3>
              <p className="small muted">{t(`common:clients.${c}.sector`)}</p>
              <p><span className={`tag ${s ? "approved" : o ? "warn" : "prog"}`}>{s ? t("status.signed") : o ? t("openN", { count: o }) : t("readyToSign")}</span></p>
              <p className="small">{t("explainedN", { done: ex.done, total: ex.total })}</p>
              <div className="ai-btns">
                {s ? <Button variant="ghost" data-reopen={c} onClick={() => reopen(c)}>{t("reopen")}</Button>
                  : <Button variant="ok" data-sign={c} disabled={o > 0} onClick={() => sign(c)}>{t("signBtn")}</Button>}
                {!s && o > 0 && <Button variant="link" onClick={() => { setCur(c); go(1); }}>{t("toChecks")}</Button>}
              </div>
            </article>
          );
        })}
      </div>
      <div className="card">
        <h3>{t("exportTitle")}</h3>
        <p className="muted small">{t("exportLead", { client: name(cur), period: t(`period.${period}`) })}</p>
        {picker}
        <div className="fs-exports">
          {STMTS.map((s) => (
            <CsvExportButton key={s} variant="default" className={pageAction(false)} label={t(`csv.${s}`)} filename={`${FILE[s]}-${cur}-${period}-2026-11.csv`} columns={csvCols(s)} data={() => csvData(s)} />
          ))}
        </div>
      </div>
      <div className="card">
        <h3>{t("aprTitle")}</h3>
        <ul className="rai">{arr("apr").map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="muted small">{t("aprDue", { date: day(FILING_DUE) })}</p>
      </div>
      <AuditLog rows={auditRows()} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <StepActions />
    </>
  );

  const labels = arr("steps");
  const steps = [statementsStep, checksStep, signStep].map((render, n) => ({ label: labels[n], render }));
  return <div className="fs"><ModulePage title={t("appName")} helpTo="/financial-statements/help/" steps={steps} /></div>;
}

export default function FinancialStatements() {
  return moduleRoutes("financial-statements", <ApiScreen load={api.financialStatements.get}>{(dto) => <Statements dto={dto} />}</ApiScreen>);
}
