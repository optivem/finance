import type { CSSProperties } from "react";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import { reopenPeriod, signOffPeriod, usePeriodSignOff } from "@/lib/period";
import { actingWho, useSession } from "@/lib/session";
import i18n from "@/i18n";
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
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { formatMoney } from "@/lib/format";
import { AI_LOW, AREAS, BEFORE_DAY, BLK_TPL, BLOCKERS, IC_BALANCE, MODULE_SLUG, TARGET_DAY, TASKS, type TaskStatus } from "./data";
import { forecast, isOpen, openCount, pendingCount, taskStatus, tasksDone, blockersOf } from "./logic";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import type { CloseDto, CloseMeta } from "@/lib/contracts";
import { useDecisions } from "@/module-template/useDecisions";
import "./style.css";

const NS = "month-end-close";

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
          <p>{t("signoff.done", { who: tx(signOff.by), at: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(signOff.at)) })}</p>
          <Button onClick={reopenPeriod} data-reopen>{t("signoff.reopen")}</Button>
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
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        <KpiTiles items={[
          { label: t("kTasks"), value: `${done} / ${total}`, tone: "good" },
          { label: t("kBlockers"), value: open, tone: "warn" },
          { label: t("kForecast"), value: wd(Math.max(...f)), tone: "ai" },
          { label: t("kOnTarget"), value: `${onT} / ${CLIENTS.length}`, tone: "good" },
        ]} />
        <div className="card"><h3>{t("strip.title", { ns: "common" })}</h3><ClientStrip /></div>
        {(
          <div className="card" data-tour="close-overview">
            <CardTop title={t("ovTitle")} action={<Button variant="primary" onClick={() => { setCur("c4"); go(1); }}>{t("openBtn")}</Button>} />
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
  const checklist = ({ go }: StepNav) => {
    const ci = idx(cur), f = fc(cur);
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <ClientPicker value={cur} onChange={setCur} />
        <KpiTiles items={[
          { label: t("kTasks"), value: `${tasksDone(cur, ci, dec)} / ${TASKS.length}`, tone: "good" },
          { label: t("kBlockers"), value: openCount(cur, dec), tone: "warn" },
          { label: t("ovCols.forecast"), value: wd(f), tone: f <= TARGET_DAY ? "good" : "warn" },
          { label: t("kBefore"), value: wd(BEFORE_DAY) },
        ]} />
        <div className="card"><h3>{t("strip.title", { ns: "common" })}</h3><ClientStrip ids={[cur]} showName={false} /></div>
        {AREAS.map((a) => (
          <div className="card" key={a}>
            <h3>{t(`areas.${a}`)}</h3>
            <StackTable
              columns={[{ label: t("cols.task"), role: "party" }, { label: t("cols.owner") }, { label: t("cols.due"), role: "date", className: "mono" }, { label: t("cols.status"), role: "status" }, { label: "", role: "act", className: "cact" }]}
              rows={TASKS.filter((x) => x.area === a).map((x) => {
                const hasB = blockersOf(cur).some((b) => BLK_TPL[b.tpl].task === x.id && isOpen(b, dec));
                return {
                  key: x.id,
                  cells: [
                    <strong>{t(`tasks.${x.id}`)}</strong>, t(`owners.${x.owner}`), wd(x.wd), tagFor(taskStatus(x, cur, ci, dec)),
                    <>
                      {x.link && <ModuleLink slug={MODULE_SLUG[x.link]} className="mini">{t("linkOpen")}</ModuleLink>}
                      {x.id === "r1" && <ModuleLink slug="financial-statements" className="mini">{t("linkOpen")}</ModuleLink>}
                      {hasB && <Button variant="ghost" onClick={() => go(2)}>{t("seeBlocker")}</Button>}
                    </>,
                  ],
                };
              })}
            />
          </div>
        ))}
        <StepActions />
      </>
    );
  };

  // ---- Step 2: blockers + AI suggestions ----
  const logRows = (): AuditRow[] => log.map((e, n) => {
    const b = BLOCKERS.find((x) => x.id === e.id)!;
    return {
      key: `${n}-${e.id}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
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
          { label: t("kBlockers"), value: openCount(cur, dec), tone: "warn" },
          { label: t("ovCols.forecast"), value: wd(f), tone: f <= TARGET_DAY ? "good" : "warn" },
          { label: t("kBefore"), value: wd(BEFORE_DAY) },
        ]} />
        <SuggestionQueue
          items={suggestions()} decisions={dec} rejectReasons={rejectReasons} lowBelow={AI_LOW} lowFlag={t("lowFlag")} empty={t("noBlockers")}
          onConfirm={(id) => change(id, "confirmed")} onReject={(id, r) => change(id, "rejected", r)} onUndo={(id) => change(id, "undone")}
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
    const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    const onT = f.filter((x) => x <= TARGET_DAY).length;
    const pct = (d: number) => (d / BEFORE_DAY) * 100;
    const open = BLOCKERS.filter((b) => isOpen(b, dec)).length, pend = pendingCount(dec);
    const L = (k: string) => t(k);
    const rc = (k: string) => t(`resCols.${k}`);
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kDecided"), value: `${decided} / ${BLOCKERS.length}`, tone: "ai" },
          { label: t("kSaved"), value: totalSaved, tone: "good" },
          { label: t("kAvg"), value: t("wd", { n: nf.format(avg) }), tone: "warn" },
          { label: t("kOnTarget"), value: `${onT} / ${CLIENTS.length}`, tone: "good" },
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
        <StepActions extra={<CsvExportButton label={t("common:actions.exportLog")} filename="zatvaranje-meseca-odluke.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language: time, client, blocker, suggestion, confidence, decision, reason, forecast before/after, user.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const reasons = en("rejectReasons", { returnObjects: true }) as string[];
    const rows: (string | number)[][] = [en("csvHead", { returnObjects: true }) as string[]];
    log.slice().reverse().forEach((e) => {
      const b = BLOCKERS.find((x) => x.id === e.id)!, tpl = BLK_TPL[b.tpl];
      rows.push([e.at.toISOString().replace("T", " ").slice(0, 19), clientById(b.client).name, en(`blockers.${b.tpl}.title`), en(`actions.${tpl.action}`), tpl.conf, e.action,
        e.reason !== undefined ? reasons[e.reason] : "", "WD+" + e.meta.before, "WD+" + e.meta.after, en("by")]);
    });
    return rows;
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, checklist, blockersStep, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/month-end-close/help/" steps={steps} />;
}

export default function MonthEndClose() {
  return moduleRoutes("month-end-close", <ApiScreen load={api.monthEndClose.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
