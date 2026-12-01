import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { api } from "@/lib/api";
import type { AdminDto, AdminLogRow, ConnectorsDto } from "@/lib/contracts";
import { clientName, isAnyClient, type AnyClientId } from "@/lib/clients";
import {
  ADD_PREFIX, addedConnections, connKey, connViews, connectionFor, failStates, failedFor, renewedAccess, retryRun, schemaOf, type ConnState, type Connection, type Run,
} from "@/lib/connectors";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { StackTable } from "@/module-template/StackTable";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { useDecisionStore } from "@/module-template/useDecisions";
import { FROM_MAX, FROM_MIN, USER } from "./data";
import {
  ALL_CLIENTS, authOf, cfgKey, changedFields, clientsUsing, logId, newConnection, problems, splitNames, startCfg, tickKey,
  type Action, type Cfg, type Dec, type LogRow, type Problem, type Result, type Ticks, type Values,
} from "./logic";
import { StatusChip } from "./StatusChip";
import { FailedRecords, type PutFail } from "./FailedRecords";
import { GROUPS, SCHEDULES, type Schedule, type SystemSchema } from "./types";
import { MappingSlice } from "@/screens/code-mapping/Slice";
import "./style.css";

type Both = [ConnectorsDto, AdminDto];

/** A translated text with [1], [2] replaced by names kept as-is (product names, IDs, the value seen). */
function Named({ text, names }: { text: string; names: ReactNode[] }) {
  return <>{splitNames(text).map((p, i) => (typeof p === "number" ? <span key={i} className="cn-name" lang="en">{names[p]}</span> : <Fragment key={i}>{p}</Fragment>))}</>;
}

function useNames() {
  const { t } = useTranslation("connectors");
  return {
    sysName: (s: SystemSchema) => s.name ?? t(`sys.${s.id}`),
    fieldLabel: (id: string) => t(`f.${id}`),
    optLabel: (s: SystemSchema, fid: string, o: string) => {
      const f = s.fields.find((x) => x.id === fid);
      if (!f?.tr) return o;
      const pre = f.prefix?.[o];
      return pre ? `${pre} · ${t(`opt.${o}`)}` : t(`opt.${o}`);
    },
  };
}

// ---------------------------------------------------------------- Catalog (/connectors/)

