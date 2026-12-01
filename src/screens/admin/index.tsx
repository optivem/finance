import { useState } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { api } from "@/lib/api";
import type { AdminDto, AdminLogRow } from "@/lib/contracts";
import { CLIENTS, NEW_CLIENTS, clientName, isAnyClient, type AnyClientId } from "@/lib/clients";
import { configPath, connKey, connViews, failedLast24h, failStates, FAILED, OUTAGE_KEY, retryRun, sefOutageOn, TRANSLATED_SYSTEMS, type ConnState, type ConnStatus, type ConnView } from "@/lib/connectors";
import { ADMIN_PERSON, landingOf, startViewAs, useSession } from "@/lib/session";
import { usersNow, userKey, whoOf, type User, type UserChange } from "@/lib/users";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { SimulatedNote } from "@/module-template/SimulatedNote";
import { RecordHistory } from "@/module-template/RecordHistory";
import type { AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModuleLink } from "@/shell/ModuleLink";
import { UsersPanel, type UserEdit } from "./Users";
import { systemLog, type SysRow } from "./logic";
import { matrixNow, type PermRole } from "@/lib/permissions";
import { FailedRecords } from "@/screens/connectors/FailedRecords";
import { OrganisationTab } from "./Organisation";
import { PermissionsTab } from "./Permissions";
import { PackagesTab } from "./Packages";
import { BrandingTab } from "./Branding";
import { peopleNow, type Person } from "./org";
import { roleText } from "./words";
import "./style.css";

const TONE: Record<ConnStatus, string> = { ok: "approved", warning: "warn", error: "rejected", paused: "" };
const GLYPH: Record<ConnStatus, string> = { ok: "✓", warning: "◆", error: "✕", paused: "❚❚" };

