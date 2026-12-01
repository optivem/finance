import type { CSSProperties } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { NEW_CLIENTS, clientName, isNewClient, type NewClientId } from "@/lib/clients";
import { api } from "@/lib/api";
import type { OnbDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CardTop, ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { StackTable } from "@/module-template/StackTable";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { useDecisionStore } from "@/module-template/useDecisions";
import type { Kyc, OnbClient, StageId, Task, TaskStatus } from "./data";
import {
  allDone, bindData, blockedN, clientOf, currentStage, D, daysSince, doneCount, doneKey, dueOf, isOverdue, kpis, kycKey, kycOf, lateN, onboardedAt,
  ownerOf, riskOf, taskKey, taskState, tasksOf, waitingN, type Dec, type Decs, type Extra, type LogRow, type OnbState,
} from "./logic";
import "./style.css";

const TONE: Record<TaskStatus, string> = { done: "approved", waiting: "warn", blocked: "rejected", todo: "" };

function Workflow({ dto }: { dto: OnbDto }) {
  bindData(dto.data);
  const { t } = useTranslation("client-onboarding");
  const { tx, locale } = useTx();
  const [params] = useSearchParams();
  const fromUrl = params.get("client");
  const [cur, setCur] = useState<NewClientId>(fromUrl && isNewClient(fromUrl) ? fromUrl : "n2");
  const { decisions, log, update } = useDecisionStore<Dec, LogRow, Extra>({ saved: dto.state, save: api.clientOnboarding.save });
  const decs = decisions as Decs;
  const pickId = useId();

  const day = (iso: string) => formatDate(iso, locale, { year: false });
  const stamp = (d: Date) => formatDate(d, locale, { year: false, time: true });
  const money = (n: number) => formatMoney(n, locale, "RSD", { whole: true });
  const cname = (id: NewClientId) => tx(clientName(id));
  const contact = (id: NewClientId) => NEW_CLIENTS.find((c) => c.id === id)!.contact;
  const person = (id: string, c: OnbClient) => (id === "client" ? `${tx(contact(c.id))} (${t("role.client")})` : tx(D.PEOPLE.find((p) => p.id === id)!.name));
  const reasons = t("blockReasons", { returnObjects: true }) as string[];
  const bar = (done: number, total: number) => (
    <><span className="pbar" role="img" aria-label={`${done} / ${total}`}><span style={{ "--w": `${Math.round((done / total) * 100)}%` } as CSSProperties} /></span> <span className="pnum">{done} / {total}</span></>
  );

  // ---- Changes: each one is one line in the decision log; the last task done marks the client onboarded ----
  const change = (c: OnbClient, task: Task, patch: Partial<{ status: TaskStatus; reason: number; owner: string }>) => update((s) => {
    const d = s.decisions as Decs;
    const before = taskState(c, task, d);
    const owner = ownerOf(c, task, d);
    const next: Dec = { ...before, ...patch, kind: "task" };
    if (next.status !== "blocked") delete next.reason;
    else if (next.reason === undefined) next.reason = 0;
    if (patch.owner !== undefined) next.owner = patch.owner;
    const decisions: Decs = { ...d, [taskKey(c.id, task.id)]: next };
    const entry: LogRow = patch.owner !== undefined
      ? { at: new Date(), client: c.id, task: task.id, action: "reassigned", from: owner, to: patch.owner }
      : { at: new Date(), client: c.id, task: task.id, action: next.status, from: before.status, to: next.status, reason: next.reason };
    const logs: LogRow[] = [entry];
    const wasDone = !!d[doneKey(c.id)];
    if (allDone(c, decisions) && !wasDone) {
      decisions[doneKey(c.id)] = { kind: "onboarded", at: new Date() };
      logs.unshift({ at: new Date(), client: c.id, action: "onboarded" });
    } else if (!allDone(c, decisions) && wasDone) {
      delete decisions[doneKey(c.id)];
      logs.unshift({ at: new Date(), client: c.id, action: "reopened" });
    }
    return { ...s, decisions, log: [...logs, ...s.log] } as OnbState;
  });
  const setKyc = (c: OnbClient, k: Kyc) => update((s) => {
    const before = riskOf(kycOf(c, s.decisions as Decs));
    return { ...s, decisions: { ...s.decisions, [kycKey(c.id)]: { kind: "kyc", kyc: k } }, log: [{ at: new Date(), client: c.id, task: "k3", action: "risk", from: before, to: riskOf(k) }, ...s.log] };
  });

  const stageTag = (c: OnbClient) => {
    const st = currentStage(c, decs);
    return st ? <span className="tag prog">{t("stageN", { n: D.STAGES.indexOf(st) + 1, name: t(`stage.${st}.title`) })}</span> : <span className="tag approved">{t("onboarded")}</span>;
  };
  const flags = (c: OnbClient) => {
    const b = blockedN(c, decs), l = lateN(c, decs), w = waitingN(c, decs);
    return (
      <span className="onb-flags">
        {b > 0 && <span className="tag rejected" data-flag="blocked">{t("flag.blocked", { count: b })}</span>}
        {l > 0 && <span className="tag warn" data-flag="late">{t("flag.late", { count: l })}</span>}
        {w > 0 && <span className="tag warn" data-flag="waiting">{t("flag.waiting", { count: w })}</span>}
      </span>
    );
  };
  const kpiRow = () => {
    const k = kpis(decs);
    return (
      <KpiTiles items={[
        { label: t("k.active"), value: <span data-kpi="active">{k.active}</span>, tone: "ai" },
        { label: t("k.avg"), value: <span data-kpi="avg">{t("days", { count: k.avgDays })}</span>, tone: "good" },
        { label: t("k.waiting"), value: <span data-kpi="waiting">{k.waiting}</span>, tone: "warn" },
        { label: t("k.overdue"), value: <span data-kpi="overdue">{k.overdue}</span>, tone: k.overdue ? "warn" : "good" },
      ]} />
    );
  };

  // ---- Step 1: the clients being onboarded ----
  const overview = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
      {kpiRow()}
      <div className="card">
        <CardTop title={t("listTitle")} />
        <StackTable
          className="onb-list"
          columns={[
            { label: t("cols.client"), role: "party" }, { label: t("cols.progress"), role: "amount" }, { label: t("cols.stage"), role: "status" },
            { label: t("cols.days"), role: "date" }, { label: t("cols.lead") }, { label: "", role: "act" },
          ]}
          rows={D.ONB_CLIENTS.map((c) => ({
            key: c.id,
            cells: [
              <span data-client-row={c.id}><strong>{cname(c.id)}</strong><br /><small className="muted">{t("since", { date: day(c.start) })}</small></span>,
              <span data-progress={c.id}>{bar(doneCount(c, decs), D.TASKS.length)}</span>,
              <>{stageTag(c)} {flags(c)}</>,
              t("days", { count: daysSince(c, decs) }),
              person(c.lead, c),
              <Button className="onb-btn" onClick={() => { setCur(c.id); go(1); }}>{t("open")}</Button>,
            ],
          }))}
        />
      </div>
      <StepActions />
    </>
  );

  // ---- Step 2: the workflow of one client ----
  const taskRow = (c: OnbClient, task: Task, history: AuditRow[]) => {
    const st = taskState(c, task, decs), owner = ownerOf(c, task, decs), late = isOverdue(c, task, decs);
    const k = `${c.id}-${task.id}`;
    const owners = task.role === "client" ? ["client", ...D.PEOPLE.map((p) => p.id)] : D.PEOPLE.map((p) => p.id);
    return {
      key: task.id,
      cells: [
        <span data-task={task.id}><strong>{t(`task.${task.id}`)}</strong>{task.request && <> <span className="tag">{t("clientSees")}</span></>}<RecordHistory rows={history} id={taskKey(c.id, task.id)} /></span>,
        <span className={late ? "onb-late" : ""}>{day(dueOf(c, task))}{late && <> · {t("late")}</>}</span>,
        <span data-status={task.id} data-st={st.status}><span className={`tag ${TONE[st.status]}`}>{t(`st.${st.status}`)}</span>{st.status === "blocked" && st.reason !== undefined && <small className="muted"> {reasons[st.reason]}</small>}</span>,
        <div className="onb-ctl">
          <div className="onb-done">
            <input type="checkbox" id={`done-${k}`} data-tick={task.id} checked={st.status === "done"} onChange={(e) => change(c, task, { status: e.target.checked ? "done" : "todo" })} />
            <label htmlFor={`done-${k}`}>{t("doneLabel")}</label>
          </div>
          {st.status !== "done" && (
            <div className="onb-field">
              <label htmlFor={`st-${k}`}>{t("statusLabel")}</label>
              <select id={`st-${k}`} data-set-status={task.id} value={st.status} onChange={(e) => change(c, task, { status: e.target.value as TaskStatus })}>
                {(["todo", "waiting", "blocked"] as const).map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}
              </select>
            </div>
          )}
          {st.status === "blocked" && (
            <div className="onb-field">
              <label htmlFor={`re-${k}`}>{t("reasonLabel")}</label>
              <select id={`re-${k}`} data-reason={task.id} value={st.reason ?? 0} onChange={(e) => change(c, task, { status: "blocked", reason: +e.target.value })}>
                {reasons.map((r, i) => <option key={r} value={i}>{r}</option>)}
              </select>
            </div>
          )}
          <div className="onb-field">
            <label htmlFor={`ow-${k}`}>{t("ownerLabel")}</label>
            <select id={`ow-${k}`} data-owner={task.id} value={owner} onChange={(e) => change(c, task, { owner: e.target.value })}>
              {owners.map((p) => <option key={p} value={p}>{person(p, c)}</option>)}
            </select>
          </div>
        </div>,
      ],
    };
  };

  const stageExtra = (c: OnbClient, s: StageId) => {
    if (s === "engage") return <p className="small">{t("services")}: {c.services.map((x) => t(`service.${x}`)).join(", ")} · {t("fee")}: <b>{money(c.fee)}</b> {t("perMonth")}</p>;
    if (s === "kyc") {
      const k = kycOf(c, decs), r = riskOf(k);
      const sel = (key: "country" | "cash" | "structure", opts: readonly string[]) => (
        <div className="onb-field">
          <label htmlFor={`kyc-${key}`}>{t(`kyc.${key}`)}</label>
          <select id={`kyc-${key}`} data-kyc={key} value={String(k[key])} onChange={(e) => setKyc(c, { ...k, [key]: key === "cash" ? e.target.value === "true" : e.target.value } as Kyc)}>
            {opts.map((o) => <option key={o} value={o}>{t(`kyc.${key}Opt.${o}`)}</option>)}
          </select>
        </div>
      );
      return (
        <div className="onb-kyc">
          <p className="small">{t("kyc.owners")}: {c.owners.map((o) => `${tx(o.name)} (${o.share}%)`).join(", ")}</p>
          <div className="onb-kyc-grid">{sel("country", ["home", "eu", "other"])}{sel("cash", ["false", "true"])}{sel("structure", ["simple", "holding", "foreign"])}</div>
          <p><b>{t("kyc.rating")}:</b> <span className={`tag ${r === "high" ? "rejected" : r === "medium" ? "warn" : "approved"}`} data-risk={r}>{t(`risk.${r}`)}</span> · {t("kyc.sanctions")}</p>
          <p className="muted small">{t("kyc.note")}</p>
        </div>
      );
    }
    if (s === "docs") return <p className="small">{t("docsNote")} <Link className="onb-link" to={`/client-view/?client=${c.id}`}>{t("openClientView")}</Link></p>;
    if (s === "setup") return <p className="small">{t("setupNote")} <Link className="onb-link" data-setup-link to={`/client-setup/?client=${c.id}`}>{t("openSetup")}</Link></p>;
    if (s === "first") { const at = onboardedAt(c, decs); return at ? <p className="small"><span className="tag approved" data-onboarded>{t("onboarded")}</span> {t("onboardedOn", { date: day(at), days: t("days", { count: daysSince(c, decs) }) })}</p> : <p className="muted small">{t("firstNote")}</p>; }
    return null;
  };

  const workflow = () => {
    const c = clientOf(cur);
    const history = auditRows();
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <div className="picker">
          <label htmlFor={pickId}>{t("common:template.clientLabel")}</label>
          <select id={pickId} value={cur} data-onb-pick onChange={(e) => setCur(e.target.value as NewClientId)}>
            {D.ONB_CLIENTS.map((x) => <option key={x.id} value={x.id}>{cname(x.id)}</option>)}
          </select>
        </div>
        {kpiRow()}
        <div className="card onb-head">
          <p><strong>{cname(c.id)}</strong> · {t("since", { date: day(c.start) })} · {t("days", { count: daysSince(c, decs) })}</p>
          <p data-progress={c.id}>{bar(doneCount(c, decs), D.TASKS.length)} {stageTag(c)} {flags(c)}</p>
          <p className="muted small">{t("leadBy", { name: person(c.lead, c) })}</p>
        </div>
        {D.STAGES.map((s, i) => {
          const tasks = tasksOf(s), d = doneCount(c, decs, tasks);
          return (
            <section className="card onb-stage" key={s} data-stage={s} aria-labelledby={`h-${s}`}>
              <div className="onb-stage-h">
                <h3 id={`h-${s}`}>{i + 1}. {t(`stage.${s}.title`)}</h3>
                <span className={`tag ${d === tasks.length ? "approved" : currentStage(c, decs) === s ? "prog" : ""}`}>{d} / {tasks.length}</span>
              </div>
              <p className="muted small">{t(`stage.${s}.lead`)}</p>
              {stageExtra(c, s)}
              <StackTable
                className="onb-tasks"
                columns={[{ label: t("cols.task"), role: "party" }, { label: t("cols.due"), role: "date" }, { label: t("cols.status"), role: "status" }, { label: "", role: "act" }]}
                rows={tasks.map((task) => taskRow(c, task, history))}
              />
            </section>
          );
        })}
        <StepActions />
      </>
    );
  };

  // ---- Step 3: decision log ----
  const word = (e: LogRow, v?: string) => {
    if (v === undefined) return "";
    if (e.action === "reassigned") return person(v, clientOf(e.client));
    if (e.action === "risk") return t(`risk.${v}`);
    return t(`st.${v}`);
  };
  const auditRows = (): AuditRow[] => log.map((e, n) => ({
    key: String(n), recordId: e.task ? taskKey(e.client, e.task) : e.client, time: stamp(e.at), action: e.action, actionLabel: t(`act.${e.action}`),
    tone: e.action === "done" || e.action === "onboarded" ? "approved" : e.action === "blocked" ? "rejected" : e.action === "waiting" || e.action === "reopened" ? "warn" : "",
    title: e.task ? t(`task.${e.task}`) : t("onboarded"), subject: cname(e.client),
    change: e.from !== undefined ? `${word(e, e.from)} → ${word(e, e.to)}` : undefined,
    reason: e.action === "blocked" && e.reason !== undefined ? reasons[e.reason] : undefined,
    by: tx(D.PEOPLE[1].name),
  }));
  const logStep = () => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
      {kpiRow()}
      <AuditLog rows={auditRows()} title={t("audit.title")} lead={t("audit.lead")} empty={t("audit.empty")} />
      <StepActions />
    </>
  );

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, workflow, logStep].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} steps={steps} />;
}

export default function ClientOnboarding() {
  return moduleRoutes("client-onboarding", <ApiScreen load={api.clientOnboarding.get}>{(dto) => <Workflow dto={dto} />}</ApiScreen>);
}