function Catalog({ dto, adm }: { dto: ConnectorsDto; adm: AdminDto }) {
  const { t } = useTranslation("connectors");
  const { tx } = useTx();
  const nav = useNavigate();
  const { sysName } = useNames();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState<AnyClientId | "">("");
  const decisions = (adm.state?.decisions ?? {}) as Record<string, unknown>;
  const list = [...adm.data.connections, ...addedConnections(decisions)];
  const views = connViews(decisions, adm.data.connections);
  const norm = (s: string) => s.toLowerCase();
  const hay = (s: SystemSchema) => norm([sysName(s), s.name ?? "", s.where ?? "", t(`group.${s.group}`), ...s.how.map((h) => t(`how.${h}`))].join(" "));
  const shown = dto.data.SYSTEMS.filter((s) => !q.trim() || hay(s).includes(norm(q.trim())));

  return (
    <>
      <main className="cn">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <p className="guard">{t("simNote")}</p>
        <div className="cn-search">
          <label htmlFor="cn-q">{t("search")}</label>
          <input id="cn-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPh")} data-search />
        </div>
        {shown.length === 0 && <p className="muted" data-none>{t("noMatch", { q })}</p>}
        {GROUPS.map((g) => {
          const items = shown.filter((s) => s.group === g);
          if (!items.length) return null;
          return (
            <section key={g} className="cn-group" data-group={g}>
              <h2>{t(`group.${g}`)}</h2>
              <ul className="cn-cards">
                {items.map((s) => {
                  const users = clientsUsing(s.id, list, schemaOf);
                  return (
                    <li key={s.id} className="cn-card" data-system={s.id}>
                      <div className="cn-card-top">
                        <strong className="cn-sysname">{sysName(s)}</strong>
                        {s.where && <small className="muted" lang="en">{s.where}</small>}
                      </div>
                      <ul className="cn-hows" aria-label={t("howLabel")}>{s.how.map((h) => <li key={h} className="tag">{t(`how.${h}`)}</li>)}</ul>
                      <p className="small muted" data-used={users.length}>{t("usedBy", { count: users.length })}</p>
                      {users.length > 0 && (
                        <ul className="cn-users">
                          {users.map((c) => {
                            const v = views.find((x) => x.client === c && schemaOf(x.system) === s.id);
                            return <li key={c}><Link to={`/connectors/${c}/${s.id}/`}>{tx(clientName(c))}</Link>{v && <> <StatusChip state={v.state} /></>}</li>;
                          })}
                        </ul>
                      )}
                      {open === s.id ? (
                        <div className="cn-connect">
                          <label htmlFor={`cn-pick-${s.id}`}>{t("pickClient")}</label>
                          <select id={`cn-pick-${s.id}`} value={pick} onChange={(e) => setPick(e.target.value as AnyClientId)} data-pick={s.id}>
                            <option value="">{t("pickPh")}</option>
                            {ALL_CLIENTS.map((c) => <option key={c} value={c}>{tx(clientName(c))}{connectionFor(c, s.id, list) ? ` · ${t("already")}` : ""}</option>)}
                          </select>
                          <div className="cn-row">
                            <Button variant="primary" className="cn-btn" disabled={!pick} onClick={() => pick && nav(`/connectors/${pick}/${s.id}/`)} data-go={s.id}>{t("openCfg")}</Button>
                            <Button className="cn-btn" onClick={() => { setOpen(null); setPick(""); }}>{t("cancel")}</Button>
                          </div>
                        </div>
                      ) : (
                        <Button className="cn-btn" onClick={() => { setOpen(s.id); setPick(""); }} data-connect={s.id}>{t("connect")}</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <p className="muted small">{t("catalogNote")}</p>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

// ---------------------------------------------------------------- Configuration (/connectors/<client>/<system>/)

function Config({ dto, adm, client, schema }: { dto: ConnectorsDto; adm: AdminDto; client: AnyClientId; schema: SystemSchema }) {
  const { t } = useTranslation("connectors");
  const { tx, locale } = useTx();
  const { sysName, fieldLabel, optLabel } = useNames();
  const own = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.connectors.save });
  const admin = useDecisionStore<unknown, AdminLogRow>({ saved: adm.state, save: api.admin.save });
  const list = [...adm.data.connections, ...addedConnections(admin.decisions)];
  const conn = connectionFor(client, schema.id, list);
  const view = conn ? connViews(admin.decisions, adm.data.connections).find((v) => v.id === conn.id) : undefined;
  const saved = own.decisions[cfgKey(client, schema.id)] as Cfg | undefined;
  const start = saved ? { values: saved.values, schedule: saved.schedule, from: saved.from } : startCfg(schema, client, conn, view?.every);
  const [values, setValues] = useState<Values>(start.values);
  const [schedule, setSchedule] = useState<Schedule>(start.schedule);
  const [from, setFrom] = useState(start.from);
  const [shown, setShown] = useState<Problem[]>([]);
  const [said, setSaid] = useState<{ text: ReactNode; tone: string } | null>(null);

  const cname = tx(clientName(client));
  const name = sysName(schema);
  const subject = `${clientName(client)} · ${schema.name ?? schema.system.toUpperCase()}`;
  const auth = authOf(schema, values);
  const access = view?.access;
  const tk = tickKey(client, schema.id, auth.method);
  const savedTicks = own.decisions[tk] as Ticks | undefined;
  const ticks = savedTicks?.ticks ?? (access && access.state !== "missing" ? Array.from({ length: auth.steps }, (_, i) => i) : []);
  const current = { values, schedule, from };
  const base = saved ? { values: saved.values, schedule: saved.schedule, from: saved.from } : start;
  const dirty = changedFields(base, current, schema.fields).length > 0;
  // #99: this connection's failed records, kept in the shared store (the admin state) like its status.
  const failedList = conn ? failedFor(conn.id) : [];
  const waiting = failedList.filter((f) => !failStates(admin.decisions)[f.id]?.done).reduce((n, f) => n + f.count, 0);
  const putFail: PutFail = (key, value, entry) =>
    admin.update((s) => ({ ...s, decisions: { ...s.decisions, [key]: value }, log: [{ at: new Date(), by: USER, ...entry }, ...s.log] }));
  useEffect(() => { if (location.hash === "#failed") document.getElementById("failed")?.scrollIntoView(); }, []);
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const stamp = (d: Date | string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));

  // ---- Writing: this screen's log and, for the status, the shared connector store in the admin state ----
  const log = (action: Action, extra: Partial<LogRow> = {}) =>
    own.update((s) => ({ ...s, log: [{ at: new Date(), id: logId(client, schema.id), action, by: USER, client, subject, ...extra }, ...s.log] }));
  /** The connection, created (from the catalog) on the first save, test, import or setup. */
  const ensure = (): { c: Connection; isNew: boolean } => (conn ? { c: conn, isNew: false } : { c: newConnection(schema, client, schedule), isNew: true });
  const putConn = (c: Connection, isNew: boolean, fn: (prev: ConnState) => ConnState) =>
    admin.update((s) => ({ ...s, decisions: { ...s.decisions, ...(isNew ? { [ADD_PREFIX + c.id]: c } : {}), [connKey(c.id)]: fn((s.decisions[connKey(c.id)] ?? {}) as ConnState) } }));

  const save = () => {
    const p = problems(schema, values, from);
    setShown(p);
    if (p.length) { setSaid({ text: t("fixFirst", { count: p.length }), tone: "err" }); return; }
    const { c, isNew } = ensure();
    const before = saved ?? start;
    const changed = saved ? changedFields({ values: before.values, schedule: before.schedule, from: before.from }, current, schema.fields) : ["new"];
    own.update((s) => ({ ...s, decisions: { ...s.decisions, [cfgKey(client, schema.id)]: { values, schedule, from, at: new Date() } } }));
    putConn(c, isNew, (prev) => ({ ...prev, every: SCHEDULES[schedule] }));
    log("saved", { changed });
    setSaid({ text: t(isNew ? "savedNew" : "savedFlash"), tone: "ok" });
  };

  const attempt = (kind: "tested" | "imported") => {
    const { c, isNew } = ensure();
    const a = isNew ? undefined : access;
    let result: Result;
    let run: Run;
    if (isNew || !a || a.state === "missing" || a.state === "expired") {
      result = "noAccess";
      run = { at: new Date().toISOString(), seconds: 2, records: 0, result: "error", retry: true };
    } else {
      const r = retryRun(c, view?.attempts ?? 0);
      result = r.result === "ok" ? "ok" : "error";
      run = { ...r, records: r.result !== "ok" ? 0 : kind === "tested" ? 0 : c.records * 3 };
    }
    putConn(c, isNew, (prev) => ({ ...prev, ...(isNew ? { every: SCHEDULES[schedule] } : {}), runs: [run, ...(prev.runs ?? [])].slice(0, 10) }));
    log(kind, { result, ...(kind === "imported" && result === "ok" ? { detail: String(run.records) } : {}) });
    const text = result === "ok"
      ? (kind === "tested" ? t("res.testOk") : t("res.importOk", { count: run.records, from: day(from) }))
      : result === "noAccess" ? t("res.noAccess") : <Named text={t("res.noRead")} names={[c.system === "bank" || c.system === "sef" ? name : c.system]} />;
    setSaid({ text, tone: result === "ok" ? "ok" : "err" });
  };

  const renew = () => {
    const missing = !access || access.state === "missing";
    if (missing && ticks.length < auth.steps) {
      setSaid({ text: t("needTicks", { done: ticks.length, all: auth.steps }), tone: "err" });
      return;
    }
    const { c, isNew } = ensure();
    const next = renewedAccess();
    putConn(c, isNew, (prev) => ({ ...prev, access: next }));
    log(missing ? "setUp" : "renewed", { detail: next.expires });
    setSaid({ text: t(missing ? "setUpFlash" : "renewFlash", { date: day(next.expires) }), tone: "ok" });
  };

  const tick = (i: number, on: boolean) => {
    const next = on ? [...new Set([...ticks, i])].sort() : ticks.filter((x) => x !== i);
    own.update((s) => ({ ...s, decisions: { ...s.decisions, [tk]: { ticks: next } } }));
    log(on ? "ticked" : "unticked", { detail: String(i + 1) });
  };

  // ---- Rendering ----
  const problemOf = (id: string) => shown.find((p) => p.field === id);
  const problemText = (p: Problem) => {
    if (p.kind === "multi") return t("err.multi", { field: fieldLabel(p.field) });
    if (p.kind === "from") return <Named text={t("err.from", { field: t("from") })} names={[p.seen || t("err.empty"), `${FROM_MIN} – ${FROM_MAX}`]} />;
    return <Named text={t("err.pattern", { field: fieldLabel(p.field) })} names={[p.seen.trim() ? p.seen : t("err.empty"), p.example]} />;
  };
  const errLine = (id: string) => { const p = problemOf(id); return p && <p className="cn-err" id={`cn-e-${id}`} role="alert">{problemText(p)}</p>; };

  const field = (f: SystemSchema["fields"][number]) => {
    const id = `cn-f-${f.id}`;
    const v = values[f.id];
    const bad = !!problemOf(f.id);
    const set = (x: string | string[]) => setValues((o) => ({ ...o, [f.id]: x }));
    if (f.kind === "multi") {
      const sel = Array.isArray(v) ? v : [];
      return (
        <fieldset key={f.id} className="cn-field cn-multi" data-field={f.id} aria-invalid={bad || undefined}>
          <legend>{fieldLabel(f.id)}</legend>
          <div className="cn-checks">
            {f.options!.map((o) => (
              <label key={o} className="cn-check">
                <input type="checkbox" checked={sel.includes(o)} onChange={(e) => set(e.target.checked ? f.options!.filter((x) => x === o || sel.includes(x)) : sel.filter((x) => x !== o))} data-opt={o} />
                <span>{optLabel(schema, f.id, o)}</span>
              </label>
            ))}
          </div>
          {errLine(f.id)}
        </fieldset>
      );
    }
    return (
      <div key={f.id} className="cn-field" data-field={f.id}>
        <label htmlFor={id}>{fieldLabel(f.id)}</label>
        {f.kind === "select" ? (
          <select id={id} value={String(v)} onChange={(e) => set(e.target.value)}>
            {f.options!.map((o) => <option key={o} value={o}>{optLabel(schema, f.id, o)}</option>)}
          </select>
        ) : (
          <input id={id} type="text" value={String(v ?? "")} onChange={(e) => set(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? `cn-e-${f.id}` : undefined} autoComplete="off" spellCheck={false} />
        )}
        {f.example && <small className="muted">{t("example")}: <span lang="en">{f.example}</span></small>}
        {errLine(f.id)}
      </div>
    );
  };

  const accessTag = () => {
    if (!access) return <span className="tag" data-access="none">{t("acc.notYet")}</span>;
    if (!auth.token) return <span className={`tag ${access.state === "missing" ? "rejected" : "approved"}`} data-access={access.state === "missing" ? "missing" : "valid"}>{t(access.state === "missing" ? "acc.missing" : "acc.folder")}</span>;
    const tone = access.state === "valid" ? "approved" : access.state === "soon" ? "warn" : "rejected";
    const text = access.state === "valid" ? t("acc.valid", { date: day(access.expires!) }) : access.state === "soon" ? t("acc.soon", { count: access.days ?? 0, date: day(access.expires!) })
      : access.state === "expired" ? t("acc.expired", { date: day(access.expires!) }) : t("acc.missing");
    return <span className={`tag ${tone}`} data-access={access.state}>{text}</span>;
  };
  const vaultSet = !!access && access.state !== "missing";
  const consent = auth.method === "bcOnline" ? ticks.includes(2) : null;

  const myLog = own.log.filter((e) => e.id === logId(client, schema.id));
  const rows: AuditRow[] = myLog.map((e, i) => ({
    key: String(i), time: stamp(e.at), action: e.action, actionLabel: t(`act.${e.action}`), by: tx(e.by),
    tone: e.result === "ok" || e.action === "renewed" || e.action === "setUp" ? "approved" : e.result ? "rejected" : "",
    title: e.action === "saved" ? (e.changed ?? []).map((c) => (c === "new" ? t("newConn") : c === "schedule" ? t("schedule") : c === "from" ? t("from") : fieldLabel(c))).join(", ") : undefined,
    change: e.result ? (e.result === "ok" ? (e.action === "imported" ? t("res.records", { count: Number(e.detail ?? 0) }) : t("res.okShort")) : t(`res.${e.result}Short`))
      : e.action === "renewed" || e.action === "setUp" ? t("acc.until", { date: day(e.detail ?? "") }) : e.action === "ticked" || e.action === "unticked" ? t("stepN", { n: e.detail }) : undefined,
  }));

  return (
    <>
      <main className="cn cn-cfg" data-client={client} data-system={schema.id}>
        <p className="cn-back"><Link to="/connectors/">{t("back")}</Link></p>
        <h1><span className="cn-name">{name}</span> · {cname}</h1>
        <div className="cn-statusbar">
          {view ? <StatusChip state={view.state} /> : <span className="tag" data-status="new">{t("notConnected")}</span>}
          <span className="small muted">{t("vault")}: <b data-vault={vaultSet ? "set" : "missing"}>{t(vaultSet ? "vaultSet" : "vaultMissing")}</b></span>
          {view && <span className="small muted">{t("next")}: {view.next ? stamp(view.next) : t("noNext")}</span>}
          {waiting > 0 && <a className="small cn-waiting" href="#failed" data-waiting={waiting}>{t("fail.waiting", { count: waiting })}</a>}
        </div>
        <p className="lead">{t("cfgLead")}</p>

        <section className="card" aria-labelledby="cn-h-conn">
          <h2 id="cn-h-conn">{t("secConn")}</h2>
          <div className="cn-form">{schema.fields.map(field)}</div>
        </section>

        <section className="card" aria-labelledby="cn-h-sched">
          <h2 id="cn-h-sched">{t("secSched")}</h2>
          <div className="cn-form">
            <div className="cn-field" data-field="schedule">
              <label htmlFor="cn-sched">{t("schedule")}</label>
              <select id="cn-sched" value={schedule} onChange={(e) => setSchedule(e.target.value as Schedule)}>
                {(Object.keys(SCHEDULES) as Schedule[]).map((s) => <option key={s} value={s}>{t(`sched.${s}`)}</option>)}
              </select>
            </div>
            <div className="cn-field" data-field="from">
              <label htmlFor="cn-from">{t("from")}</label>
              <input id="cn-from" type="date" min={FROM_MIN} max={FROM_MAX} value={from} onChange={(e) => setFrom(e.target.value)} aria-invalid={!!problemOf("from") || undefined} />
              {errLine("from")}
            </div>
          </div>
        </section>

        <section className="card cn-auth" aria-labelledby="cn-h-auth" data-method={auth.method}>
          <h2 id="cn-h-auth">{t("secAuth")}</h2>
          <h3 className="cn-method"><Named text={t(`auth.${auth.method}.title`)} names={auth.names} /></h3>
          <p><Named text={t(`auth.${auth.method}.how`)} names={auth.names} /></p>
          <dl className="cn-dl">
            {auth.values.map(([k, v]) => <div key={k}><dt>{t(`authV.${k}`)}</dt><dd className="cn-id" lang="en">{v}</dd></div>)}
            {consent !== null && <div><dt>{t("authV.consent")}</dt><dd><span className={`tag ${consent ? "approved" : "warn"}`} data-consent={consent ? "granted" : "missing"}>{t(consent ? "consentYes" : "consentNo")}</span></dd></div>}
            <div><dt>{t("vault")}</dt><dd>{t(vaultSet ? "vaultSet" : "vaultMissing")}</dd></div>
            <div><dt>{t("accessLabel")}</dt><dd>{accessTag()}</dd></div>
          </dl>
          <p className="small muted"><Named text={t(`auth.${auth.method}.note`)} names={auth.names} /></p>
          <h3>{t("checklist")}</h3>
          <ul className="cn-steps">
            {(t(`auth.${auth.method}.steps`, { returnObjects: true }) as string[]).slice(0, auth.steps).map((s, i) => (
              <li key={i}>
                <label className="cn-check">
                  <input type="checkbox" checked={ticks.includes(i)} onChange={(e) => tick(i, e.target.checked)} data-tick={i} />
                  <span><Named text={s} names={auth.names} /></span>
                </label>
              </li>
            ))}
          </ul>
          <p className="small muted">{t("ticksSim")}</p>
          {(auth.token || !access || access.state === "missing") && (
            <div className="cn-row">
              <Button className="cn-btn" onClick={renew} data-renew>{t(!access || access.state === "missing" ? "setUp" : "renew")}</Button>
              <small className="muted">{t("renewSim")}</small>
            </div>
          )}
          <p className="small cn-novault">{t("noSecrets")}</p>
        </section>

        <section className="card" aria-labelledby="cn-h-map">
          <h2 id="cn-h-map">{t("secMap")}</h2>
          <p className="muted small">{t("mapLead")}</p>
          <StackTable
            className="cn-map"
            columns={[{ label: t("cols.theirs"), role: "party" }, { label: t("cols.ours"), role: "status" }, { label: t("cols.sample"), role: "amount" }]}
            rows={schema.mapping.map((m) => ({ key: m.theirs, cells: [<code className="cn-id" lang="en">{m.theirs}</code>, t(`std.${m.ours}`), <span className="cn-id" lang="en">{m.sample}</span>] }))}
          />
        </section>

        {/* #109: the code mapping of this client and system, filtered from the one hub. */}
        <MappingSlice entity={client} targets={[schema.id]} />

        <section className="card" aria-labelledby="cn-h-run">
          <h2 id="cn-h-run">{t("secRun")}</h2>
          <div className="cn-row">
            <Button className="cn-btn" onClick={() => attempt("tested")} data-test-conn>{t("test")}</Button>
            <Button className="cn-btn" onClick={() => attempt("imported")} data-import>{t("firstImport")}</Button>
          </div>
          <p className="small muted">{t("runSim")}</p>
          {view && view.runs[0] && <p className="small">{t("lastRun")}: {stamp(view.runs[0].at)} · {t(`runRes.${view.runs[0].result}`)}</p>}
        </section>

        <section className="card" id="failed" aria-labelledby="cn-h-failed" data-failed-section>
          <h2 id="cn-h-failed">{t("fail.secTitle")}</h2>
          <p className="muted small">{t("fail.secLead")}</p>
          <p className="small" data-waiting-line>{waiting > 0 ? t("fail.waiting", { count: waiting }) : t("fail.allClear")}</p>
          <FailedRecords records={failedList} decisions={admin.decisions} list={list} put={putFail} sysName={(s) => (s === "bank" || s === "sef" ? t(`sys.${s}`) : s)} />
          <p className="small"><Link to="/admin/#step-9">{t("fail.adminLink")}</Link></p>
        </section>

        <div className="cn-save" data-save>
          <span className="small muted">{dirty ? t("unsaved") : saved ? t("savedAt", { at: stamp(saved.at) }) : ""}</span>
          <Button variant="primary" className="cn-btn" onClick={save} data-save-btn>{t("save")}</Button>
        </div>
        <p className={`cn-flash ${said?.tone ?? ""}`} role="status" aria-live="polite" data-flash={said?.tone ?? ""}>{said?.text}</p>
        {shown.length > 0 && <p className="small muted">{t("fixFirst", { count: shown.length })}</p>}

        <AuditLog rows={rows} title={t("logTitle")} lead={t("logLead")} empty={t("logEmpty")} />
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

function ConfigRoute() {
  const { t } = useTranslation("connectors");
  const { client, system } = useParams();
  const load = () => Promise.all([api.connectors.get(), api.admin.get()]);
  return (
    <ApiScreen load={load}>
      {([dto, adm]: Both) => {
        const schema = dto.data.SYSTEMS.find((s) => s.id === system);
        if (!isAnyClient(client) || !schema) {
          return <main className="cn"><h1>{t("notFound")}</h1><p className="lead"><Named text={t("notFoundLead")} names={[`/connectors/${client ?? ""}/${system ?? ""}/`]} /></p><p><Link to="/connectors/">{t("back")}</Link></p></main>;
        }
        return <Config key={`${client}/${system}`} dto={dto} adm={adm} client={client} schema={schema} />;
      }}
    </ApiScreen>
  );
}

export default function Connectors() {
  const load = () => Promise.all([api.connectors.get(), api.admin.get()]);
  return moduleRoutes(
    "connectors",
    <ApiScreen load={load}>{([dto, adm]: Both) => <Catalog dto={dto} adm={adm} />}</ApiScreen>,
    { ":client/:system": <ConfigRoute /> },
  );
}
