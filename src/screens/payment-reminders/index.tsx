import type { CSSProperties } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { reminderMail } from "./mail";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { SimulatedNote } from "@/module-template/SimulatedNote";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { actionClass, pageAction } from "@/module-template/DecisionButtons";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { formatDate, formatInt, formatMoney, formatPct } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { api } from "@/lib/api";
import type { AdminDto, ClientViewDto, ReminderDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { brandOf, brandStyle } from "@/lib/brand";
import {
  COLLECT_14D, DEFAULT_STAGE_DAYS, EUR_RSD, SKIP_REASONS, STAGES, USER,
  type Customer, type CustomerId, type SkipReason, type Stage, type StageDays,
} from "./data";
import {
  ageing, bindData, customerOf, inRun, interestFor, kpis, pauseKey, rows as buildRows, stagesValid, stageFor, toRsd,
  type Bucket, type Dec, type Extra, type LogRow, type Row, type Status,
} from "./logic";
import { HOME_COUNTRY, isCountry, type CountryCode } from "@/lib/country-rules";
import { CountrySwitch } from "@/lib/country-rules/CountrySwitch";
import "./style.css";

/** Rate figures as given, up to 2 decimals: 9 -> "9", 1.53 -> "1.53". */
const rateDigits = (x: number) => (Math.round(x * 100) % 100 === 0 ? 0 : Math.round(x * 100) % 10 === 0 ? 1 : 2);
/** The AI has a remark or is not sure: a person checks the row on its own, never in a bulk send (#129). */
const flagged = (r: Row) => !!r.inv.note || r.inv.conf < 70;
const BAR: Record<Bucket, string> = { notDue: "b-auto", d1: "b-ai", d16: "pr-warn", d31: "pr-warn", d61: "b-bad" };
const TONE: Partial<Record<Status, string>> = { sent: "approved", skipped: "warn", paused: "warn", plan: "warn", dispute: "rejected", pending: "prog" };

function Tracker({ dto, cv, adm }: { dto: ReminderDto; cv: ClientViewDto; adm: AdminDto }) {
  bindData(dto.data);
  // The firm's own brand (#113) on the email previews: sender name, address on the custom domain and signature.
  const brand = brandOf(adm.state?.decisions as Record<string, unknown> | undefined);
  const { t } = useTranslation("payment-reminders");
  const { locale, tx } = useTx();
  const store = useDecisionStore<Dec, LogRow, Extra>({ saved: dto.state, save: api.paymentReminders.save }, { stages: DEFAULT_STAGE_DAYS });
  const { decisions, log, update, decide: put, undo: drop } = store;
  const stages = store.state.stages && stagesValid(store.state.stages) ? store.state.stages : DEFAULT_STAGE_DAYS;
  const [skipping, setSkipping] = useState<string | null>(null);
  const [why, setWhy] = useState<SkipReason | "">("");
  const [whyErr, setWhyErr] = useState(false);

  // The country whose pack the clients' default interest comes from (null = each client's own country). Every switch is logged.
  const country: CountryCode | null = isCountry(store.state.country) ? store.state.country : null;
  const list = buildRows(decisions, stages, (c) => interestFor(c, country));
  const run = list.filter(inRun);
  const K = kpis(list);
  // Bulk send (#129): open rows the AI does not flag; a flagged or low-confidence row is decided one by one.
  const sel = useBulkSelection(run.filter((r) => r.status === "pending" && !flagged(r)).map((r) => r.inv.id));

  const int = (n: number) => formatInt(n, locale);
  const money = (n: number, cur: string) => formatMoney(n, locale, cur);
  const date = (iso: string) => formatDate(iso, locale);
  const pct = (x: number) => formatPct(x, locale, rateDigits(x));
  const pts = (x: number) => (rateDigits(x) === 0 ? formatInt(x, locale) : formatMoney(x, locale));
  const cust = (c: Customer) => (c.country === "RS" ? tx(c.name) : c.name);
  const cname = (r: Row) => tx(clientById(r.inv.client).name);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const statusTag = (s: Status) => <span className={`tag ${TONE[s] ?? ""}`}>{t(`status.${s}`)}</span>;
  // Invoices the client OK'd in the Client view (#83): its records `rem:<invoice>`, read from /api/client-view.
  // The approver is the client the reminder belongs to, and the person there who OK'd it (#116).
  const clientOk = new Map<string, { at: Date; by?: string }>();
  for (const [k, d] of Object.entries(cv.state?.decisions ?? {})) if (k.startsWith("rem:") && d.kind === "approved") clientOk.set(k.slice(4), { at: new Date(d.at), by: typeof d.by === "string" ? d.by : undefined });
  const approverOf = (r: Row) => { const by = clientOk.get(r.inv.id)?.by; return by ? `${tx(by)} · ${cname(r)}` : cname(r); };
  const okChip = (r: Row) => clientOk.has(r.inv.id) && <><span className="tag approved pr-ok" data-testid="client-approved">{t("clientApproved")}</span> <small className="muted pr-approver" data-approver={r.inv.client}>{approverOf(r)}</small></>;
  const stagesText = (s: StageDays) => STAGES.map((x) => s[x]).join(" / ");

  // ---- Decisions (each one goes to the decision log) ----
  const now = () => new Date();
  const sendEntry = (r: Row): LogRow => ({ at: now(), id: r.inv.id, action: "sent", stage: r.stage!, before: "pending", after: "sent" });
  const sendMany = (ids: string[]) => {
    const byId = new Map(run.map((r) => [r.inv.id, r]));
    store.decideMany(ids, (id) => ({ action: "sent", stage: byId.get(id)!.stage! }), (id) => sendEntry(byId.get(id)!));
  };
  const send = (r: Row) => put(r.inv.id, { action: "sent", stage: r.stage! }, () => ({ at: now(), id: r.inv.id, action: "sent", stage: r.stage!, before: "pending", after: "sent" }));
  const skip = (r: Row, reason: SkipReason) => put(r.inv.id, { action: "skipped", stage: r.stage!, reason }, () => ({ at: now(), id: r.inv.id, action: "skipped", stage: r.stage!, reason, before: "pending", after: "skipped" }));
  const undoInv = (r: Row) => drop(r.inv.id, (prev) => ({ at: now(), id: r.inv.id, action: "undone", stage: prev?.stage, before: prev?.action ?? "pending", after: "pending" }));
  const pause = (c: CustomerId) => put(pauseKey(c), { action: "paused" }, () => ({ at: now(), id: pauseKey(c), action: "paused", before: "active", after: "paused" }));
  const resume = (c: CustomerId) => drop(pauseKey(c), () => ({ at: now(), id: pauseKey(c), action: "resumed", before: "paused", after: "active" }));
  const setStages = (next: StageDays) => {
    if (!stagesValid(next)) return;
    update((s) => ({ ...s, stages: next, log: [{ at: now(), id: "stages", action: "stages", before: stagesText(s.stages ?? DEFAULT_STAGE_DAYS), after: stagesText(next) }, ...s.log] }));
  };

  const setCountry = (to: CountryCode) => update((s) => ({
    ...s, country: to,
    log: [{ at: now(), id: "country", action: "country", before: s.country ?? HOME_COUNTRY, after: to }, ...s.log],
  }));
  let regions: Intl.DisplayNames | null = null;
  try { regions = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* codes only */ }
  const countryName = (c: string) => regions?.of(c) ?? c;

  // ---- Step 1: open invoices and ageing ----
  const overview = ({ go }: StepNav) => {
    const age = ageing(list), max = Math.max(...age.map((a) => a.rsd), 1);
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={exportBtn()} />
        <KpiTiles items={[
          { label: t("kOpen"), value: list.length },
          { label: t("kOverdueN"), value: K.overdueN, tone: "warn" },
          { label: t("kOverdue"), value: int(K.overdueRsd), tone: "warn" },
          { label: t("kCustomers"), value: new Set(list.map((r) => r.customer.id)).size },
          { label: t("kOldest"), value: Math.max(...list.map((r) => r.days)) },
        ]} />
        <div className="card" data-tour="reminders-ageing">
          <h3>{t("ageTitle")}</h3>
          <p className="muted small">{t("ageLead", { rate: formatMoney(EUR_RSD, locale) })}</p>
          <div className="bars pr-age">
            {age.map((a) => (
              <div className="bar" key={a.bucket}>
                <label>{t(`bucket.${a.bucket}`)}</label>
                <div><span className={BAR[a.bucket]} style={{ "--w": `${(a.rsd / max) * 100}%` } as CSSProperties} /></div>
                <b>{int(a.rsd)} · {a.n}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>{t("listTitle")}</h3>
          <StackTable
            search
            defaultSort={{ col: 3, dir: "desc" }}
            columns={[
              { label: t("cols.customer"), role: "party", sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" },
              { label: t("cols.status"), role: "status", sortable: "text" }, { label: t("cols.days"), role: "date", className: "num", sortable: "number" },
              { label: t("cols.client"), sortable: "text" }, { label: t("cols.invoice"), sortable: "text" }, { label: t("cols.due"), sortable: "date" },
            ]}
            rows={list.map((r) => ({
              key: r.inv.id,
              cells: [<strong>{cust(r.customer)}</strong>, money(r.inv.amount, r.inv.cur), statusTag(r.status),
                r.days > 0 ? t("daysN", { count: r.days }) : "—",
                cname(r), <span className="mono">{r.inv.number}</span>, date(r.inv.due)],
              values: [cust(r.customer), r.inv.amount, t(`status.${r.status}`), r.days, cname(r), r.inv.number, r.inv.due],
            }))}
          />
        </div>
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("runBtn")}</Button></div>
      </>
    );
  };

  // ---- Step 2: stages ----
  const stagesStep = ({ go }: StepNav) => {
    const overdue = list.filter((r) => r.days > 0 && !r.inv.disputed && !r.customer.plan);
    const count = (st: Stage) => overdue.filter((r) => stageFor(r.days, stages) === st).length;
    const bound = (st: Stage, d: number): StageDays => ({ ...stages, [st]: stages[st] + d });
    const rule = interestFor("c1", country);
    const native = (s: string) => (rule.rules.code === "RS" ? tx(s) : <span lang={rule.rules.code.toLowerCase()}>{s}</span>);
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <div className="card">
          <h3>{t("stagesTitle")}</h3>
          <ol className="pr-stages">
            {STAGES.map((st) => (
              <li key={st}>
                <div className="pr-st-text">
                  <strong>{t(`stage.${st}`)}</strong>
                  <p className="muted small">{t(`stageDesc.${st}`)}</p>
                  <span className="tag">{t("stageCount", { count: count(st) })}</span>
                </div>
                <div className="pr-step" role="group" aria-label={`${t(`stage.${st}`)}: ${t("fromDay")}`}>
                  <span className="pr-step-lbl">{t("fromDay")}</span>
                  <Button variant="ghost" aria-label={t("less")} disabled={!stagesValid(bound(st, -1))} onClick={() => setStages(bound(st, -1))}>−</Button>
                  <output aria-live="polite">{stages[st]}</output>
                  <Button variant="ghost" aria-label={t("more")} disabled={!stagesValid(bound(st, 1))} onClick={() => setStages(bound(st, 1))}>+</Button>
                </div>
              </li>
            ))}
          </ol>
          {stagesText(stages) !== stagesText(DEFAULT_STAGE_DAYS) && (
            <Button variant="link" onClick={() => setStages(DEFAULT_STAGE_DAYS)}>{t("resetStages")}</Button>
          )}
        </div>
        <div className="grid2">
          <div className="card">
            <h3>{t("rateTitle")}</h3>
            <CountrySwitch value={country ?? HOME_COUNTRY} onChange={setCountry} label={t("countryLabel")} locale={locale} />
            <p className="pr-rule-src"><b>{native(rule.rules.interest.refName)}</b> · <small>{native(rule.rules.interest.basis)}</small></p>
            <p>{t("rateText", { ref: pct(rule.rules.interest.refPct), margin: pts(rule.rules.interest.marginPp), rate: pct(rule.ratePct) })}</p>
            {rule.rules.interest.flatFeeEur > 0 && <p>{t("feeText", { fee: money(rule.rules.interest.flatFeeEur, "EUR") })}</p>}
            <p className="muted small"><span className="tag warn">{t("demoRate")}</span> {t("rateNote")}</p>
          </div>
          <div className="card">
            <h3>{t("autoTitle")}</h3>
            <ul className="rai">{arr("autoRules").map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </div>
        <div className="actions">
          <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
          <Button variant="primary" onClick={() => go(2)}>{t("nextBtn")}</Button>
        </div>
      </>
    );
  };

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kOverdue"), value: int(K.overdueRsd), tone: "warn" },
      { label: t("kSent"), value: <>{K.sent}<small className="pr-kpi-sub">{t("kSentSub", { n: K.sent, c: K.customersReminded })}</small></>, tone: "good" },
      { label: t("kExpected"), value: int(K.expectedRsd), tone: "good" },
      { label: t("kHeld"), value: K.held },
      { label: t("kPending"), value: K.pending, tone: "ai" },
    ]} />
  );

  // ---- Step 3: review and send ----
  const review = ({ go }: StepNav) => {
    const auto = list.filter((r) => r.status === "plan" || r.status === "dispute");
    const wait = list.filter((r) => r.status === "notDue" || r.status === "grace");
    const openSkip = (id: string) => { setSkipping(id); setWhy(""); setWhyErr(false); };
    const confirmSkip = (r: Row) => { if (!why) { setWhyErr(true); return; } skip(r, why); setSkipping(null); };
    const first = run.find((r) => r.inv.id === sel.selected[0]);
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {kpiTiles()}
        {K.pending === 0 && (
          <div className="done-card" role="status">
            <h3>{t("allDone")}</h3>
            <Button variant="link" onClick={() => go(3)}>{t("toResult")}</Button>
          </div>
        )}
        <SelectAll sel={sel} />
        <div className="ai-list">
          {run.map((r, n) => {
            const mail = reminderMail(r, brand);
            const paused = r.status === "paused";
            // One filled action per row (#135): the AI suggests sending; a row it flags has no suggestion, so all are outlined.
            const sug = flagged(r) ? "none" : "accept";
            return (
              <article key={r.inv.id} className={`ai pr-card ${r.status === "sent" ? "approved" : ""} ${r.inv.note ? "flag" : ""}`} data-inv={r.inv.id}>
                <div className="ai-row">
                  <RowPick sel={sel} id={r.inv.id} label={`${cust(r.customer)} · ${r.inv.number}`} />
                  <div className="ai-main">
                    <div className="ai-kind">{t(`stage.${r.stage}`)} · {statusTag(r.status)} {okChip(r)}</div>
                    <div className="ai-line"><strong>{cust(r.customer)}</strong> · <span className="mono">{r.inv.number}</span> · <b className="pr-amt">{money(r.inv.amount, r.inv.cur)}</b></div>
                    <p className="small">{cname(r)} · {t("dueLine", { due: date(r.inv.due), days: r.days })}</p>
                    <p className="small">{t("why", { days: r.days, from: stages[r.stage!] })}</p>
                    {r.stage === "final" && <p className="small"><b>{t("interestLine", { amount: money(r.interest, r.inv.cur) })}</b>{r.fee > 0 && <> · {t("feeLine", { amount: money(r.fee, r.inv.cur) })}</>}</p>}
                    {r.inv.note && <p className="lowflag">{t(`data.notes.${r.inv.id}`)}</p>}
                    {paused && <p className="small"><b>{t("pausedNote")}</b></p>}
                    {r.dec?.reason && <p className="small">{t("cols.reason")}: {t(`skip.${r.dec.reason}`)}</p>}
                  </div>
                  <div className="ai-side">
                    <ConfidenceChip value={r.inv.conf} />
                    <ConfidenceMeter value={r.inv.conf} label={t("draftBy")} />
                    <div className="ai-btns">
                      {r.status === "pending" && <>
                        <Button variant="ok" className={actionClass("accept", sug)} onClick={() => send(r)}>{t("sendBtn")}</Button>
                        <SimulatedNote />
                        <Button variant="no" className={actionClass("reject", sug)} aria-expanded={skipping === r.inv.id} onClick={() => openSkip(r.inv.id)}>{t("skipBtn")}</Button>
                        <Button className={actionClass("other", sug)} onClick={() => pause(r.customer.id)}>{t("pauseBtn")}</Button>
                      </>}
                      {(r.status === "sent" || r.status === "skipped") && <Button variant="link" onClick={() => undoInv(r)}>{t("common:template.undo")}</Button>}
                      {paused && <Button className={actionClass("other", "none")} onClick={() => resume(r.customer.id)}>{t("resumeBtn")}</Button>}
                    </div>
                  </div>
                </div>
                {skipping === r.inv.id && r.status === "pending" && (
                  <div className="rej">
                    <label htmlFor={`why-${r.inv.id}`}>{t("skipWhy")}</label>
                    <select id={`why-${r.inv.id}`} value={why} aria-invalid={whyErr} onChange={(e) => { setWhy(e.target.value as SkipReason); setWhyErr(false); }}>
                      <option value="">{t("skipPick")}</option>
                      {SKIP_REASONS.map((k) => <option key={k} value={k}>{t(`skip.${k}`)}</option>)}
                    </select>
                    <div className="rej-btns">
                      <Button className={pageAction(false)} onClick={() => confirmSkip(r)}>{t("skipGo")}</Button>
                      <Button variant="ghost" onClick={() => setSkipping(null)}>{t("common:template.cancel")}</Button>
                    </div>
                  </div>
                )}
                <details className="pr-mail pr-branded" open={n === 0} style={brandStyle(brand)}>
                  <summary>{t("previewTitle", { lang: t(`langName.${mail.lang}`) })}</summary>
                  <MailView mail={mail} />
                </details>
              </article>
            );
          })}
        </div>
        <BulkConfirmBar
          sel={sel}
          items={run.map((r) => ({ id: r.inv.id, label: <>{cust(r.customer)} · <span className="mono">{r.inv.number}</span> · {t(`stage.${r.stage}`)}</>, detail: money(r.inv.amount, r.inv.cur) }))}
          action={(count) => t("sendSelected", { count })}
          preview={first && (
            <div className="pr-mail pr-branded pr-mail-flat" style={brandStyle(brand)} data-testid="bulk-mail-preview">
              <p className="pr-mail-cap">{t("previewTitle", { lang: t(`langName.${first.customer.lang}`) })}</p>
              <MailView mail={reminderMail(first, brand)} />
            </div>
          )}
          onConfirm={sendMany}
        />
        <h3 className="sub">{t("autoListTitle")}</h3>
        <p className="lead">{t("autoListLead")}</p>
        <div className="card">
          <StackTable
            columns={[{ label: t("cols.customer"), role: "party", sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }, { label: t("cols.reason"), role: "status", sortable: "text" }, { label: t("cols.invoice"), sortable: "text" }, { label: t("cols.days"), className: "num", sortable: "number" }]}
            defaultSort={{ col: 4, dir: "desc" }}
            rows={auto.map((r) => ({ key: r.inv.id, cells: [<strong>{cust(r.customer)}</strong>, money(r.inv.amount, r.inv.cur), statusTag(r.status), <span className="mono">{r.inv.number}</span>, int(r.days)],
              values: [cust(r.customer), r.inv.amount, t(`status.${r.status}`), r.inv.number, r.days] }))}
          />
        </div>
        <h3 className="sub">{t("waitTitle")}</h3>
        <p className="lead">{t("waitLead")}</p>
        <div className="card">
          <StackTable
            columns={[{ label: t("cols.customer"), role: "party", sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }, { label: t("cols.status"), role: "status", sortable: "text" }, { label: t("cols.invoice"), sortable: "text" }, { label: t("cols.due"), sortable: "date" }]}
            defaultSort={{ col: 4, dir: "asc" }}
            rows={wait.map((r) => ({ key: r.inv.id, cells: [<strong>{cust(r.customer)}</strong>, money(r.inv.amount, r.inv.cur), statusTag(r.status), <span className="mono">{r.inv.number}</span>, date(r.inv.due)],
              values: [cust(r.customer), r.inv.amount, t(`status.${r.status}`), r.inv.number, r.inv.due] }))}
          />
        </div>
        <div className="actions">
          <Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>
          <Button className={pageAction(sel.pickable.length === 0)} onClick={() => go(3)}>{t("common:actions.nextArrow")}</Button>
        </div>
      </>
    );
  };

  // ---- Step 4: result, log and export ----
  const auditRows = (): AuditRow[] => {
    const time = (d: Date) => new Date(d).toLocaleTimeString(locale, { hour12: false });
    const out = log.map((e, n): AuditRow => {
      const base = { key: String(n), time: time(e.at), action: e.action, actionLabel: t(`audit.${e.action}`), by: tx(USER) };
      const tone = e.action === "sent" ? "approved" : e.action === "skipped" || e.action === "paused" ? "warn" : "";
      if (e.action === "stages") return { ...base, tone, title: t("stagesTitle"), change: `${e.before} → ${e.after}` };
      if (e.action === "country") return { ...base, tone: "prog", title: t("countryTitle"), change: `${countryName(e.before ?? HOME_COUNTRY)} → ${countryName(e.after ?? HOME_COUNTRY)}` };
      if (e.id.startsWith("pause:")) return { ...base, tone, title: cust(customerOf(e.id.slice(6) as CustomerId)), change: `${t(`status.${e.after === "paused" ? "paused" : "pending"}`)}` };
      const r = list.find((x) => x.inv.id === e.id)!;
      const st = (s?: string) => (s && s !== "pending" ? t(`status.${s}`) : t("status.pending"));
      return {
        ...base, tone, title: cust(r.customer), subject: r.inv.number,
        change: `${e.stage ? t(`stage.${e.stage}`) + " · " : ""}${st(e.before)} → ${st(e.after)}`,
        reason: e.reason ? t(`skip.${e.reason}`) : undefined,
      };
    });
    for (const [id, { at }] of clientOk) {
      const r = list.find((x) => x.inv.id === id);
      if (r) out.push({ key: `ok:${id}`, time: time(at), action: "clientApproved", actionLabel: t("audit.clientApproved"), tone: "approved", by: approverOf(r), title: cust(r.customer), subject: r.inv.number, change: t("clientApproved") });
    }
    const auto = list.filter((r) => r.status === "plan" || r.status === "dispute");
    out.push({ key: "run", time: "07:00:00", action: "auto", actionLabel: t("audit.auto"), title: t("runStart"),
      subject: auto.map((r) => `${r.inv.number} (${t(`status.${r.status}`)})`).join(", "), by: t("system") });
    return out;
  };

  const result = () => {
    const sentBy = (st: Stage) => list.filter((r) => r.status === "sent" && r.stage === st);
    return (
      <>
        <StepHeading title={t("s4Title")} lead={t("s4Lead")} actions={<>{exportBtn()}{exportLogBtn()}</>} />
        {kpiTiles()}
        <div className="card">
          <h3>{t("perStageTitle")}</h3>
          <StackTable
            columns={[{ label: t("cols.status"), role: "party" }, { label: t("cols.amount"), role: "amount", className: "num" }, { label: t("kSent"), role: "status", className: "num" }, { label: t("kExpected"), className: "num" }]}
            rows={STAGES.map((st) => {
              const xs = sentBy(st), rsd = xs.reduce((s, r) => s + toRsd(r.inv.amount, r.inv.cur), 0);
              return { key: st, cells: [<strong>{t(`stage.${st}`)}</strong>, money(rsd, "RSD"), int(xs.length), money(rsd * COLLECT_14D[st], "RSD")] };
            })}
          />
          <p className="muted small">{t("expectedNote", { f: COLLECT_14D.friendly * 100, s: COLLECT_14D.first * 100, l: COLLECT_14D.final * 100 })}</p>
        </div>
        <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{arr("rai").map((s) => <li key={s}>{s}</li>)}</ul></div>
        <Actions back={2} />
      </>
    );
  };

  // CSV (#131): headers in the active language, numbers with its decimal mark, ISO dates (csv.ts).
  const rowOf = (id: string) => list.find((x) => x.inv.id === id);
  const csvCols: CsvColumn<Row>[] = [
    { header: t("cols.client"), value: (r) => cname(r) },
    { header: t("cols.customer"), value: (r) => cust(r.customer) },
    { header: t("csv.country"), value: (r) => r.customer.country },
    { header: t("csv.language"), value: (r) => t(`langName.${r.customer.lang}`) },
    { header: t("cols.invoice"), value: (r) => r.inv.number },
    { header: t("cols.due"), value: (r) => r.inv.due, type: "date" },
    { header: t("cols.days"), value: (r) => Math.max(r.days, 0), type: "number", decimals: 0 },
    { header: t("csv.ageing"), value: (r) => t(`bucket.${r.bucket}`) },
    { header: t("cols.amount"), value: (r) => r.inv.amount, type: "number" },
    { header: t("csv.currency"), value: (r) => r.inv.cur },
    { header: t("cols.interest"), value: (r) => r.interest, type: "number" },
    { header: t("csv.fee"), value: (r) => r.fee, type: "number" },
    { header: t("csv.rate"), value: (r) => r.rule.ratePct, type: "number" },
    { header: t("csv.stage"), value: (r) => (r.stage && inRun(r) ? t(`stage.${r.stage}`) : "") },
    { header: t("cols.status"), value: (r) => t(`status.${r.status}`) },
    { header: t("cols.reason"), value: (r) => (r.dec?.reason ? t(`skip.${r.dec.reason}`) : "") },
    { header: t("csv.decidedBy"), value: (r) => (r.dec ? tx(USER) : "") },
  ];
  const logCols: CsvColumn<LogRow>[] = [
    { header: t("csv.time"), value: (e) => new Date(e.at), type: "datetime" },
    { header: t("csv.action"), value: (e) => t(`audit.${e.action}`) },
    { header: t("cols.invoice"), value: (e) => rowOf(e.id)?.inv.number ?? "" },
    { header: t("cols.customer"), value: (e) => (e.id.startsWith("pause:") ? cust(customerOf(e.id.slice(6) as CustomerId)) : rowOf(e.id) ? cust(rowOf(e.id)!.customer) : "") },
    { header: t("csv.stage"), value: (e) => (e.stage ? t(`stage.${e.stage}`) : "") },
    { header: t("csv.before"), value: (e) => e.before ?? "" },
    { header: t("csv.after"), value: (e) => e.after ?? "" },
    { header: t("cols.reason"), value: (e) => (e.reason ? t(`skip.${e.reason}`) : "") },
    { header: t("csv.decidedBy"), value: () => tx(USER) },
  ];
  const exportBtn = () => <CsvExportButton variant="default" className={pageAction(false)} filename="payment-reminders-2026-11-30.csv" columns={csvCols} data={() => list} />;
  const exportLogBtn = () => <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="payment-reminders-log-2026-11-30.csv" columns={logCols} data={() => log.slice().reverse()} />;

  const labels = arr("steps");
  const steps = [overview, stagesStep, review, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="pr"><ModulePage title={t("appName")} helpTo="/payment-reminders/help/" steps={steps} /></div>;
}