function Admin({ dto, logs }: { dto: AdminDto; logs: SysRow[] }) {
  const { t } = useTranslation("admin");
  const common = useTranslation().t;
  const ti = useTranslation("integrations").t;
  const { tx, locale } = useTx();
  const nav = useNavigate();
  const session = useSession();
  const me = session?.who.side === "admin" ? session.who.name : ADMIN_PERSON;
  const { state, decisions, log, update } = useDecisionStore<unknown, AdminLogRow>({ saved: dto.state, save: api.admin.save });
  const users = usersNow(decisions, dto.data.users);
  const views = connViews(decisions, dto.data.connections);
  const [said, setSaid] = useState("");

  const stamp = (d: Date | string) => formatDate(d, locale, { time: true });
  const sysName = (s: string) => ((TRANSLATED_SYSTEMS as readonly string[]).includes(s) ? t(`conn.sys.${s}`) : s);
  const cname = (c: string) => (isAnyClient(c) ? tx(clientName(c)) : c);

  /** Stores one change and its log line; a null key logs only (a refused change). */
  const put = (key: string | null, value: unknown, entry: Omit<AdminLogRow, "at" | "by">) =>
    update((s) => ({ ...s, decisions: key === null ? s.decisions : { ...s.decisions, [key]: value }, log: [{ at: new Date(), by: me, ...entry }, ...s.log] }));

  // ---- Organisation, permissions and packages (#115, #112) ----
  const matrix = matrixNow(decisions);
  const people = peopleNow(users, decisions);
  const words = { t, money: (n: number) => formatMoney(n, locale, "RSD", { whole: true }) };
  const day = (iso: string) => formatDate(iso, locale);
  const viewPerson = (p: Person) => { if (p.user) viewAs(p.user); };
  const orgTab = () => <OrganisationTab people={people} decisions={decisions} matrix={matrix} put={put} words={words} />;
  const permTab = () => <PermissionsTab matrix={matrix} people={people} put={put} onViewAs={viewPerson} words={words} />;
  const pkgTab = () => <PackagesTab decisions={decisions} put={put} who={session?.who ?? null} money={words.money} day={day} />;
  const brandTab = () => <BrandingTab decisions={decisions} put={put} who={session?.who ?? null} />; // White label (#113)

  // ---- Users ----
  const onEdit = (e: UserEdit) => {
    const prev = (state.decisions[userKey(e.id)] ?? {}) as UserChange;
    put(userKey(e.id), { ...prev, ...e.change }, { id: e.id, action: e.action, subject: e.user.name, client: e.user.company, ...(e.before ? { detail: `${e.before}>${e.user.role}` } : { detail: e.user.role }) });
    setSaid(t(`said.${e.action}`, { name: tx(e.user.name) }));
  };
  const viewAs = (u: User) => { const w = whoOf(u); startViewAs(w); nav(landingOf(w)); };

  // ---- Connectors ----
  const connAct = (v: ConnView, action: "retried" | "paused" | "resumed") => {
    const prev = (state.decisions[connKey(v.id)] ?? {}) as ConnState;
    let next: ConnState = prev, detail = "";
    if (action === "retried") { const run = retryRun(v, v.attempts); next = { ...prev, runs: [run, ...(prev.runs ?? [])].slice(0, 10) }; detail = run.result; }
    else next = { ...prev, paused: action === "paused" };
    put(connKey(v.id), next, { id: v.id, action, subject: `${v.client}|${v.system}`, client: v.client, detail });
    setSaid(t(`said.${action}${action === "retried" ? `.${detail}` : ""}`, { system: sysName(v.system), client: cname(v.client) }));
  };

  const flash = <p className="ad-flash" role="status" aria-live="polite">{said}</p>;
  const notAdmin = session?.who.side !== "admin" && <p className="ad-note" data-not-admin>{t("notAdmin")}</p>;

  // ---- Tab 1: users ----
  const usersTab = () => (
    <>
      <StepHeading title={t("users.title")} lead={t("users.lead")} />
      {notAdmin}
      {flash}
      <KpiTiles items={[
        { label: t("users.kFirm"), value: users.filter((u) => u.side !== "client").length },
        { label: t("users.kClient"), value: users.filter((u) => u.side === "client").length, tone: "ai" },
        { label: t("users.kOff"), value: users.filter((u) => !u.active).length, tone: "warn" },
      ]} />
      <UsersPanel users={users} scope={null} canManage onEdit={onEdit} onViewAs={viewAs} meName={me} />
      <p className="muted small">{t("users.viewAsNote")}</p>
      <StepActions />
    </>
  );

  // ---- Tab 2: clients ----
  const clientsTab = () => (
    <>
      <StepHeading title={t("clients.title")} lead={t("clients.lead")} />
      {flash}
      <ul className="ad-cards" data-clients>
        {[...CLIENTS.map((c) => c.id), ...NEW_CLIENTS.map((c) => c.id)].map((id) => {
          const st = dto.data.statuses[id as AnyClientId];
          const cs = views.filter((v) => v.client === id);
          const bad = cs.filter((v) => v.state === "error" || v.state === "warning").length;
          return (
            <li key={id} className="ad-card" data-client={id}>
              <div className="ad-card-top"><strong>{cname(id)}</strong><span className={`tag ${st === "active" ? "approved" : st === "paused" ? "warn" : ""}`}>{t(`clients.st.${st}`)}</span></div>
              <p className="small muted">{t("clients.line", { users: users.filter((u) => u.clients.includes(id as AnyClientId) && u.side === "client").length, conns: cs.length })}{bad > 0 && <> · <span className="tag rejected">{t("clients.attention", { count: bad })}</span></>}</p>
              <p className="ad-links small">
                <ModuleLink slug={`client-setup`} hash={`?client=${id}`}>{common("modules.client-setup")}</ModuleLink>
                {st === "onboarding" && <ModuleLink slug="client-onboarding">{common("modules.client-onboarding")}</ModuleLink>}
              </p>
            </li>
          );
        })}
      </ul>
      <StepActions />
    </>
  );

  // ---- #100: the SEF outage switch (a presenter turns it on to show the queue; the SEF screen reads it) ----
  const outage = sefOutageOn(decisions);
  const toggleOutage = () => {
    put(OUTAGE_KEY, { on: !outage, at: new Date().toISOString() }, { id: "sef", action: outage ? "outageOff" : "outageOn", subject: "sef" });
    setSaid(t(outage ? "outage.saidOff" : "outage.saidOn"));
  };
  const outageCard = (
    <div className={`card ad-outage ${outage ? "on" : ""}`} data-outage-card data-tour="sef-outage">
      <h3>{t("outage.title")}</h3>
      <p className="small">{t("outage.lead")}</p>
      <div className="ad-ctl">
        <Button className="ad-mini" variant={outage ? "no" : "default"} aria-pressed={outage} onClick={toggleOutage} data-outage-toggle>{outage ? t("outage.turnOff") : t("outage.turnOn")}</Button>
        <span className={`tag ${outage ? "rejected" : "approved"}`} data-outage-state={outage ? "on" : "off"}>{outage ? t("outage.on") : t("outage.off")}</span>
        <small className="muted">{t("outage.sim")}</small>
      </div>
    </div>
  );

  // ---- Tab 9: failed records (#99), the shared store of the connectors ----
  const [ffc, setFfc] = useState(""), [ffs, setFfs] = useState("");
  const failedTab = () => {
    const st = failStates(decisions);
    const list = views;
    const recs = FAILED.filter((f) => { const c = list.find((x) => x.id === f.conn); return c && (!ffc || c.client === ffc) && (!ffs || (ffs === "done") === !!st[f.id]?.done); });
    const waiting = FAILED.filter((f) => !st[f.id]?.done);
    return (
      <>
        <StepHeading title={t("failed.title")} lead={t("failed.lead")} />
        <KpiTiles items={[
          { label: t("failed.kWaiting"), value: <span data-kpi="failed-waiting">{waiting.reduce((n, f) => n + f.count, 0)}</span>, tone: "warn" },
          { label: t("failed.kReasons"), value: <span data-kpi="failed-reasons">{waiting.length}</span> },
          { label: t("failed.kReplayed"), value: <span data-kpi="failed-replayed">{FAILED.length - waiting.length}</span>, tone: "good" },
        ]} />
        <div className="ad-fields ad-filters">
          <div className="ad-field">
            <label htmlFor="ff-client">{t("conn.fClient")}</label>
            <select id="ff-client" value={ffc} onChange={(e) => setFfc(e.target.value)} data-filter="ff-client">
              <option value="">{t("conn.all")}</option>
              {[...new Set(FAILED.map((f) => list.find((c) => c.id === f.conn)?.client).filter(Boolean) as string[])].map((c) => <option key={c} value={c}>{cname(c)}</option>)}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ff-state">{t("conn.fStatus")}</label>
            <select id="ff-state" value={ffs} onChange={(e) => setFfs(e.target.value)} data-filter="ff-state">
              <option value="">{t("conn.all")}</option>
              <option value="open">{t("failed.stWaiting")}</option>
              <option value="done">{t("failed.stReplayed")}</option>
            </select>
          </div>
        </div>
        {flash}
        <FailedRecords records={recs} decisions={decisions} log={log} list={list} showWho sysName={sysName} put={(key, value, entry) => put(key, value, entry)} />
        <StepActions />
      </>
    );
  };

  // ---- Tab 3: connectors ----
  const [fc, setFc] = useState(""), [fs, setFs] = useState(""), [fst, setFst] = useState("");
  const connTab = ({ go }: StepNav) => {
    // #143: each connection's own retry / pause / resume entries, for its History disclosure.
    const connHist = log.filter((e) => ["retried", "paused", "resumed"].includes(e.action)).map((e, i): AuditRow => ({
      key: String(i), recordId: e.id, time: stamp(e.at), action: e.action, actionLabel: actLabel(e.action), by: tx(e.by), tone: e.action === "paused" ? "warn" : "",
    }));
    const shown = views.filter((v) => (!fc || v.client === fc) && (!fs || v.system === fs) && (!fst || v.state === fst));
    const n = (s: ConnStatus) => views.filter((v) => v.state === s).length;
    const systems = [...new Set(views.map((v) => v.system))];
    const waitingRecords = views.reduce((n, v) => n + v.failed, 0);
    const sel = (id: string, label: string, value: string, set: (v: string) => void, opts: [string, string][]) => (
      <div className="ad-field">
        <label htmlFor={id}>{label}</label>
        <select id={id} value={value} onChange={(e) => set(e.target.value)} data-filter={id}>
          <option value="">{t("conn.all")}</option>
          {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
    );
    return (
      <>
        <StepHeading title={t("conn.title")} lead={t("conn.lead")} />
        <KpiTiles items={[
          { label: t("conn.kOk"), value: n("ok"), tone: "good" }, { label: t("conn.kWarn"), value: n("warning"), tone: "warn" },
          { label: t("conn.kErr"), value: n("error"), tone: "warn" }, { label: t("conn.kFailed"), value: failedLast24h(views), tone: "ai" },
          { label: t("conn.kWaiting"), value: <span data-kpi="waiting">{waitingRecords}</span>, tone: "warn" },
        ]} />
        <p className="muted small">{t("conn.paused", { count: n("paused") })} {t("conn.simulated")}</p>
        {outageCard}
        <div className="ad-fields ad-filters">
          {sel("f-client", t("conn.fClient"), fc, setFc, [...new Set(views.map((v) => v.client))].map((c) => [c, cname(c)]))}
          {sel("f-system", t("conn.fSystem"), fs, setFs, systems.map((s) => [s, sysName(s)]))}
          {sel("f-status", t("conn.fStatus"), fst, setFst, (["ok", "warning", "error", "paused"] as ConnStatus[]).map((s) => [s, t(`conn.st.${s}`)]))}
        </div>
        {flash}
        {shown.length === 0 && <p className="muted">{t("conn.none")}</p>}
        <ul className="ad-conns" data-conns>
          {shown.map((v) => (
            <li key={v.id} className={`ad-conn st-${v.state}`} data-conn={v.id} data-state={v.state}>
              <details>
                <summary>
                  <span className="ad-conn-name"><strong>{cname(v.client)}</strong> · {sysName(v.system)} · {t(`conn.how.${v.method}`)}</span>
                  <span className={`tag ${TONE[v.state]}`} data-status><i aria-hidden="true">{GLYPH[v.state]}</i> {t(`conn.st.${v.state}`)}</span>
                  <span className="ad-conn-meta small muted">
                    {t("conn.lastOk")}: {v.lastOk ? stamp(v.lastOk) : "—"} · {t("conn.next")}: {v.next ? stamp(v.next) : t("conn.noNext")} · {t("conn.records", { count: v.lastRecords })}
                  </span>
                </summary>
                <div className="ad-conn-body">
                  {(v.state === "error" || v.state === "warning" || (v.state === "paused" && v.code)) && v.code && (
                    <div className={`ad-msg ${v.state}`}>
                      <p><b>{t("conn.what")}:</b> {t(`conn.msg.${v.code}`, { system: sysName(v.system) })}</p>
                      <p><b>{t("conn.fix")}:</b> {t(`conn.fixes.${v.code}`, { system: sysName(v.system) })}</p>
                    </div>
                  )}
                  {v.failed > 0 && <p className="small" data-failed-line={v.id}>{t("failed.waitingLine", { count: v.failed })} <Button variant="link" className="ad-mini" onClick={() => go(8)} data-open-failed={v.id}>{t("conn.failedGo")}</Button></p>}
                  <div className="ad-ctl">
                    <Button className="ad-mini" disabled={v.state === "paused"} onClick={() => connAct(v, "retried")} data-retry={v.id}>{t("conn.retry")}</Button>
                    {v.state === "paused"
                      ? <Button className="ad-mini" onClick={() => connAct(v, "resumed")} data-resume={v.id}>{t("conn.resume")}</Button>
                      : <Button className="ad-mini" onClick={() => connAct(v, "paused")} data-pause={v.id}>{t("conn.pause")}</Button>}
                    <SimulatedNote />
                    <span className="ad-links"><Link to={configPath(v.client, v.system)} data-config={v.id}>{common("modules.connectors")} →</Link></span>
                  </div>
                  <h4 className="ad-h4">{t("conn.runs")}</h4>
                  <div className="table-scroll" data-scroll>
                    <table className="ad-runs">
                      <thead><tr><th>{t("conn.rTime")}</th><th className="num">{t("conn.rDur")}</th><th className="num">{t("conn.rRec")}</th><th>{t("conn.rRes")}</th></tr></thead>
                      <tbody>
                        {v.runs.map((r, i) => (
                          <tr key={i}>
                            <td>{stamp(r.at)}{r.retry && <> <small className="muted">{t("conn.byHand")}</small></>}</td>
                            <td className="num">{t("conn.secs", { count: r.seconds })}</td>
                            <td className="num">{r.records}</td>
                            <td><span className={`tag ${r.result === "ok" ? "approved" : r.result === "error" ? "rejected" : "warn"}`}>{t(`conn.res.${r.result}`)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <RecordHistory rows={connHist} id={v.id} />
                </div>
              </details>
            </li>
          ))}
        </ul>
        <StepActions />
      </>
    );
  };

  // ---- Tab 4: system audit log, every screen's log merged with this page's (read-only) ----
  const [fu, setFu] = useState(""), [fcl, setFcl] = useState("");
  const logTab = () => {
    const own: SysRow[] = log.map((e) => ({ at: new Date(e.at), screen: "admin", action: e.action, subject: adminSubject(e), by: e.by || undefined, client: e.client }));
    const all = [...own, ...logs].sort((a, b) => +b.at - +a.at);
    const people = [...new Set(all.map((r) => r.by).filter(Boolean) as string[])].sort();
    const rows = all.filter((r) => (!fu || r.by === fu) && (!fcl || r.client === fcl));
    return (
      <>
        <StepHeading title={t("log.title")} lead={t("log.lead")} />
        <div className="ad-fields ad-filters">
          <div className="ad-field">
            <label htmlFor="f-user">{t("log.fUser")}</label>
            <select id="f-user" value={fu} onChange={(e) => setFu(e.target.value)} data-filter="user">
              <option value="">{t("log.everyone")}</option>
              {people.map((p) => <option key={p} value={p}>{tx(p)}</option>)}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="f-cl">{t("log.fClient")}</label>
            <select id="f-cl" value={fcl} onChange={(e) => setFcl(e.target.value)} data-filter="client">
              <option value="">{t("conn.all")}</option>
              {[...CLIENTS.map((c) => c.id), ...NEW_CLIENTS.map((c) => c.id)].map((c) => <option key={c} value={c}>{cname(c)}</option>)}
            </select>
          </div>
        </div>
        <div className="card">
          <p className="muted small">{t("log.count", { count: rows.length })}</p>
          <ul className="audit" data-syslog>
            {rows.length === 0 && <li className="muted">{t("log.empty")}</li>}
            {rows.map((r, i) => (
              <li key={i} data-screen={r.screen} data-action={r.action}>
                <span className="mono">{stamp(r.at)}</span>{" "}
                <span className="tag">{actLabel(r.action)}</span>{" "}
                <strong>{r.screen === "admin" ? t("log.access") : common(`modules.${r.screen}`)}</strong>
                {r.subject && <> · {r.subject}</>}
                {r.client && <> · {cname(r.client)}</>}
                {r.by && <> <small className="muted">{tx(r.by)}</small></>}
              </li>
            ))}
          </ul>
        </div>
        <StepActions />
      </>
    );
  };
  const actLabel = (a: string) => (t(`act.${a}`, { defaultValue: "" }) || t("act.other"));
  const whoWords = (s: string) => {
    const [side, a, b] = s.split(":");
    if (side === "admin") return common("access.admin");
    if (side === "firm") return common(`access.firmRole.${a}`);
    if (side === "client") return `${common(`access.clientRole.${b}`)} · ${cname(a)}`;
    return s;
  };
  function adminSubject(e: AdminLogRow): string {
    if (e.action === "signedIn") return `${tx(e.by)} · ${whoWords(e.subject)}`;
    if (e.action === "switchedCompany") return cname(e.subject.includes(":") ? e.subject.split(":")[1] : e.subject);
    if (e.action === "viewAs" || e.action === "viewAsEnd") { const [n, w] = e.subject.split("|"); return `${tx(n)} · ${whoWords(w ?? "")}`; }
    if (e.action === "roleChanged" && e.detail) { const [a, b] = e.detail.split(">"); return `${tx(e.subject)}: ${t(`role.${a}`)} → ${t(`role.${b}`)}`; }
    if ((e.action === "permChanged" || e.action === "permRefused") && e.detail) {
      const [r, m] = e.subject.split("|");
      const lv = (x: string) => { const [l, n] = x.split("@"); return `${t(`perm.level.${l}`)}${n ? ` ${t("perm.upTo", { limit: words.money(+n) })}` : ""}`; };
      const [a, b] = e.detail.split(">");
      return `${roleText(t, r as PermRole)} · ${t(`perm.mod.${m}`)}: ${lv(a)} → ${lv(b ?? "")}`;
    }
    if (e.action === "teamChanged" && e.detail) {
      const [a, b] = e.detail.split(">");
      const tm = (x: string) => (x ? t(`org.teams.${x}`) : t("org.noTeam"));
      return `${tx(e.subject)}: ${tm(a)} → ${tm(b ?? "")}`;
    }
    if (e.action === "packageChanged" && e.detail) {
      const [ab, from] = e.detail.split("@");
      const [a, b] = ab.split(">");
      const names = (x: string) => (x ?? "").split("+").filter(Boolean).map((id) => t(`pkg.name.${id}`)).join(" + ");
      return `${cname(e.subject)}: ${names(a)} → ${names(b)} · ${t("pkg.fromShort", { date: from ? day(from) : "" })}`;
    }
    if (e.action === "invited") return `${tx(e.subject)} · ${t(`role.${e.detail}`)}`;
    if (e.action === "retried" || e.action === "paused" || e.action === "resumed") {
      const [c, sys] = e.subject.split("|");
      return `${cname(c)} · ${sysName(sys ?? "")}${e.action === "retried" && e.detail ? ` · ${t(`conn.res.${e.detail}`)}` : ""}`;
    }
    // #99: a failed record fixed or replayed (subject: client|system, detail: records or the kind of fix)
    if (e.action === "replayed" || e.action === "replayFailed" || e.action === "fixApplied") {
      const [c, sys] = e.subject.split("|");
      return `${cname(c)} · ${sysName(sys ?? "")} · ${t(`failed.line.${e.action}`, { count: Number(e.detail) || 0 })}`;
    }
    // #100: the SEF outage switch and the fallbacks (queued invoice, queue sent in batches, a simulated fallback of the Integrations page)
    if (e.action === "outageOn" || e.action === "outageOff") return t("outage.title");
    if (e.action === "fbQueued") return `${e.subject} · ${t("outage.queuedLine")}`;
    if (e.action === "fbSent") { const [n, b] = e.subject.split("|"); return t("outage.sentLine", { count: Number(n), batches: Number(b) }); }
    if (e.action === "fallback") return ti(`lim.log.${e.subject}`);
    return tx(e.subject);
  }

  const labels = t("tabs", { returnObjects: true }) as string[];
  const steps = [usersTab, clientsTab, connTab, logTab, orgTab, permTab, pkgTab, brandTab, failedTab].map((render, i) => ({ label: labels[i], render }));
  return <ModulePage title={t("title")} steps={steps} />;
}

export default function AdminScreen() {
  const load = () => Promise.all([api.admin.get(), systemLog()]);
  return moduleRoutes("admin", <ApiScreen load={load}>{([dto, logs]) => <Admin dto={dto} logs={logs} />}</ApiScreen>);
}
