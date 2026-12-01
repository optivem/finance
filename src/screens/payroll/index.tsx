import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import type { PayrollDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { CONTRIBUTIONS, HOME_COUNTRY, PAYROLL_SLOTS, countryRules, type CountryCode, type PayrollRules } from "@/lib/country-rules";
import { CountrySwitch } from "@/lib/country-rules/CountrySwitch";
import { PAYROLL_CLIENTS, USER, type PayrollClient } from "./data";
import {
  FIELDS, NET_CHANGE_PCT, REASON_MAX, REASON_MIN, bindData, empKey, inputProblem, lines as buildLines, parseNum, reasonProblem, runKey, statusOf, totals,
  type Dec, type Extra, type Field, type Flag, type InputProblem, type Line, type LogRow, type ReasonProblem, type RunStatus,
} from "./logic";
import { entityOf, missingOf, resolve, useMappingBook } from "@/lib/mapping";
import { MappingUsed } from "@/module-template/MappingUsed";
import "./style.css";

const NS = "payroll"; // i18n namespace (the same literal is passed to useTranslation, which the key check reads)
const TONE: Record<RunStatus, string> = { draft: "", approved: "approved", rejected: "rejected" };

type Edit = { id: string; vals: Record<Field, string>; err: InputProblem | null } | null;
type Reject = { text: string; err: ReasonProblem | null } | null;

function Run({ dto }: { dto: PayrollDto }) {
  bindData(dto.data);
  const { t } = useTranslation("payroll");
  const { locale, tx } = useTx();
  const { decisions, log, update } = useDecisionStore<Dec, LogRow, Extra>({ saved: dto.state, save: api.payroll.save });
  const { FUND_HOURS: fund, PERIOD, PAYDAY, EMPLOYEES } = dto.data;

  const [client, setClient] = useState<PayrollClient>("c1");
  const [country, setCountry] = useState<CountryCode>(HOME_COUNTRY);
  const [edit, setEdit] = useState<Edit>(null);
  const [rej, setRej] = useState<Reject>(null);
  const [slipId, setSlipId] = useState<string>("");

  const rules = countryRules(country);
  const pr = rules.payroll;
  const ls = pr ? buildLines(pr, client, decisions, fund) : [];
  const T = totals(ls);
  const status = statusOf(decisions, client);
  const run = decisions[runKey(client)];
  const locked = status === "approved";
  const payday = PAYDAY[client];

  // ---- Formatting ----
  const num = (n: number, d = 2) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const money = (n: number) => `${num(n)} ${tx(rules.currency)}`;
  const pct = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const date = (iso: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) =>
    new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(new Date(iso.slice(0, 10) + "T00:00:00Z"));
  const month = date(`${PERIOD}-01`, { month: "long", year: "numeric" });
  let regions: Intl.DisplayNames | null = null;
  try { regions = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* codes only */ }
  const countryName = (c: string) => regions?.of(c) ?? c;
  const cname = (c: string) => tx(clientById(c as PayrollClient).name);
  const emp = (id: string) => EMPLOYEES.find((e) => e.id === id);
  // Pack labels are in the country's language: Serbian labels follow the script, others stay as they are.
  const packText = (s: string) => (country === "RS" ? tx(s) : s);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];

  // ---- Changes: each one goes to the decision log ----
  const now = () => new Date();
  const change = (id: string, fn: (d: Dec) => Dec, entry: Omit<LogRow, "at" | "id" | "client">) => update((s) => {
    const next = fn({ ...(s.decisions[id] ?? {}) });
    const decisions = { ...s.decisions };
    if (Object.values(next).some((v) => v !== undefined)) decisions[id] = next; else delete decisions[id];
    return { ...s, decisions, log: [{ at: now(), id, client, ...entry }, ...s.log] };
  });
  const switchCountry = (to: CountryCode) => {
    update((s) => ({ ...s, log: [{ at: now(), id: "country", client, action: "country", before: country, after: to }, ...s.log] }));
    setCountry(to); setEdit(null); setRej(null);
  };

  const openEdit = (l: Line) => {
    setEdit({ id: l.e.id, vals: { base: String(l.i.base), hours: l.i.hours === null ? "" : String(l.i.hours), sick: String(l.i.sick), overtime: String(l.i.overtime) }, err: null });
    requestAnimationFrame(() => document.getElementById("pr-edit")?.scrollIntoView({ block: "nearest" }));
  };
  const saveEdit = (l: Line) => {
    if (!edit || !pr) return;
    const err = inputProblem(edit.vals, pr, fund);
    if (err) { setEdit({ ...edit, err }); return; }
    const changed = FIELDS.filter((f) => parseNum(edit.vals[f]) !== l.i[f]);
    if (changed.length) {
      // One log line per changed field: before -> after.
      update((s) => {
        const id = empKey(l.e.id);
        const d: Dec = { ...(s.decisions[id] ?? {}) };
        changed.forEach((f) => { d[f] = parseNum(edit.vals[f]); });
        const entries: LogRow[] = changed.map((f) => ({ at: now(), id: l.e.id, client, action: "corrected", field: f, before: l.i[f] === null ? "" : String(l.i[f]), after: String(parseNum(edit.vals[f])) }));
        return { ...s, decisions: { ...s.decisions, [id]: d }, log: [...entries.reverse(), ...s.log] };
      });
    }
    setEdit(null);
  };
  const confirmFlag = (l: Line, f: Flag) =>
    change(empKey(l.e.id), (d) => ({ ...d, ack: [...(d.ack ?? []), f.code] }), { action: "confirmed", field: f.code });
  const approve = () => change(runKey(client), () => ({ status: "approved", on: now() }), { action: "approved", before: status, after: "approved", text: String(T.net) });
  const reopen = () => change(runKey(client), () => ({}), { action: "reopened", before: "approved", after: "draft" });
  const submitReject = () => {
    if (!rej) return;
    const err = reasonProblem(rej.text);
    if (err) { setRej({ ...rej, err }); return; }
    const reason = rej.text.trim();
    change(runKey(client), () => ({ status: "rejected", reason, on: now() }), { action: "rejected", before: status, after: "rejected", text: reason });
    setRej(null);
  };

  // ---- Shared parts ----
  const clientTabs = () => (
    <div className="pr-top">
      <div className="pr-clients">
        <span className="pr-l" id="pr-client-l">{t("common:template.clientLabel")}</span>
        <div className="tabs" role="group" aria-labelledby="pr-client-l">
          {PAYROLL_CLIENTS.map((c) => (
            <button key={c} type="button" className={c === client ? "on" : ""} aria-pressed={c === client} data-client={c}
              onClick={() => { setClient(c); setEdit(null); setRej(null); setSlipId(""); }}>{cname(c)}</button>
          ))}
        </div>
      </div>
      <CountrySwitch value={country} onChange={switchCountry} label={t("countryLabel")} locale={locale} />
    </div>
  );
  const notInDemo = () => (
    <div className="card pr-none" role="status" data-none={country}>
      <h3>{t("none.title", { country: countryName(country) })}</h3>
      <p>{t("none.body")}</p>
      <Button variant="mini" onClick={() => switchCountry(HOME_COUNTRY)}>{t("none.back", { country: countryName(HOME_COUNTRY) })}</Button>
    </div>
  );
  const statusTag = (s: RunStatus) => <span className={`tag ${TONE[s]}`} data-status={s}>{t(`status.${s}`)}</span>;
  const statusLine = () => (
    <p className={`pr-status st-${status}`} data-run={status}>
      {statusTag(status)}{" "}
      {status === "approved" ? t("statusLine.approved", { date: date(new Date(run!.on!).toISOString()), by: tx(USER) })
        : status === "rejected" ? <>{t("statusLine.rejected")} <q>{run?.reason}</q></>
        : t("statusLine.draft")}
    </p>
  );
  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("k.employees"), value: <span data-kpi="n">{T.n}</span> },
      { label: t("k.gross", { cur: rules.currency }), value: <span data-kpi="gross">{num(T.gross, 0)}</span> },
      { label: t("k.cost", { cur: rules.currency }), value: <span data-kpi="cost">{num(T.cost, 0)}</span> },
      { label: t("k.open"), value: <span data-kpi="open">{T.open}</span>, tone: T.open ? "warn" : "good" },
      { label: t("k.status"), value: <span data-kpi="status">{t(`status.${status}`)}</span>, tone: status === "approved" ? "good" : status === "rejected" ? "warn" : undefined },
    ]} />
  );

  // A check in words: what was seen and what was expected (#108).
  const flagSeen = (f: Flag) => (f.seen === null ? t("seenNone") : t(`seen.${f.code}`, { n: f.code === "netChange" ? (f.seen > 0 ? "+" : "") + pct(f.seen) : f.code === "minWage" ? money(f.seen) : pct(f.seen) }));
  const flagExpected = (f: Flag) => t(`exp.${f.code}`, { n: f.code === "minWage" ? money(f.expected) : pct(f.expected) });

  // ---- Step 1: inputs and checks ----
  const inputs = ({ go }: StepNav) => {
    const withFlags = ls.filter((l) => l.open.length);
    const editLine = edit ? ls.find((l) => l.e.id === edit.id) : undefined;
    return (
      <>
        <StepHeading title={t("s1Title", { month })} lead={t("s1Lead", { client: cname(client), date: date(payday), fund })} />
        {clientTabs()}
        {!pr ? notInDemo() : (
          <>
            {kpiTiles()}
            {statusLine()}
            <div className="card">
              <h3>{t("empTitle")}</h3>
              <StackTable className="pr-table"
                columns={[{ label: t("cols.employee"), role: "party" }, { label: t("cols.base", { cur: rules.currency }), role: "amount", className: "num" }, { label: t("cols.hours"), role: "date" }, { label: t("cols.checks"), role: "status" }, { label: t("cols.act"), role: "act" }]}
                rows={ls.map((l) => ({
                  key: l.e.id,
                  cells: [
                    <><span data-emp={l.e.id}>{tx(l.e.name)}</span><span className="sub-line">{t(`data.jobs.${l.e.job}`)}</span></>,
                    num(l.i.base, 0),
                    l.i.hours === null ? <span className="pr-miss">{t("noTimesheet")}</span> : t("hoursLine", { h: pct(l.i.hours), s: pct(l.i.sick), o: pct(l.i.overtime) }),
                    <span className="pr-tags">
                      {l.open.map((f) => <span key={f.code} className="tag rejected" data-flag={f.code}>⚠ {t(`flag.${f.code}`)}</span>)}
                      {l.flags.filter((f) => !l.open.includes(f)).map((f) => <span key={f.code} className="tag approved" data-acked={f.code}>✓ {t(`flag.${f.code}`)}</span>)}
                      {l.corrected.length > 0 && <span className="tag prog">{t("corrected")}</span>}
                      {l.flags.length === 0 && l.corrected.length === 0 && <span className="tag approved">{t("noFlags")}</span>}
                    </span>,
                    <Button variant="ghost" data-correct={l.e.id} disabled={locked} aria-expanded={edit?.id === l.e.id} onClick={() => openEdit(l)}>{t("correctShort")}</Button>,
                  ],
                }))}
              />
              {locked && <p className="small muted">{t("lockedHint")}</p>}
            </div>
            {editLine && edit && pr && editForm(editLine, edit, pr)}
            <div className="card">
              <h3>{t("checksTitle")}</h3>
              <p className="small muted">{t("checksLead", { n: NET_CHANGE_PCT })}</p>
              {withFlags.length === 0
                ? <p className="pr-clear" role="status">{t("noChecks")}</p>
                : (
                  <ul className="pr-flags" data-list="flags">
                    {withFlags.flatMap((l) => l.open.map((f) => (
                      <li key={`${l.e.id}-${f.code}`} data-flagrow={`${l.e.id}-${f.code}`}>
                        <p><strong>{tx(l.e.name)}</strong> · <span className="pr-warn">⚠ {t(`flag.${f.code}`)}</span></p>
                        <dl className="pr-dl">
                          <dt>{t("seenL")}</dt><dd>{flagSeen(f)}</dd>
                          <dt>{t("expectedL")}</dt><dd>{flagExpected(f)}</dd>
                        </dl>
                        <div className="pr-btns">
                          <Button variant="mini" disabled={locked} onClick={() => openEdit(l)}>{t("correct")}</Button>
                          {f.confirmable && <Button variant="ghost" disabled={locked} data-confirm={`${l.e.id}-${f.code}`} onClick={() => confirmFlag(l, f)}>{t("confirm")}</Button>}
                        </div>
                        {!f.confirmable && <p className="small muted">{t("onlyCorrect")}</p>}
                      </li>
                    )))}
                  </ul>
                )}
            </div>
          </>
        )}
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("toCalc")}</Button></div>
      </>
    );
  };

  const editForm = (l: Line, e: NonNullable<Edit>, r: PayrollRules) => {
    const err = e.err;
    const seenOf = (f: Field) => e.vals[f].trim();
    const msg = err && (err.code === "sum"
      ? { what: t("err.sum"), seen: t("err.sumSeen", { n: pct(err.n) }), exp: t("err.sumExp", { max: err.max }) }
      : err.code === "nan"
        ? { what: t("err.nan", { field: t(`field.${err.field}`) }), seen: seenOf(err.field) ? `"${seenOf(err.field)}"` : t("nothing"), exp: t("err.nanExp") }
        : { what: t("err.range", { field: t(`field.${err.field}`) }), seen: `"${seenOf(err.field)}"`, exp: t("err.rangeExp", { min: num(err.min, 0), max: num(err.max, 0) }) });
    const bad = err ? (err.code === "sum" ? ["hours", "sick"] : [err.field]) : [];
    return (
      <div className="card pr-edit" id="pr-edit" data-edit={l.e.id}>
        <h3>{t("editTitle", { name: tx(l.e.name) })}</h3>
        <p className="small muted">{t("editLead", { fund, max: r.maxOvertime })}</p>
        <div className="pr-fields">
          {FIELDS.map((f) => (
            <label key={f}>{t(`field.${f}`, { cur: rules.currency })}
              <input inputMode="decimal" autoComplete="off" value={e.vals[f]} data-field={f} aria-invalid={bad.includes(f)} aria-describedby={err ? "pr-err" : undefined}
                onChange={(ev) => setEdit({ ...e, vals: { ...e.vals, [f]: ev.target.value }, err: null })}
                onKeyDown={(ev) => { if (ev.key === "Enter") saveEdit(l); }} />
            </label>
          ))}
        </div>
        {msg && (
          <div className="pr-check" role="alert" id="pr-err">
            <p><b>{msg.what}</b></p>
            <dl className="pr-dl"><dt>{t("seenL")}</dt><dd>{msg.seen}</dd><dt>{t("expectedL")}</dt><dd>{msg.exp}</dd></dl>
          </div>
        )}
        <div className="pr-btns">
          <Button variant="mini" data-save onClick={() => saveEdit(l)}>{t("save")}</Button>
          <Button variant="ghost" onClick={() => setEdit(null)}>{t("common:template.cancel")}</Button>
        </div>
      </div>
    );
  };

  // ---- Step 2: calculation and the decision ----
  const rulesPanel = (r: PayrollRules) => (
    <details className="panel" open>
      <summary>{t("rulesTitle", { country: countryName(country) })}</summary>
      <div className="panel-body">
        <p className="small pr-demo">{t("demoRates")}</p>
        <ul className="pr-rules">
          <li>{t("r.tax", { pct: pct(r.taxPct), amt: money(r.nonTaxable) })}</li>
          <li>{t("r.ee", { p: pct(r.employee.pension), h: pct(r.employee.health), u: pct(r.employee.unemployment) })}</li>
          <li>{t("r.er", { p: pct(r.employer.pension), h: pct(r.employer.health), u: pct(r.employer.unemployment) })}</li>
          <li>{t("r.base", { min: money(r.minBase), max: money(r.maxBase) })}</li>
          <li>{t("r.pay", { sick: pct(r.sickPayPct), ot: pct(r.overtimePct) })}</li>
          <li>{t("r.min", { amt: money(r.minNetHourly) })}</li>
        </ul>
      </div>
    </details>
  );
  const calcStep = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s2Title", { month })} lead={t("s2Lead", { country: countryName(country) })} />
      {clientTabs()}
      {!pr ? notInDemo() : (
        <>
          {kpiTiles()}
          {rulesPanel(pr)}
          <div className="card">
            <h3>{t("calcTitle", { client: cname(client) })}</h3>
            <StackTable className="pr-table pr-calc"
              columns={[
                { label: t("cols.employee"), role: "party" }, { label: t("cols.gross"), className: "num" }, { label: t("cols.tax"), className: "num" },
                { label: t("cols.ee"), className: "num" }, { label: t("cols.net"), role: "amount", className: "num" }, { label: t("cols.er"), className: "num" },
                { label: t("cols.cost"), role: "date", className: "num" },
              ]}
              rows={[
                ...ls.map((l) => ({
                  key: l.e.id,
                  cells: [<>{tx(l.e.name)}{l.open.length > 0 && <span className="sub-line pr-warn">⚠ {t("openN", { count: l.open.length })}</span>}</>,
                    ...(l.i.hours === null
                      ? ["—", "—", "—", <span data-net={l.e.id} className="pr-miss">{t("noTimesheet")}</span>, "—", "—"]
                      : [num(l.c.gross), num(l.c.tax), num(l.c.eeTotal), <span data-net={l.e.id}>{num(l.c.net)}</span>, num(l.c.erTotal), num(l.c.cost)])],
                })),
                { key: "total", cells: [<strong>{t("total")}</strong>, <strong>{num(T.gross)}</strong>, <strong>{num(T.tax)}</strong>, <strong>{num(T.eeTotal)}</strong>, <strong data-net="total">{num(T.net)}</strong>, <strong>{num(T.erTotal)}</strong>, <strong>{num(T.cost)}</strong>] },
              ]}
            />
            <p className="small muted">{t("calcNote", { cur: rules.currency })}</p>
          </div>
          <div className="card pr-decide" data-decide={client}>
            <h3>{t("decTitle")}</h3>
            {statusLine()}
            <p className="small">{t("decLead", { form: pr.returnName })}</p>
            {!locked && T.open > 0 && <p className="pr-warn" data-blocked>{t("blocked", { count: T.open })}</p>}
            <div className="pr-btns">
              {locked
                ? <Button variant="ghost" data-act="reopen" onClick={reopen}>{t("reopen")}</Button>
                : <>
                    <Button variant="mini" data-act="approve" disabled={T.open > 0} onClick={approve}>{t("approve")}</Button>
                    <Button variant="ghost" data-act="reject" aria-expanded={!!rej} onClick={() => setRej({ text: "", err: null })}>{t("reject")}</Button>
                  </>}
            </div>
            {rej && !locked && (
              <div className="pr-form">
                <label htmlFor="pr-reason">{t("rejectLabel")}</label>
                <textarea id="pr-reason" rows={3} value={rej.text} aria-invalid={!!rej.err} aria-describedby={rej.err ? "pr-rerr" : undefined}
                  onChange={(e) => setRej({ text: e.target.value, err: null })} />
                {rej.err && (
                  <div className="pr-check" role="alert" id="pr-rerr">
                    <p><b>{t(`err.reason_${rej.err.code}`)}</b></p>
                    <dl className="pr-dl">
                      <dt>{t("seenL")}</dt><dd>{t("err.reasonSeen", { n: rej.err.n })}</dd>
                      <dt>{t("expectedL")}</dt><dd>{t("err.reasonExp", { min: REASON_MIN, max: REASON_MAX })}</dd>
                    </dl>
                  </div>
                )}
                <div className="pr-btns">
                  <Button variant="mini" data-act="reject-save" onClick={submitReject}>{t("rejectSave")}</Button>
                  <Button variant="ghost" onClick={() => setRej(null)}>{t("common:template.cancel")}</Button>
                </div>
              </div>
            )}
            <p className="small muted pr-sim">{t("simulated")}</p>
          </div>
        </>
      )}
      <div className="actions">
        <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
        <Button variant="primary" onClick={() => go(2)}>{t("toOut")}</Button>
      </div>
    </>
  );

  // ---- Step 3: payslips, return summary, payments, log ----
  interface Pay { key: string; payee: string; purpose: string; acct: string; amount: number }
  const payments = (r: PayrollRules): Pay[] => [
    ...ls.map((l) => ({ key: l.e.id, payee: l.e.name, purpose: "net", acct: `•••• ${l.e.acct}`, amount: l.c.net })),
    { key: "tax", payee: "authority", purpose: "tax", acct: r.taxAccount, amount: T.tax },
    ...CONTRIBUTIONS.map((k) => ({ key: k, payee: "authority", purpose: k, acct: r.taxAccount, amount: Math.round((T.ee[k] + T.er[k]) * 100) / 100 })).filter((p) => p.amount > 0),
  ];
  const purposeText = (p: Pay) => (p.purpose === "net" ? t("purpose.net", { month }) : t(`purpose.${p.purpose}`));

  const slip = (l: Line, r: PayrollRules) => {
    const row = (label: string, v: number, cls = "") => <div className={`pr-row ${cls}`}><dt>{label}</dt><dd>{num(v)}</dd></div>;
    return (
      <article className="pr-slip" data-slip={l.e.id} aria-label={t("slipTitle")}>
        <header>
          <p className="small muted">{cname(client)} · {t("slip.period", { month })}</p>
          <h4>{tx(l.e.name)}</h4>
          <p className="small">{t(`data.jobs.${l.e.job}`)} · {t("slip.account")} <span className="mono">•••• {l.e.acct}</span></p>
        </header>
        <dl>
          {row(t("slip.regular", { h: pct(l.i.hours ?? 0) }), l.c.regular)}
          {l.i.sick > 0 && row(t("slip.sick", { h: pct(l.i.sick), pct: pct(r.sickPayPct) }), l.c.sickPay)}
          {l.i.overtime > 0 && row(t("slip.overtime", { h: pct(l.i.overtime), pct: pct(r.overtimePct) }), l.c.overtimePay)}
          {row(t("slip.gross"), l.c.gross, "sum")}
          <div className="pr-row head"><dt>{t("slip.deductions")}</dt><dd /></div>
          {row(t("slip.tax", { pct: pct(r.taxPct) }), -l.c.tax)}
          {CONTRIBUTIONS.filter((k) => r.employee[k] > 0).map((k) => <Fragment key={k}>{row(t(`slip.c.${k}`, { pct: pct(r.employee[k]) }), -l.c.ee[k])}</Fragment>)}
          {row(t("slip.net", { cur: rules.currency }), l.c.net, "net")}
          <div className="pr-row head"><dt>{t("slip.employer")}</dt><dd /></div>
          {row(t("slip.er"), l.c.erTotal)}
          {row(t("slip.cost"), l.c.cost, "sum")}
        </dl>
        <p className="small muted">{t("slip.paid", { date: date(payday) })}</p>
      </article>
    );
  };

  // #109: our wage types are translated to the PPP-PD's income code with the code mapping hub.
  const book = useMappingBook();
  const pppFields = () => {
    if (!book) return [];
    const rows = entityOf(book, client)?.rows.filter((r) => r.type === "wageType") ?? [];
    const used = rows.filter((r) => r.code === "REG" || ls.some((l) => (r.code === "BOL" ? l.i.sick : l.i.overtime) > 0));
    return used.map((r) => resolve(book, client, "ppp-pd", "wageType", r.code, r.name));
  };
  const outStep = ({ go }: StepNav) => {
    const sel = ls.find((l) => l.e.id === slipId) ?? ls[0];
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead", { form: pr?.returnName ?? "", date: date(payday) })} />
        {clientTabs()}
        {!pr ? notInDemo() : status !== "approved" ? (
          <div className="card pr-none" role="status" data-out="locked">
            <h3>{t("notApprovedTitle")}</h3>
            {statusLine()}
            <p>{t("notApproved", { form: pr.returnName })}</p>
            <Button variant="mini" onClick={() => go(1)}>{t("toDecide")}</Button>
          </div>
        ) : (
          <>
            {kpiTiles()}
            <div className="card">
              <h3>{t("slipTitle")}</h3>
              <div className="picker">
                <label htmlFor="pr-slip">{t("slipPick")}</label>
                <select id="pr-slip" value={sel?.e.id} onChange={(e) => setSlipId(e.target.value)} data-act="slip">
                  {ls.map((l) => <option key={l.e.id} value={l.e.id}>{tx(l.e.name)}</option>)}
                </select>
              </div>
              {sel && slip(sel, pr)}
            </div>
            <div className="card" data-ppp>
              <h3>{t("pppTitle", { form: pr.returnName })}</h3>
              <p className="small muted">{t("pppLead")}</p>
              {book && <MappingUsed fields={pppFields()} target={pr.returnName} client={cname(client)} />}
              {(!book || missingOf(pppFields()).length > 0) ? null : <dl className="pr-ppp">
                <div className="pr-row"><dt>{t("ppp.code")}</dt><dd className="mono">{pr.incomeCode}</dd></div>
                <div className="pr-row"><dt>{t("ppp.period")}</dt><dd>{month}</dd></div>
                <div className="pr-row"><dt>{t("ppp.due")}</dt><dd>{date(payday)}</dd></div>
                {PAYROLL_SLOTS.map((s) => {
                  const v = s === "persons" ? String(T.n) : s === "gross" ? num(T.gross) : s === "taxBase" ? num(T.taxBase) : s === "tax" ? num(T.tax) : s === "contribBase" ? num(T.contribBase)
                    : `${num(T.ee[s] + T.er[s])}`;
                  const split = (s === "pension" || s === "health" || s === "unemployment") ? t("ppp.split", { ee: num(T.ee[s]), er: num(T.er[s]) }) : "";
                  return <div key={s} className="pr-row" data-box={s}><dt lang={country.toLowerCase()}>{packText(pr.boxes[s])}</dt><dd>{v}{split && <small className="muted"> {split}</small>}</dd></div>;
                })}
              </dl>}
            </div>
            <div className="card">
              <h3>{t("payTitle")}</h3>
              <p className="small muted">{t("payLead", { acct: pr.taxAccount, date: date(payday) })}</p>
              <StackTable className="pr-table"
                columns={[{ label: t("pay.payee"), role: "party" }, { label: t("pay.amount", { cur: rules.currency }), role: "amount", className: "num" }, { label: t("pay.purpose"), role: "status" }, { label: t("pay.due"), role: "date" }, { label: t("pay.account") }]}
                rows={[
                  ...payments(pr).map((p) => ({ key: p.key, cells: [p.payee === "authority" ? t("pay.authority") : tx(p.payee), <span data-pay={p.key}>{num(p.amount)}</span>, purposeText(p), date(payday, { day: "numeric", month: "short", year: "numeric" }), <span className="mono">{p.acct}</span>] })),
                  { key: "total", cells: [<strong>{t("total")}</strong>, <strong data-pay="total">{num(payments(pr).reduce((s, p) => s + p.amount, 0))}</strong>, "", "", ""] },
                ]}
              />
              <p className="small muted pr-sim">{t("paySim")}</p>
            </div>
          </>
        )}
        <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <div className="actions">
          <Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>
          {pr && status === "approved" && <CsvExportButton label={t("common:actions.export")} filename={`payroll-${client}-${PERIOD}-payments.csv`} rows={csvRows} />}
        </div>
      </>
    );
  };

  const auditRows = (): AuditRow[] => log.map((e, n) => {
    const who = emp(e.id);
    const st = (s?: string) => (s ? t(`status.${s}`) : "");
    const change = e.action === "corrected" ? `${t(`field.${e.field}`, { cur: rules.currency })}: ${e.before === "" ? t("noTimesheet") : e.before} → ${e.after}`
      : e.action === "confirmed" ? t(`flag.${e.field}`)
      : e.action === "approved" ? `${st(e.before)} → ${st("approved")} · ${t("netTotal", { amt: num(+(e.text ?? 0)) })}`
      : e.action === "rejected" ? `${st(e.before)} → ${st("rejected")} · "${e.text}"`
      : e.action === "reopened" ? `${st("approved")} → ${st("draft")}`
      : `${countryName(e.before ?? "")} → ${countryName(e.after ?? "")}`;
    const tone = e.action === "approved" || e.action === "confirmed" ? "approved" : e.action === "rejected" ? "rejected" : e.action === "reopened" ? "warn" : "prog";
    return {
      key: String(n), time: new Date(e.at).toLocaleTimeString(locale, { hour12: false }), action: e.action, actionLabel: t(`audit.${e.action}`), tone,
      title: cname(e.client), subject: who ? tx(who.name) : undefined, by: tx(USER), change,
    };
  });

  // The CSV is always English, whatever the display language: the payment list of the approved run.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const enMonth = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${PERIOD}-01T00:00:00Z`));
    const out: (string | number)[][] = [["client", "period", "payee", "purpose", "account", "amount_rsd", "due_date"]];
    if (!pr) return out;
    payments(pr).forEach((p) => out.push([
      clientById(client).name, PERIOD, p.payee === "authority" ? en("pay.authority") : p.payee,
      p.purpose === "net" ? en("purpose.net", { month: enMonth }) : en(`purpose.${p.purpose}`), p.acct, p.amount.toFixed(2), payday,
    ]));
    return out;
  };

  const labels = arr("steps");
  const steps = [inputs, calcStep, outStep].map((render, n) => ({ label: labels[n], render }));
  return <div className="pr"><ModulePage title={t("appName")} helpTo="/payroll/help/" steps={steps} /></div>;
}

export default function Payroll() {
  return moduleRoutes("payroll", <ApiScreen load={api.payroll.get}>{(dto) => <Run dto={dto} />}</ApiScreen>);
}