/** Back button at the bottom of the last step. */
function Actions({ back }: { back: number }) {
  const { t } = useTranslation("payment-reminders");
  const { go } = useStepNav();
  return <div className="actions"><Button onClick={() => go(back)}>{t("common:actions.backArrow")}</Button></div>;
}

/** The email head, body and signature (the per-row preview and the bulk summary's preview of the first email). */
function MailView({ mail }: { mail: ReturnType<typeof reminderMail> }) {
  const { t } = useTranslation("payment-reminders");
  return (
    <>
      <dl className="pr-mail-head">
        <dt>{t("from")}</dt><dd data-mail-from><b translate="no">{mail.fromName}</b> &lt;{mail.fromAddress}&gt;</dd>
        <dt>{t("to")}</dt><dd>{mail.to}</dd>
        <dt>{t("subject")}</dt><dd><b>{mail.subject}</b></dd>
      </dl>
      <div className="pr-mail-body" lang={mail.lang === "sr" ? "sr-Cyrl" : mail.lang}>{mail.body}</div>
      <p className="pr-mail-sig" data-mail-signature><span className="pr-mail-mono" aria-hidden="true">{mail.monogram}</span><span translate="no">{mail.signature}</span></p>
    </>
  );
}

export default function PaymentReminders() {
  const load = () => Promise.all([api.paymentReminders.get(), api.clientView.get(), api.admin.get()]);
  return moduleRoutes("payment-reminders", <ApiScreen load={load}>{([dto, cv, adm]) => <Tracker dto={dto} cv={cv} adm={adm} />}</ApiScreen>);
}
