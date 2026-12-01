import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { CLIENT_IDS, clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import type { ComplianceDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { OWNERS, STATUSES, TODAY, USER, type Status } from "./data";
import {
  KINDS, NOTE_MAX, addDays, weekOf, REF_MAX, REF_MIN, bindData, kpis, monthGrid, monthsOf, noteProblem, refExample, refProblem, rows as buildRows,
  type Dec, type Extra, type Kind, type LogRow, type NoteProblem, type RefProblem, type Row,
} from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "compliance-calendar"; // i18n namespace (the same literal is passed to useTranslation, which the key check reads)
const TONE: Record<Status, string> = { notStarted: "", inProgress: "prog", waiting: "warn", filed: "approved" };
const WIDE = "(min-width: 768px)";

/** True from 768px: the calendar grid is offered there; below it the list is shown. */
function useWide() {
  const get = () => typeof window !== "undefined" && !!window.matchMedia?.(WIDE).matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

type Form = { id: string; mode: "file" | "note"; text: string; err: RefProblem | NoteProblem | null } | null;
interface Filters { client: ClientId | ""; owner: string; kind: Kind | ""; status: Status | "open" | "" }

function Tracker({ dto }: { dto: ComplianceDto }) {
  bindData(dto.data);
  const { t } = useTranslation("compliance-calendar");
  const { locale, tx } = useTx();
  const store = useDecisionStore<Dec, LogRow, Extra>({ saved: dto.state, save: api.complianceCalendar.save });
  const { decisions, log, update } = store;
  const list = buildRows(decisions, TODAY);
  const K = kpis(list, TODAY);
  const months = monthsOf(list);
  const wide = useWide();

  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(null);
  const [filters, setFilters] = useState<Filters>({ client: "", owner: "", kind: "", status: "" });
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const showCal = wide && view === "calendar";

  // ---- Formatting ----
  const date = (iso: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
    new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const monthName = (ym: string) => date(`${ym}-01`, { month: "long", year: "numeric" });
  let regions: Intl.DisplayNames | null = null;
  try { regions = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* codes only */ }
  const countryName = (c: string) => regions?.of(c) ?? c;
  const cname = (c: ClientId) => tx(clientById(c).name);
  const form_ = (r: Row) => (r.d.country === "RS" ? tx(r.d.form) : <span lang={r.d.country.toLowerCase()}>{r.d.form}</span>);
  const period = (r: Row) => (r.d.period.length === 4 ? t("yearPeriod", { y: r.d.period }) : monthName(r.d.period));
  const statusTag = (s: Status) => <span className={`tag ${TONE[s]}`}>{t(`status.${s}`)}</span>;
  const riskText = (r: Row) => (r.risk === "overdue" ? t("risk.overdue", { count: -r.wd }) : r.risk === "soon" ? (r.wd === 0 ? t("risk.today") : t("risk.soon", { count: r.wd })) : t("risk.waiting"));
  const whenText = (r: Row) => (r.status === "filed"
    ? t(r.onTime ? "filedOnTime" : "filedLate", { date: date(r.filedOn!) })
    : r.wd < 0 ? t("wdOver", { count: -r.wd }) : r.wd === 0 ? t("dueToday") : t("wdLeft", { count: r.wd }));
  const obligation = (r: Row) => <>{t(`kind.${r.d.kind}`)} · {form_(r)}{r.d.country !== "RS" && <> ({countryName(r.d.country)})</>}</>;
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];

  // ---- Changes: each one goes to the decision log ----
  const now = () => new Date();
  const change = (r: Row, fn: (d: Dec) => Dec, entry: Omit<LogRow, "at" | "id">) => update((s) => {
    const next = fn({ ...(s.decisions[r.d.id] ?? {}) });
    const decisions = { ...s.decisions };
    if (Object.keys(next).length) decisions[r.d.id] = next; else delete decisions[r.d.id];
    return { ...s, decisions, log: [{ at: now(), id: r.d.id, ...entry }, ...s.log] };
  });
  const setStatus = (r: Row, to: Status) => to !== r.status && change(r, (d) => ({ ...d, status: to }), { action: "status", before: r.status, after: to });
  const reassign = (r: Row, to: string) => to !== r.owner && change(r, (d) => ({ ...d, owner: to }), { action: "owner", before: r.owner, after: to });
  const markFiled = (r: Row, ref: string) => change(r, (d) => ({ ...d, status: "filed", ref, filedOn: TODAY }), { action: "filed", before: r.status, after: ref });
  // Undo a filing made here: the deadline goes back to its starting status.
  const unfile = (r: Row) => {
    const back: Status = dto.data.SEED[r.d.id]?.status ?? (r.d.due < TODAY ? "filed" : "notStarted");
    change(r, ({ status: _s, ref: _r, filedOn: _f, ...d }) => d, { action: "unfiled", before: "filed", after: back });
  };
  const addNote = (r: Row, text: string) => change(r, (d) => ({ ...d, notes: [...(d.notes ?? []), { at: now(), by: USER, text }] }), { action: "note", text });

  const toggle = (id: string) => { setOpenId((o) => (o === id ? null : id)); setForm(null); };
  const submit = (r: Row) => {
    if (!form) return;
    if (form.mode === "file") {
      const err = refProblem(form.text);
      if (err) { setForm({ ...form, err }); return; }
      markFiled(r, form.text.trim());
    } else {
      const err = noteProblem(form.text);
      if (err) { setForm({ ...form, err }); return; }
      addNote(r, form.text.trim());
    }
    setForm(null);
  };

  // ---- The check message: what was seen and what was expected (#108) ----
  const checkMsg = (r: Row) => {
    if (!form?.err) return null;
    const seen = form.text.trim();
    const e = form.err;
    const what = form.mode === "file"
      ? e.code === "chars" ? <>{t("check.refChars")} <span className="mono">{e.bad.replace(/ /g, "␣")}</span></> : t(`check.ref_${e.code}`, { n: "n" in e ? e.n : 0 })
      : t(`check.note_${e.code}`, { n: "n" in e ? e.n : 0 });
    return (
      <ValidationIssue id={`err-${r.d.id}`} alert issue={`${form.mode}_${e.code}`} field={what} source="user" mono={form.mode === "file"}
        seen={seen ? `"${seen.length > 60 ? seen.slice(0, 60) + "…" : seen}"` : ""}
        expected={form.mode === "file"
          ? <>{t("check.refExpected", { min: REF_MIN, max: REF_MAX })} {t("check.example")} <span className="mono">{refExample(r.d)}</span></>
          : t("check.noteExpected", { max: NOTE_MAX })} />
    );
  };

  // ---- One deadline: summary line, and when open its details and actions ----
  const card = (r: Row, showRisk = true) => {
    const open = openId === r.d.id;
    const f = form && form.id === r.d.id ? form : null;
    const fid = (s: string) => `${s}-${r.d.id}`;
    return (
      <article key={r.d.id} className={`cc-item ${r.risk ? "risk" : ""} ${r.status === "filed" ? "filed" : ""}`} data-id={r.d.id}>
        <div className="cc-sum">
          <div className="cc-date" aria-hidden="true"><b>{date(r.d.due, { day: "numeric" })}</b><small>{date(r.d.due, { month: "short" })}</small></div>
          <div className="cc-main">
            <strong>{cname(r.d.client)}</strong>
            <p className="small">{obligation(r)} · {period(r)}</p>
            <p className="small cc-tags">
              {statusTag(r.status)}
              {r.risk && showRisk && <span className="tag rejected cc-risk" data-risk={r.risk}>⚠ {t("atRisk")}: {riskText(r)}</span>}
              <span className="muted">{t("dueOn", { date: date(r.d.due, { weekday: "short", day: "numeric", month: "short" }) })} · {whenText(r)}</span>
            </p>
            <p className="small muted">{t("ownerLine", { name: tx(r.owner) })}</p>
          </div>
          <Button variant="ghost" className="cc-open" aria-expanded={open} aria-controls={fid("panel")} onClick={() => toggle(r.d.id)}>
            {open ? t("close") : t("open")}
          </Button>
        </div>
        {open && (
          <div className="cc-panel" id={fid("panel")}>
            {r.status === "filed" && <p className="small">{t("refLine")}: <span className="mono" data-ref>{r.ref}</span></p>}
            {r.seedNote && <p className="small cc-note">{t(`data.notes.${r.seedNote}`)}</p>}
            {r.notes.length > 0 && (
              <ul className="cc-notes">
                {r.notes.map((n, i) => <li key={i}><span className="mono">{date(n.at.toISOString().slice(0, 10))}</span> <small className="muted">{tx(n.by)}</small> <span>{n.text}</span></li>)}
              </ul>
            )}
            <div className="cc-fields">
              {r.status !== "filed" && (
                <label>{t("statusLabel")}
                  <select value={r.status} onChange={(e) => setStatus(r, e.target.value as Status)} data-act="status">
                    {STATUSES.filter((s) => s !== "filed").map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
                  </select>
                </label>
              )}
              <label>{t("ownerLabel")}
                <select value={r.owner} onChange={(e) => reassign(r, e.target.value)} data-act="owner">
                  {OWNERS.map((o) => <option key={o} value={o}>{tx(o)}</option>)}
                </select>
              </label>
            </div>
            <div className="cc-btns">
              {r.status !== "filed" && <Button variant="mini" data-act="file" aria-expanded={f?.mode === "file"} onClick={() => setForm({ id: r.d.id, mode: "file", text: "", err: null })}>{t("markFiled")}</Button>}
              {decisions[r.d.id]?.status === "filed" && <Button variant="ghost" data-act="unfile" onClick={() => unfile(r)}>{t("unfile")}</Button>}
              <Button variant="ghost" data-act="note" aria-expanded={f?.mode === "note"} onClick={() => setForm({ id: r.d.id, mode: "note", text: "", err: null })}>{t("addNote")}</Button>
            </div>
            {f && (
              <div className="cc-form">
                <label htmlFor={fid("in")}>{f.mode === "file" ? t("refLabel") : t("noteLabel")}</label>
                {f.mode === "file"
                  ? <input id={fid("in")} value={f.text} autoComplete="off" placeholder={refExample(r.d)} aria-invalid={!!f.err} aria-describedby={f.err ? `err-${r.d.id}` : undefined}
                      onChange={(e) => setForm({ ...f, text: e.target.value, err: null })} onKeyDown={(e) => { if (e.key === "Enter") submit(r); }} />
                  : <textarea id={fid("in")} value={f.text} rows={3} aria-invalid={!!f.err} aria-describedby={f.err ? `err-${r.d.id}` : undefined}
                      onChange={(e) => setForm({ ...f, text: e.target.value, err: null })} />}
                {f.mode === "file" && <p className="small muted">{t("refHint")}</p>}
                {checkMsg(r)}
                <div className="cc-btns">
                  <Button variant="mini" data-act="save" onClick={() => submit(r)}>{f.mode === "file" ? t("saveFiled") : t("saveNote")}</Button>
                  <Button variant="ghost" onClick={() => setForm(null)}>{t("common:template.cancel")}</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kWeek"), value: <span data-kpi="week">{K.dueWeek}</span> },
      { label: t("kRisk"), value: <span data-kpi="risk">{K.atRisk}</span>, tone: K.atRisk ? "warn" : "good" },
      { label: t("kOnTime"), value: <><span data-kpi="ontime">{K.onTimePct}%</span><small className="cc-kpi-sub">{t("kOnTimeSub", { n: K.onTime, m: K.filed })}</small></>, tone: "good",
        delta: { value: `${Math.abs(K.onTimePct - dto.data.ON_TIME_PREV)} ${t("kPp")}`, vs: t("kVsPrev"), good: K.onTimePct >= dto.data.ON_TIME_PREV, dir: K.onTimePct >= dto.data.ON_TIME_PREV ? "up" : "down" } },
      { label: t("kOpen"), value: <span data-kpi="open">{K.open}</span> },
    ]} />
  );

  // ---- Step 1: today ----
  const today = ({ go }: StepNav) => {
    const risky = list.filter((r) => r.risk).sort((a, b) => a.wd - b.wd);
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead", { date: date(TODAY, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) })} />
        {kpiTiles()}
        <h3 className="sub">{t("riskTitle")}</h3>
        <p className="lead">{t("riskLead")}</p>
        {risky.length === 0
          ? <div className="done-card" role="status" data-tour="calendar-risk"><h3>{t("noRisk")}</h3></div>
          : <div className="cc-items" data-list="risk" data-tour="calendar-risk">{risky.map((r) => card(r))}</div>}
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("toCalendar")}</Button></div>
      </>
    );
  };

  // ---- Step 2: calendar and list ----
  const calendar = ({ go }: StepNav) => {
    const shown = list.filter((r) =>
      (!filters.client || r.d.client === filters.client) && (!filters.owner || r.owner === filters.owner) && (!filters.kind || r.d.kind === filters.kind)
      && (!filters.status || (filters.status === "open" ? r.status !== "filed" : r.status === filters.status)));
    const inMonth = shown.filter((r) => r.d.due.startsWith(month));
    const mi = months.indexOf(month);
    const days = Array.from({ length: 7 }, (_, i) => date(addDays(weekOf(TODAY)[0], i), { weekday: "short" }));
    const sel = openId ? inMonth.find((r) => r.d.id === openId) : undefined;
    const set = <K extends keyof Filters>(k: K, v: Filters[K]) => { setFilters((f) => ({ ...f, [k]: v })); setOpenId(null); setForm(null); };
    const go_ = (n: number) => { setMonth(months[n]); setOpenId(null); setForm(null); };
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <div className="card cc-filters">
          <label>{t("f.client")}
            <select value={filters.client} onChange={(e) => set("client", e.target.value as ClientId | "")} data-filter="client">
              <option value="">{t("f.all")}</option>
              {CLIENT_IDS.map((c) => <option key={c} value={c}>{cname(c)}</option>)}
            </select>
          </label>
          <label>{t("f.owner")}
            <select value={filters.owner} onChange={(e) => set("owner", e.target.value)} data-filter="owner">
              <option value="">{t("f.all")}</option>
              {OWNERS.map((o) => <option key={o} value={o}>{tx(o)}</option>)}
            </select>
          </label>
          <label>{t("f.kind")}
            <select value={filters.kind} onChange={(e) => set("kind", e.target.value as Kind | "")} data-filter="kind">
              <option value="">{t("f.all")}</option>
              {KINDS.map((k) => <option key={k} value={k}>{t(`kind.${k}`)}</option>)}
            </select>
          </label>
          <label>{t("f.status")}
            <select value={filters.status} onChange={(e) => set("status", e.target.value as Filters["status"])} data-filter="status">
              <option value="">{t("f.all")}</option>
              <option value="open">{t("f.open")}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="cc-bar">
          <div className="cc-month" role="group" aria-label={t("monthNav")}>
            <Button variant="ghost" aria-label={t("prevMonth")} disabled={mi <= 0} onClick={() => go_(mi - 1)}>‹</Button>
            <h3 aria-live="polite" data-month={month}>{monthName(month)}</h3>
            <Button variant="ghost" aria-label={t("nextMonth")} disabled={mi >= months.length - 1} onClick={() => go_(mi + 1)}>›</Button>
          </div>
          <div className="cc-view" role="group" aria-label={t("viewLabel")}>
            <button type="button" className={showCal ? "on" : ""} aria-pressed={showCal} onClick={() => setView("calendar")}>{t("viewCal")}</button>
            <button type="button" className={!showCal ? "on" : ""} aria-pressed={!showCal} onClick={() => setView("list")}>{t("viewList")}</button>
          </div>
        </div>
        <p className="small muted" data-shown={inMonth.length}>{t("shownN", { count: inMonth.length, total: list.filter((r) => r.d.due.startsWith(month)).length })}</p>
        {showCal ? (
          <>
            <table className="cc-grid">
              <thead><tr>{days.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
              <tbody>
                {monthGrid(month).map((w, i) => (
                  <tr key={i}>
                    {w.map((d, j) => {
                      const items = d ? inMonth.filter((r) => r.d.due === d) : [];
                      return (
                        <td key={j} className={[!d && "out", d === TODAY && "today", j > 4 && "we"].filter(Boolean).join(" ")}>
                          {d && <span className="cc-day">{+d.slice(8)}</span>}
                          {items.map((r) => (
                            <button key={r.d.id} type="button" className={`cc-chip st-${r.status} ${r.risk ? "risk" : ""} ${openId === r.d.id ? "on" : ""}`} aria-pressed={openId === r.d.id}
                              data-id={r.d.id} onClick={() => toggle(r.d.id)} title={`${cname(r.d.client)} · ${t(`kind.${r.d.kind}`)}`}>
                              {r.risk && <span aria-label={t("atRisk")}>⚠ </span>}{cname(r.d.client).split(" ")[0]} · {r.d.country === "RS" ? tx(r.d.form) : r.d.form}
                            </button>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small muted cc-legend">⚠ {t("atRisk")} · <span className="cc-sw st-filed" /> {t("status.filed")} · <span className="cc-sw st-inProgress" /> {t("status.inProgress")} · <span className="cc-sw st-waiting" /> {t("status.waiting")} · <span className="cc-sw st-notStarted" /> {t("status.notStarted")}</p>
            {sel ? <div className="cc-items">{card(sel)}</div> : <p className="small muted">{t("pickHint")}</p>}
          </>
        ) : (
          <div className="cc-items" data-list="month">
            {inMonth.length === 0 ? <p className="muted">{t("noneMonth")}</p> : inMonth.map((r) => card(r))}
          </div>
        )}
        <div className="actions">
          <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
          <Button variant="primary" onClick={() => go(2)}>{t("common:actions.nextArrow")}</Button>
        </div>
      </>
    );
  };

  // ---- Step 3: log and export ----
  const byId = new Map(list.map((r) => [r.d.id, r]));
  const auditRows = (): AuditRow[] => log.map((e, n) => {
    const r = byId.get(e.id);
    const st = (s?: string) => (s ? t(`status.${s}`) : "");
    const change = e.action === "filed" ? `${st(e.before)} → ${t("status.filed")} · ${e.after}`
      : e.action === "unfiled" ? `${t("status.filed")} → ${st(e.after)}`
      : e.action === "owner" ? `${tx(e.before ?? "")} → ${tx(e.after ?? "")}`
      : e.action === "status" ? `${st(e.before)} → ${st(e.after)}`
      : `"${e.text}"`;
    const tone = e.action === "filed" ? "approved" : e.action === "unfiled" ? "warn" : "prog";
    return {
      key: String(n), time: new Date(e.at).toLocaleTimeString(locale, { hour12: false }), action: e.action, actionLabel: t(`audit.${e.action}`), tone,
      title: r ? cname(r.d.client) : e.id, subject: r ? `${t(`kind.${r.d.kind}`)} · ${r.d.country === "RS" ? tx(r.d.form) : r.d.form} · ${r.d.period.length === 4 ? t("yearPeriod", { y: r.d.period }) : monthName(r.d.period)}` : undefined,
      by: tx(USER), change,
    };
  });

  const result = () => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      {kpiTiles()}
      <div className="card">
        <h3>{t("perOwner")}</h3>
        <StackTable
          columns={[{ label: t("cols.owner"), role: "party" }, { label: t("cols.open"), role: "amount", className: "num" }, { label: t("cols.risk"), role: "status", className: "num" }, { label: t("cols.filed"), className: "num" }]}
          rows={OWNERS.map((o) => {
            const mine = list.filter((r) => r.owner === o);
            return { key: o, cells: [<strong>{tx(o)}</strong>, mine.filter((r) => r.status !== "filed").length, mine.filter((r) => r.risk).length, mine.filter((r) => r.status === "filed").length] };
          })}
        />
      </div>
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <div className="card"><h3>{t("rulesTitle")}</h3><ul className="rai">{arr("rules").map((s) => <li key={s}>{s}</li>)}</ul></div>
      <Actions extra={<CsvExportButton label={t("common:actions.export")} filename={`compliance-calendar-${TODAY}.csv`} rows={csvRows} />} />
    </>
  );

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const stamp = (d: Date) => new Date(d).toISOString().replace("T", " ").slice(0, 19);
    const out: (string | number)[][] = [["client", "country", "obligation", "return", "period", "due_date", "working_days_left", "owner", "status", "at_risk", "risk_reason", "filing_reference", "filed_on", "on_time", "notes"]];
    list.forEach((r) => out.push([
      clientById(r.d.client).name, r.d.country, en(`kind.${r.d.kind}`), r.d.form, r.d.period, r.d.due, r.wd, r.owner, en(`status.${r.status}`),
      r.risk ? "yes" : "no", r.risk ?? "", r.ref ?? "", r.filedOn ?? "", r.onTime === null ? "" : r.onTime ? "yes" : "no",
      [r.seedNote ? en(`data.notes.${r.seedNote}`) : "", ...r.notes.map((n) => n.text)].filter(Boolean).join(" | "),
    ]));
    out.push([]);
    out.push(["audit_time", "client", "obligation", "period", "action", "before", "after", "by"]);
    log.slice().reverse().forEach((e) => {
      const r = byId.get(e.id);
      out.push([stamp(e.at), r ? clientById(r.d.client).name : "", r ? `${en(`kind.${r.d.kind}`)} (${r.d.form})` : e.id, r?.d.period ?? "", en(`audit.${e.action}`),
        e.before ?? "", e.action === "note" ? e.text ?? "" : e.after ?? "", USER]);
    });
    return out;
  };

  const labels = arr("steps");
  const steps = [today, calendar, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="cc"><ModulePage title={t("appName")} helpTo="/compliance-calendar/help/" steps={steps} /></div>;
}

/** Back button; `extra` sits where Next would be. */
function Actions({ extra }: { extra: React.ReactNode }) {
  const { t } = useTranslation("compliance-calendar");
  const { go } = useStepNav();
  return <div className="actions"><Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>{extra}</div>;
}

export default function ComplianceCalendar() {
  return moduleRoutes("compliance-calendar", <ApiScreen load={api.complianceCalendar.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
