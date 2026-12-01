import type { CSSProperties } from "react";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import { reopenPeriod, signOffPeriod, usePeriodSignOff } from "@/lib/period";
import { actingWho, useSession } from "@/lib/session";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ClientStrip } from "@/shell/ClientStrip";
import { ModuleLink } from "@/shell/ModuleLink";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { ClientPicker } from "@/module-template/ClientPicker";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CardTop, ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { Fragment } from "react";
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { pageAction } from "@/module-template/DecisionButtons";
import { AI_LOW, AREAS, BEFORE_DAY, BLK_TPL, BLOCKERS, IC_BALANCE, MODULE_SLUG, TARGET_DAY, TASKS, type Task, type TaskStatus } from "./data";
import { forecast, isOpen, openCount, pendingCount, taskStatus, tasksDone, blockersOf } from "./logic";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import type { CloseDto, CloseMeta } from "@/lib/contracts";
import { useDecisions } from "@/module-template/useDecisions";
import "./style.css";

function Tracker({ dto }: { dto: CloseDto }) {
  const { t } = useTranslation("month-end-close");
  const { tx, locale } = useTx();
  const [cur, setCur] = useClient("c4"); // the shared client choice (#128); with all clients, the one with the most blockers
  const { decisions: dec, log, decide } = useDecisions<CloseMeta>({ saved: dto.state, save: api.monthEndClose.save });

  const money = (n: number) => formatMoney(n, locale, "RSD");
  const idx = (id: ClientId) => CLIENTS.findIndex((c) => c.id === id);
  const wd = (n: number) => t("wd", { n });
  const fc = (id: ClientId) => forecast(id, dec);
  const name = (id: ClientId) => tx(clientById(id).name);
  const tagFor = (s: TaskStatus) => <span className={`tag ${s === "done" ? "approved" : s === "blocked" ? "rejected" : s === "progress" ? "prog" : ""}`}>{t(`st.${s}`)}</span>;
  const bar = (done: number, total: number) => (
    <><span className="pbar" role="img" aria-label={`${done} / ${total}`}><span style={{ "--w": `${Math.round((done / total) * 100)}%` } as CSSProperties} /></span> <span className="pnum">{done} / {total}</span></>
  );

  // Tile state (#136): blockers still open need a look; a forecast after the target day needs a look, on target is done.
  const blockerState = (open: number, total: number) => ({ done: total - open, total, attention: open });
  const dayState = (day: number) => ({ done: day <= TARGET_DAY ? 1 : 0, total: 1, attention: day > TARGET_DAY ? 1 : 0 });

  // CSV columns (#131): translated headers, numbers with the language's decimal mark, ISO times.
  const clientCols: CsvColumn<(typeof CLIENTS)[number]>[] = [
    { header: t("ovCols.client"), value: (c) => tx(c.name) },
    { header: t("csv.done"), value: (c) => tasksDone(c.id, idx(c.id), dec), type: "number", decimals: 0 },
    { header: t("csv.total"), value: () => TASKS.length, type: "number", decimals: 0 },
    { header: t("ovCols.blockers"), value: (c) => openCount(c.id, dec), type: "number", decimals: 0 },
    { header: t("ovCols.forecast"), value: (c) => wd(fc(c.id)) },
    { header: t("ovCols.before"), value: () => wd(BEFORE_DAY) },
    { header: t("ovCols.status"), value: (c) => t(`ovStatus.${fc(c.id) <= TARGET_DAY ? "track" : "risk"}`) },
  ];
  const taskCols: CsvColumn<Task>[] = [
    { header: t("csv.area"), value: (x) => t(`areas.${x.area}`) },
    { header: t("cols.task"), value: (x) => t(`tasks.${x.id}`) },
    { header: t("cols.owner"), value: (x) => t(`owners.${x.owner}`) },
    { header: t("cols.due"), value: (x) => wd(x.wd) },
    { header: t("cols.status"), value: (x) => t(`st.${taskStatus(x, cur, idx(cur), dec)}`) },
  ];

  const change = (id: string, action: "confirmed" | "rejected" | "undone", reason?: number) => {
    const b = BLOCKERS.find((x) => x.id === id)!;
    const before = fc(b.client);
    const next = { ...dec };
    if (action === "undone") delete next[id]; else next[id] = { action, reason };
    decide(id, action, { before, after: forecast(b.client, next) }, reason);
  };

  const rejectReasons = t("rejectReasons", { returnObjects: true }) as string[];
  const signOff = usePeriodSignOff();
  const who = actingWho(useSession());

  // Sign-off of the period (#128): locks November 2026; the period chip in the shell bar shows "locked". A person can reopen it.
  const signOffCard = (open: number) => (
    <div className={`card mc-signoff${signOff ? " done" : ""}`} data-signoff-card={signOff ? "locked" : "open"}>
      <h3>{t("signoff.title")}</h3>
      {signOff ? (
        <>
          <p>{t("signoff.done", { who: tx(signOff.by), at: formatDate(signOff.at, locale, { time: true }) })}</p>
          <Button className={pageAction(false)} onClick={reopenPeriod} data-reopen>{t("signoff.reopen")}</Button>
        </>
      ) : (
        <>
          <p>{open ? t("signoff.leadOpen", { n: open }) : t("signoff.lead")}</p>
          <Button variant="primary" onClick={() => signOffPeriod(who?.name ?? "Ana Petrović")} data-signoff>{t("signoff.btn")}</Button>
        </>
      )}
    </div>
  );

  // ---- Step 0: clients ----
  const overview = ({ go }: StepNav) => {
    const total = TASKS.length * CLIENTS.length;
    const done = CLIENTS.reduce((n, c, i) => n + tasksDone(c.id, i, dec), 0);
    const open = CLIENTS.reduce((n, c) => n + openCount(c.id, dec), 0);
    const f = CLIENTS.map((c) => fc(c.id));
    const onT = f.filter((x) => x <= TARGET_DAY).length;
    const k = "ovCols.";
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} label={t("csv.clients")} filename="month-end-close-clients-2026-11.csv" columns={clientCols} data={() => [...CLIENTS]} />} />
        <KpiTiles items={[
          { label: t("kTasks"), value: `${done} / ${total}`, state: { done, total } },
          { label: t("kBlockers"), value: open, state: blockerState(open, BLOCKERS.length) },
          { label: t("kForecast"), value: wd(Math.max(...f)), state: dayState(Math.max(...f)) },
          { label: t("kOnTarget"), value: `${onT} / ${CLIENTS.length}`, state: { done: onT, total: CLIENTS.length, attention: CLIENTS.length - onT } },
        ]} />
        <div className="card"><h3>{t("strip.title", { ns: "common" })}</h3><ClientStrip /></div>
        {(
          <div className="card" data-tour="close-overview">
            <CardTop title={t("ovTitle")} action={<Button className={pageAction(false)} onClick={() => { setCur("c4"); go(1); }}>{t("openBtn")}</Button>} />
            <StackTable
              columns={[
                { label: t(k + "client"), role: "party" }, { label: t(k + "progress") }, { label: t(k + "blockers"), className: "num" },
                { label: t(k + "forecast"), role: "date" }, { label: t(k + "before") }, { label: t(k + "status"), role: "status" }, { label: "", role: "act", className: "cact" },
              ]}
              rows={CLIENTS.map((c, i) => {
                const ok = f[i] <= TARGET_DAY;
                return {
                  key: c.id,
                  cells: [
                    <strong>{tx(c.name)}</strong>, bar(tasksDone(c.id, i, dec), TASKS.length), openCount(c.id, dec),
                    <strong className={ok ? "okday" : "lateday"}>{wd(f[i])}</strong>, wd(BEFORE_DAY),
                    <span className={`tag ${ok ? "approved" : "rejected"}`}>{t(`ovStatus.${ok ? "track" : "risk"}`)}</span>,
                    <Button variant="mini" onClick={() => { setCur(c.id); go(1); }}>{t("openBtn")}</Button>,
                  ],
                };
              })}
            />
            <p className="muted small">{t("s0Note")}</p>
          </div>
        )}
        <StepActions />
      </>
    );
  };

  // ---- Step 1: checklist ----
  // One table for all areas (#137): an area header row above its tasks, so Owner / Due / Status line up across areas.
  const checklist = ({ go }: StepNav) => {
    const ci = idx(cur), f = fc(cur), open = openCount(cur, dec), done = tasksDone(cur, ci, dec);
    const c = "cols.";
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} label={t("csv.tasks")} filename={`month-end-close-checklist-${cur}-2026-11.csv`} columns={taskCols} data={() => TASKS} />} />
        <ClientPicker value={cur} onChange={setCur} />
        <KpiTiles items={[
          { label: t("kTasks"), value: `${done} / ${TASKS.length}`, state: { done, total: TASKS.length } },
          { label: t("kBlockers"), value: open, state: blockerState(open, blockersOf(cur).length) },
          { label: t("ovCols.forecast"), value: wd(f), state: dayState(f) },
          { label: t("kBefore"), value: wd(BEFORE_DAY) },
        ]} />
        <div className="card"><h3>{t("strip.title", { ns: "common" })}</h3><ClientStrip ids={[cur]} showName={false} /></div>
        <div className="card">
          <table className="stack-table mc-check">
            <thead><tr><th>{t(c + "task")}</th><th>{t(c + "owner")}</th><th>{t(c + "due")}</th><th>{t(c + "status")}</th><th className="cact" /></tr></thead>
            <tbody>
              {AREAS.map((a) => (
                <Fragment key={a}>
                  <tr className="mc-group"><th colSpan={5} scope="colgroup">{t(`areas.${a}`)}</th></tr>
                  {TASKS.filter((x) => x.area === a).map((x) => {
                    const hasB = blockersOf(cur).some((b) => BLK_TPL[b.tpl].task === x.id && isOpen(b, dec));
                    return (
                      <tr key={x.id}>
                        <td className="st-party" data-label={t(c + "task")}><strong>{t(`tasks.${x.id}`)}</strong></td>
                        <td className="mc-owner" data-label={t(c + "owner")}>{t(`owners.${x.owner}`)}</td>
                        <td className="st-date" data-label={t(c + "due")}>{wd(x.wd)}</td>
                        <td className="st-status" data-label={t(c + "status")}>{tagFor(taskStatus(x, cur, ci, dec))}</td>
                        <td className="st-act cact">
                          {x.link && <ModuleLink slug={MODULE_SLUG[x.link]} className={pageAction(false)}>{t("linkOpen")}</ModuleLink>}
                          {x.id === "r1" && <ModuleLink slug="financial-statements" className={pageAction(false)}>{t("linkOpen")}</ModuleLink>}
                          {hasB && <Button variant="ghost" onClick={() => go(2)}>{t("seeBlocker")}</Button>}
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: blockers + AI suggestions ----
  const logRows = (): AuditRow[] => log.map((e, n) => {
    const b = BLOCKERS.find((x) => x.id === e.id)!;
    return {
      key: `${n}-${e.id}`,
      recordId: e.id,
      time: formatTime(e.at, locale, true),
      action: e.action,
      actionLabel: t(`logAct.${e.action}`),
      title: t(`blockers.${b.tpl}.title`),
      subject: name(b.client),
      by: t("by"),
      change: t("forecastChange", { from: wd(e.meta.before), to: wd(e.meta.after) }),
      reason: e.reason !== undefined ? rejectReasons[e.reason] : undefined,
    };
  });
  const auditLog = () => <AuditLog rows={logRows()} title={t("logTitle")} lead={t("logLead")} empty={t("logEmpty")} />;

  const suggestions = (): Suggestion[] => blockersOf(cur).map((b) => {
    const tpl = BLK_TPL[b.tpl], task = TASKS.find((q) => q.id === tpl.task)!, d = dec[b.id], f = fc(cur);
    const n = b.ctx.n ?? 0;
    const impact = d
      ? d.action === "confirmed" ? t("impactAfter", { day: wd(f) }) : <>{t("rejectedNote")}{d.reason !== undefined && ` (${rejectReasons[d.reason]})`}</>
      : t("impact", { from: wd(f), to: wd(f - tpl.slip) });
    return {
      id: b.id,
      kicker: `${t(`areas.${task.area}`)} · ${t("taskLabel")}: ${t(`tasks.${task.id}`)}`,
      title: t(`blockers.${b.tpl}.title`),
      confidence: tpl.conf,
      impact,
      body: (
        <>
          <p>{t(`blockers.${b.tpl}.summary`, { count: n, n, bank: b.ctx.bank })}</p>
          {b.tpl === "ic" && <ValidationIssue tone="warn" issue="ic_balance" field={t("icField")}
            compare={{ a: { source: "ledger", value: money(IC_BALANCE.ours) }, b: { source: "partner", value: money(IC_BALANCE.theirs) }, diff: money(IC_BALANCE.ours - IC_BALANCE.theirs) }} />}
          <p className="next"><b>{t("nextLabel")}:</b> <span className="act">{t(`actions.${tpl.action}`)}</span>. {t(`blockers.${b.tpl}.next`)}</p>
          <p><b>{t("whyLabel")}:</b> {t(`blockers.${b.tpl}.why`)}</p>
        </>
      ),
    };
  });

  const blockersStep = () => {
    const f = fc(cur);
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <ClientPicker value={cur} onChange={setCur} />
        <KpiTiles items={[
          { label: t("kBlockers"), value: openCount(cur, dec), state: blockerState(openCount(cur, dec), blockersOf(cur).length) },
          { label: t("ovCols.forecast"), value: wd(f), state: dayState(f) },
          { label: t("kBefore"), value: wd(BEFORE_DAY) },
        ]} />
        <SuggestionQueue
          items={suggestions()} decisions={dec} rejectReasons={rejectReasons} lowBelow={AI_LOW} lowFlag={t("lowFlag")} empty={t("noBlockers")}
          onConfirm={(id) => change(id, "confirmed")} onReject={(id, r) => change(id, "rejected", r)} onUndo={(id) => change(id, "undone")} history={logRows()}
        />
        {auditLog()}
        <StepActions />
      </>
    );
  };

  // ---- Step 3: result ----
  const result = () => {
    const f = CLIENTS.map((c) => fc(c.id));
    const saved = f.map((x) => BEFORE_DAY - x);
    const totalSaved = saved.reduce((a, b) => a + b, 0);
    const decided = BLOCKERS.filter((b) => dec[b.id]).length;
    const avg = f.reduce((a, b) => a + b, 0) / f.length;
    const onT = f.filter((x) => x <= TARGET_DAY).length;
    const pct = (d: number) => (d / BEFORE_DAY) * 100;
    const open = BLOCKERS.filter((b) => isOpen(b, dec)).length, pend = pendingCount(dec);
    const L = (k: string) => t(k);
    const rc = (k: string) => t(`resCols.${k}`);
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kDecided"), value: `${decided} / ${BLOCKERS.length}`, state: { done: decided, total: BLOCKERS.length } },
          { label: t("kSaved"), value: totalSaved },
          { label: t("kAvg"), value: t("wd", { n: formatMoney(avg, locale) }), state: dayState(avg) },
          { label: t("kOnTarget"), value: `${onT} / ${CLIENTS.length}`, state: { done: onT, total: CLIENTS.length, attention: CLIENTS.length - onT } },
        ]} />
        {signOffCard(open)}
        <div className="card">
          <h3>{t("chartTitle")}</h3>
          <ul className="legend"><li><i className="sw b-manual" />{t("legBefore")}</li><li><i className="sw b-auto" />{t("legNow")}</li><li><i className="sw tg" />{t("legTarget")}</li></ul>
          <div className="bars2">
            {CLIENTS.map((c, i) => (
              <div className="crow" key={c.id}>
                <label>{tx(c.name)}</label>
                <div className="ctrack"><span className="tmark" style={{ "--l": `${pct(TARGET_DAY)}%` } as CSSProperties} /><span className="cb b-manual" style={{ "--w": `${pct(BEFORE_DAY)}%` } as CSSProperties} /><span className="cb b-auto" style={{ "--w": `${pct(f[i])}%` } as CSSProperties} /></div>
                <b>{wd(f[i])}</b>
              </div>
            ))}
          </div>
          <p className="per-month">{t("perMonth", { n: totalSaved })}</p>
        </div>
        <div className="card">
          <StackTable
            columns={[{ label: rc("client"), role: "party" }, { label: rc("before") }, { label: rc("now") }, { label: rc("saved"), role: "status", className: "num" }]}
            rows={CLIENTS.map((c, i) => ({ key: c.id, cells: [<strong>{tx(c.name)}</strong>, wd(BEFORE_DAY), wd(f[i]), t("daysUnit", { count: saved[i] })] }))}
          />
        </div>
        <InsightLines items={[
          { id: "close", label: L("insClose"), text: t("insCloseText", { onTarget: onT, latest: wd(Math.max(...f)), saved: totalSaved }),
            basis: [[t("insBasis.latest"), wd(Math.max(...f))], [t("insBasis.target"), wd(TARGET_DAY)]] },
          { id: "block", label: L("insBlock"), text: t("insBlockText", { open, pending: pend }),
            basis: [[t("insBasis.open"), open], [t("insBasis.pending"), pend]] },
        ]} />
        <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ul></div>
        {auditLog()}
        <StepActions extra={<CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="month-end-close-decisions-2026-11.csv" columns={logCols} data={() => log.slice().reverse()} />} />
      </>
    );
  };

  // Decision log as CSV (#131): time, client, blocker, suggestion, confidence, decision, reason, forecast before/after, user.
  const blk = (id: string) => BLOCKERS.find((x) => x.id === id)!;
  const logCols: CsvColumn<(typeof log)[number]>[] = [
    { header: t("csv.time"), value: (e) => e.at, type: "datetime" },
    { header: t("ovCols.client"), value: (e) => name(blk(e.id).client) },
    { header: t("csv.blocker"), value: (e) => t(`blockers.${blk(e.id).tpl}.title`) },
    { header: t("csv.suggestion"), value: (e) => t(`actions.${BLK_TPL[blk(e.id).tpl].action}`) },
    { header: t("csv.confidence"), value: (e) => BLK_TPL[blk(e.id).tpl].conf, type: "number", decimals: 0 },
    { header: t("csv.decision"), value: (e) => t(`logAct.${e.action}`) },
    { header: t("csv.reason"), value: (e) => (e.reason !== undefined ? rejectReasons[e.reason] : "") },
    { header: t("csv.fBefore"), value: (e) => wd(e.meta.before) },
    { header: t("csv.fAfter"), value: (e) => wd(e.meta.after) },
    { header: t("csv.user"), value: () => t("by") },
  ];

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, checklist, blockersStep, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/month-end-close/help/" steps={steps} />;
}

export default function MonthEndClose() {
  return moduleRoutes("month-end-close", <ApiScreen load={api.monthEndClose.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
