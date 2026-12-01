import { useRef, useState } from "react";
import { formatDate, formatInt, formatMoney } from "@/lib/format";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { NEW_CLIENTS, clientById, clientName, isNewClient, type NewClientId } from "@/lib/clients";
import { CLIENT_PEOPLE, actingWho, isCompany, logCompanySwitch, useSession, type ClientRole, type CompanyId } from "@/lib/session";
import { MyCompany } from "./MyCompany";
import { api } from "@/lib/api";
import type { AdminDto, ClientViewDto, OnbDto, ReminderDto } from "@/lib/contracts";
import { matrixNow, may, type ModuleId, type PermRole } from "@/lib/permissions";
import { includes, packageOf, packageWith } from "@/lib/packages";
import { brandOf, brandStyle as styleOf } from "@/lib/brand";
import { clientRequests, inOnboarding } from "@/screens/client-onboarding/logic";
import { filingDeadline, rulesFor } from "@/lib/country-rules";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { useDecisionStore } from "@/module-template/useDecisions";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModuleLink } from "@/shell/ModuleLink";
import type { Row as ReminderRow } from "@/screens/payment-reminders/logic";
import {
  billKey, bindData, clientReminders, CO, D, V, doneKey, inbox, lateRows, newKey, owed, remKey, remStatus, sizeText, threads, todo,
  type Dec, type Decs, type Extra, type LogAction, type LogRow, type Side, type Thread,
} from "./logic";
import "./style.css";

/** The modules a client sees in the client view, in the order of its "Your package" card. */
const CLIENT_MODULES: ModuleId[] = ["documents", "reports", "supplierInvoices", "payments", "reminders", "portal", "payroll", "group"];
const REM_TONE: Record<string, string> = { wait: "warn", ok: "approved", sent: "approved", held: "", plan: "", dispute: "rejected", grace: "" };

function ClientView({ dto, rem, onb, adm }: { dto: ClientViewDto; rem: ReminderDto; onb: OnbDto; adm: AdminDto }) {
  const { t } = useTranslation("client-view");
  // Who is looking (#88): a client sees only their own company and only what their role allows; the firm and a visitor
  // who has not signed in can switch the company and see both sides.
  const who = actingWho(useSession());
  const signedClient = who?.side === "client" ? who : null;
  const role: ClientRole = signedClient?.role ?? "admin";
  const { locale, tx } = useTx();
  const store = useDecisionStore<Dec, LogRow, Extra>({ saved: dto.state, save: api.clientView.save });
  const { decisions: decs, log, update } = store;
  const [side, setSide] = useState<Side>("client");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [draftErr, setDraftErr] = useState<string | null>(null);
  const [flash, setFlash] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);
  // Whose view: the regular client, or a new client in onboarding (#86) who sees only the documents still requested.
  const newIds = inOnboarding(onb);
  const [params, setParams] = useSearchParams();
  const asked = params.get("client");
  const [picked, setPicked] = useState<string>(asked && ((isNewClient(asked) && newIds.includes(asked)) || isCompany(asked)) ? asked : dto.data.CLIENT);
  const viewOf = signedClient ? signedClient.company : picked;
  const company: CompanyId = isCompany(viewOf) ? viewOf : "c1";
  bindData(dto.data, company);
  const [req, setReq] = useState<string>(V.requests[0].id);
  const reqOk = req === "other" || V.requests.some((r) => r.id === req) ? req : V.requests[0].id;
  const contact = signedClient?.name ?? CLIENT_PEOPLE[company].admin;
  // What the client sees follows the role's rights in the shared matrix (#115, with the super administrator's changes)
  // and the modules of the company's package (#112). Without a sign-in the view shows the client admin's view.
  const admDecs = adm.state?.decisions as Record<string, unknown> | undefined;
  // The firm's own brand (#113), set on the admin page's Branding tab: name, monogram and accent of the client side.
  const brand = brandOf(admDecs);
  const matrix = matrixNow(admDecs);
  const permRole: PermRole = `client-${role}`;
  const pkg = packageOf(company, admDecs);
  const inPkg = (m: ModuleId) => includes(pkg, m);
  const can = (m: ModuleId, a: "view" | "edit" | "approve" | "administer", amount?: number) => may(matrix, permRole, m, a, amount);
  const sees = {
    upload: inPkg("documents") && can("documents", "edit"),
    numbers: inPkg("reports") && can("reports", "view"),
    approvals: inPkg("supplierInvoices") && can("supplierInvoices", "approve"),
    late: inPkg("reminders") && can("reminders", "view"),
    lateApprove: inPkg("reminders") && can("reminders", "approve"),
    messages: inPkg("portal") && can("portal", "view"),
    allMessages: can("bookkeeping", "view"),
    company: can("users", "administer"),
  };
  /** Sections of the package that the role does not include, named for the "Not for your role" card. */
  const roleHidden = ([["numbers", "reports"], ["approvals", "supplierInvoices"], ["late", "reminders"], ["messages", "portal"], ["upload", "documents"]] as const)
    .filter(([k, m]) => inPkg(m) && !sees[k]).map(([k]) => t(`sec.${k}`));

  const client = clientById(CO);
  const accountant = client.work.who;
  const rows = clientReminders(rem);
  const allTodo = todo(decs, rows);
  // A client user (office assistant) sees only the documents and the questions asked of them.
  const todoNow = (() => {
    const missing = sees.upload ? allTodo.missing : [];
    const questions = !sees.messages ? [] : sees.allMessages ? allTodo.questions : allTodo.questions.filter((th) => th.q.toUser);
    const bills = sees.approvals ? allTodo.bills : [];
    const reminders = sees.lateApprove ? allTodo.reminders : [];
    return { missing, questions, bills, reminders, total: missing.reduce((n, m) => n + m.left, 0) + questions.length + bills.length + reminders.length };
  })();
  const invoices = new Set(rows.map((r) => r.inv.id));
  const box = inbox(decs, invoices);
  const fresh = box.filter((i) => !i.done).length;
  const thr = sees.messages ? threads(decs).filter((th) => sees.allMessages || th.q.toUser) : [];

  // ---- Formatting ----
  const num = (n: number, d = 0) => (d ? formatMoney(n, locale) : formatInt(n, locale));
  const rsd = (n: number) => `${num(n)} RSD`;
  const money = (n: number, cur: string) => `${num(n, 2)} ${cur}`;
  const day = (iso: string) => formatDate(iso.slice(0, 10), locale);
  const stamp = (d: Date) => formatDate(d, locale, { year: false, time: true });
  const size = (b: number) => sizeText(b, (n) => num(n, 1));
  const reqText = (id: string) => (id === "other" ? t("upload.other") : t(`data.req.${id}`));
  const billOf = (id: string) => Object.values(D.VIEWS).flatMap((v) => v.bills).find((b) => b.id === id)!;
  const invOf = (id: string) => rows.find((r) => r.inv.id === id);
  const cust = (r: ReminderRow) => (r.customer.country === "RS" ? tx(r.customer.name) : r.customer.name);
  const whoOf = (s: Side, by?: string) => (s === "client" ? tx(by ?? contact) : tx(accountant));

  // ---- Actions: each one changes the shared state and adds one line to the decision log ----
  const now = () => new Date();
  const me = signedClient?.name ?? (who?.side === "firm" ? who.name : undefined);
  const record = (key: string, dec: Dec | null, entry0: Omit<LogRow, "at">, alsoDrop: string[] = []) => update((s) => {
    const entry = { ...entry0, client: CO, ...(entry0.side === "client" ? { by: signedClient?.name ?? contact } : me ? { by: me } : {}) };
    const decisions = { ...s.decisions } as Decs;
    if (dec) decisions[key] = dec; else delete decisions[key];
    for (const k of alsoDrop) delete decisions[k];
    return { ...s, decisions, log: [{ at: now(), ...entry }, ...s.log] };
  });
  const say = (msg: string) => setFlash(msg);

  const onFile = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    // The file itself stays in the browser: only its name and size are kept.
    const req = reqOk;
    record(newKey("up"), { kind: "upload", req, name: f.name, size: f.size, at: now(), client: CO, by: contact }, { id: "upload", action: "uploaded", side: "client", subject: f.name });
    say(t("upload.sent", { name: f.name }));
    if (fileRef.current) fileRef.current.value = "";
    const next = todo({ ...decs, tmp: { kind: "upload", req, name: f.name, size: f.size, at: now(), client: CO } } as Decs, rows).missing[0];
    if (next) setReq(next.req.id);
  };
  const pickFile = (forReq?: string) => { if (forReq) setReq(forReq); fileRef.current?.click(); };
  const approveBill = (id: string) => { record(billKey(id), { kind: "approved", at: now(), by: contact }, { id: billKey(id), action: "approved", side: "client", subject: billOf(id).number }); say(t("bills.thanks")); };
  const undoBill = (id: string) => record(billKey(id), null, { id: billKey(id), action: "undone", side: "client", subject: billOf(id).number }, [doneKey(billKey(id))]);
  const approveRem = (r: ReminderRow) => { record(remKey(r.inv.id), { kind: "approved", at: now(), by: contact }, { id: remKey(r.inv.id), action: "approved", side: "client", subject: r.inv.number }); say(t("late.thanks")); };
  const undoRem = (r: ReminderRow) => record(remKey(r.inv.id), null, { id: remKey(r.inv.id), action: "undone", side: "client", subject: r.inv.number }, [doneKey(remKey(r.inv.id))]);
  const send = (q: string, from: Side) => {
    const text = (drafts[`${from}:${q}`] ?? "").trim();
    if (!text) { setDraftErr(`${from}:${q}`); return; }
    record(newKey("msg"), { kind: "message", q, from, text, at: now(), ...(from === "client" ? { by: contact } : {}) }, { id: q, action: from === "client" ? "answered" : "replied", side: from, subject: q });
    setDrafts((d) => ({ ...d, [`${from}:${q}`]: "" }));
    setDraftErr(null);
    say(from === "client" ? t("msg.thanks") : t("msg.sent"));
  };
  const markDone = (key: string) => record(doneKey(key), { kind: "done", at: now() }, { id: key, action: "done", side: "firm", subject: key });
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  // ---- Pieces both sides use ----
  const thread = (th: Thread, as: Side) => {
    const id = `${as}:${th.q.id}`;
    return (
      <article key={th.q.id} className="cv-thread" id={`thread-${as}-${th.q.id}`} data-q={th.q.id} aria-label={t(`data.q.${th.q.id}`)}>
        <ol className="cv-msgs">
          {th.msgs.map((m) => (
            <li key={m.key} className={`cv-msg ${m.from === as ? "mine" : ""}`}>
              <small className="muted">{m.from === as ? t("msg.you") : whoOf(m.from, m.by)} · {stamp(m.at)}</small>
              <p>{m.seed ? t(m.seed) : m.text}</p>
            </li>
          ))}
        </ol>
        {(as === "firm" || th.open) && (
          <div className="cv-reply">
            <label htmlFor={`d-${id}`}>{as === "client" ? t("msg.yourAnswer") : t("msg.yourReply")}</label>
            <textarea id={`d-${id}`} rows={2} value={drafts[id] ?? ""} aria-invalid={draftErr === id}
              onChange={(e) => setDrafts((d) => ({ ...d, [id]: e.target.value }))} />
            {draftErr === id && <p className="cv-err" role="alert">{t("msg.empty")}</p>}
            <Button className="cv-btn cv-main" onClick={() => send(th.q.id, as)}>{t("msg.send")}</Button>
          </div>
        )}
      </article>
    );
  };

  const toggle = (
    <div className="cv-toggle" role="group" aria-label={t("showAs")}>
      <span className="cv-toggle-lbl">{t("showAs")}</span>
      <div className="cv-seg">
        {(["client", "firm"] as Side[]).map((s) => {
          const n = s === "client" ? todoNow.total : fresh;
          return (
            <button key={s} type="button" className={side === s ? "on" : ""} aria-pressed={side === s} data-side={s} onClick={() => { setSide(s); setFlash(""); }}>
              {t(`side.${s}`)} <span className="cv-badge" data-count={s} aria-label={t(`badge.${s}`, { count: n })}>{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // ---- Client side: phone first, plain words ----
  const clientSide = () => {
    const o = owed(rows);
    const vatDue = filingDeadline(rulesFor("RS"), D.VAT_PERIOD);
    const late = lateRows(rows);
    const uploads = box.filter((i) => i.dec.kind === "upload");
    const style = styleOf(brand);
    return (
      <div className="cv-client" style={style}>
        <header className="cv-brand">
          <span className="cv-logo" aria-hidden="true">{brand.monogram}</span>
          <div>
            <strong>{tx(brand.name)}</strong>
            <small>{t("brandFor", { client: tx(client.name) })}</small>
          </div>
        </header>
        <p className="cv-hello"><b>{t("hello", { name: tx(contact.split(" ")[0]) })}</b> {todoNow.total ? t("todoCount", { count: todoNow.total }) : t("allClear")}</p>
        {signedClient && <p className="cv-role small" data-cv-role={role}>{t("roleNote", { role: t(`common:access.clientRole.${role}`), company: tx(client.name) })}</p>}
        {sees.company && <p className="cv-mine"><Link className="cv-btn cv-link" to="/client-view/company/" data-my-company>{t("company.open")}</Link></p>}

        <section className="card cv-sec" id="cv-todo" aria-labelledby="cv-todo-h" data-tour="client-todo">
          <h3 id="cv-todo-h">{t("todoTitle")}</h3>
          {todoNow.total === 0 && <p className="muted">{t("allClear")}</p>}
          <ul className="cv-list">
            {todoNow.missing.map((m) => (
              <li key={m.req.id} className="cv-item" data-todo="missing">
                <p>{t("todo.missing", { count: m.left, what: reqText(m.req.id) })}</p>
                <Button className="cv-btn cv-main" onClick={() => pickFile(m.req.id)}>{t("btn.upload")}</Button>
              </li>
            ))}
            {todoNow.questions.map((th) => (
              <li key={th.q.id} className="cv-item" data-todo="question">
                <p>{t("todo.question", { name: tx(accountant) })}: <i>{t(`data.q.${th.q.id}`)}</i></p>
                <Button className="cv-btn" onClick={() => { goTo(`thread-client-${th.q.id}`); document.getElementById(`d-client:${th.q.id}`)?.focus({ preventScroll: true }); }}>{t("btn.answer")}</Button>
              </li>
            ))}
            {todoNow.bills.map((b) => (
              <li key={b.id} className="cv-item" data-todo="bill" data-bill={b.id}>
                <p>{t("todo.bill", { supplier: tx(b.supplier), amount: rsd(b.amount), due: day(b.due) })}</p>
                {can("supplierInvoices", "approve", b.amount)
                  ? <Button className="cv-btn cv-main" onClick={() => approveBill(b.id)}>{t("common:actions.approve")}</Button>
                  : <p className="small cv-over" data-over-limit>{t("bills.overLimit", { amount: rsd(b.amount), limit: rsd(matrix[permRole].supplierInvoices.limit ?? 0) })}</p>}
                <RecordHistory rows={auditRows()} id={billKey(b.id)} />
              </li>
            ))}
            {todoNow.reminders.length > 0 && (
              <li className="cv-item" data-todo="reminders">
                <p>{t("todo.reminders", { count: todoNow.reminders.length })}</p>
                <Button className="cv-btn" onClick={() => goTo("cv-late")}>{t("btn.show")}</Button>
              </li>
            )}
          </ul>
          {sees.approvals && V.bills.some((b) => decs[billKey(b.id)]) && (
            <ul className="cv-list cv-done-list">
              {V.bills.filter((b) => decs[billKey(b.id)]).map((b) => (
                <li key={b.id} className="cv-item done">
                  <p><span className="tag approved">{t("bills.ok")}</span> {tx(b.supplier)} · {rsd(b.amount)}</p>
                  <Button variant="link" onClick={() => undoBill(b.id)}>{t("common:template.undo")}</Button>
                  <RecordHistory rows={auditRows()} id={billKey(b.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {sees.upload && <section className="card cv-sec" id="cv-upload" aria-labelledby="cv-upload-h" data-sec="upload">
          <h3 id="cv-upload-h">{t("upload.title")}</h3>
          <p className="muted small">{t("upload.lead")}</p>
          <div className="cv-field">
            <label htmlFor="cv-req">{t("upload.what")}</label>
            <select id="cv-req" value={reqOk} onChange={(e) => setReq(e.target.value)}>
              {V.requests.map((r) => <option key={r.id} value={r.id}>{reqText(r.id)}</option>)}
              <option value="other">{t("upload.other")}</option>
            </select>
          </div>
          {uploads.length > 0 && (
            <>
              <h4 className="cv-h4">{t("upload.sentTitle")}</h4>
              <ul className="cv-files">
                {uploads.map((i) => i.dec.kind === "upload" && (
                  <li key={i.key}><span className="cv-fname">{i.dec.name}</span> <small className="muted">{size(i.dec.size)} · {reqText(i.dec.req)} · {stamp(i.dec.at)}</small></li>
                ))}
              </ul>
            </>
          )}
        </section>}

        {roleHidden.length > 0 && (
          <section className="card cv-sec cv-locked" aria-labelledby="cv-lock-h" data-locked>
            <h3 id="cv-lock-h">{t("locked.title")}</h3>
            <p className="muted">{t("locked.text", { list: roleHidden.join(", ") })} <b>{t("common:access.noAccess")}</b></p>
          </section>
        )}
        {sees.numbers && <section className="card cv-sec" aria-labelledby="cv-num-h" data-sec="numbers">
          <h3 id="cv-num-h">{t("numbers.title")}</h3>
          <p className="muted small">{t("numbers.asOf", { date: day(D.AS_OF) })}</p>
          <dl className="cv-nums">
            <div><dt>{t("numbers.cash")}</dt><dd data-num="cash">{rsd(V.numbers.cash)}</dd></div>
            <div><dt>{t("numbers.owed")}</dt><dd>{rsd(o.all)}<small>{t("numbers.owedLate", { amount: rsd(o.late) })}</small></dd></div>
            <div><dt>{t("numbers.bills")}</dt><dd>{rsd(V.numbers.bills)}</dd></div>
            <div><dt>{t("numbers.vat")}</dt><dd>{rsd(V.numbers.vat)}<small>{t("numbers.vatBy", { date: day(vatDue) })}</small></dd></div>
          </dl>
        </section>}

        {sees.late && <section className="card cv-sec" id="cv-late" aria-labelledby="cv-late-h" data-sec="late">
          <h3 id="cv-late-h">{t("late.title")}</h3>
          <p className="muted small">{t("late.lead")}</p>
          {late.length === 0 && <p className="muted">{t("late.none")}</p>}
          <ul className="cv-list">
            {late.map((r) => {
              const st = remStatus(r, decs);
              return (
                <li key={r.inv.id} className="cv-item cv-late" data-inv={r.inv.id}>
                  <p><strong>{cust(r)}</strong> · <b className="cv-amt">{money(r.inv.amount, r.inv.cur)}</b></p>
                  <p className="small">{t("late.days", { count: r.days })} · {t(`late.stage.${r.stage ?? "friendly"}`)}</p>
                  <p><span className={`tag ${REM_TONE[st]}`}>{t(`late.status.${st}`)}</span></p>
                  {st === "wait" && sees.lateApprove && <Button className="cv-btn cv-main" onClick={() => approveRem(r)}>{t("late.approve")}</Button>}
                  {st === "ok" && sees.lateApprove && <Button variant="link" onClick={() => undoRem(r)}>{t("common:template.undo")}</Button>}
                  <RecordHistory rows={auditRows()} id={remKey(r.inv.id)} />
                </li>
              );
            })}
          </ul>
        </section>}

        {sees.messages && <section className="card cv-sec" id="cv-msgs" aria-labelledby="cv-msgs-h" data-sec="messages">
          <h3 id="cv-msgs-h">{t("msg.title", { name: tx(accountant) })}</h3>
          {thr.length === 0 && <p className="muted">{t("msg.none")}</p>}
          {thr.map((th) => thread(th, "client"))}
          {!sees.allMessages && <p className="muted small">{t("msg.own")} {t("common:access.noAccess")}</p>}
        </section>}

        <section className="card cv-sec cv-pkg" aria-labelledby="cv-pkg-h" data-pkg-card={pkg.base}>
          <h3 id="cv-pkg-h">{t("pkg.title")}</h3>
          <p data-pkg-name>{[t(`admin:pkg.name.${pkg.base}`), ...pkg.addons.map((a) => t(`admin:pkg.name.${a}`))].join(" + ")}</p>
          <ul className="cv-chips" aria-label={t("pkg.inPkg")}>
            {CLIENT_MODULES.filter(inPkg).map((m) => <li key={m} className="tag approved" data-in-pkg={m}>✓ {t(`admin:perm.mod.${m}`)}</li>)}
          </ul>
          {CLIENT_MODULES.some((m) => !inPkg(m)) && (
            <>
              <h4 className="cv-h4">{t("pkg.more")}</h4>
              <ul className="cv-plain">
                {CLIENT_MODULES.filter((m) => !inPkg(m)).map((m) => {
                  const p = packageWith(m);
                  return <li key={m} data-not-in-pkg={m}>{t("pkg.avail", { module: t(`admin:perm.mod.${m}`), pkg: p ? t(`admin:pkg.name.${p}`) : "" })}</li>;
                })}
              </ul>
            </>
          )}
          <p className="muted small">{t("pkg.note")}</p>
        </section>

        {sees.upload && <div className="cv-thumb">
          <Button className="cv-btn cv-main cv-upload-btn" onClick={() => pickFile()}>{t("btn.uploadMain")}</Button>
        </div>}
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="sr-only" tabIndex={-1} aria-hidden="true" data-upload onChange={(e) => onFile(e.target.files)} />
      </div>
    );
  };

  // ---- Accountant side: the same items as one inbox ----
  const inboxLine = (i: (typeof box)[number]) => {
    const d = i.dec;
    if (d.kind === "upload") return { kind: t("inbox.kind.upload"), text: t("inbox.upload", { name: d.name, size: size(d.size), what: reqText(d.req) }) };
    if (d.kind === "message") return { kind: t("inbox.kind.answer"), text: t("inbox.answer", { q: t(`data.q.${d.q}`), text: d.text }) };
    if (i.key.startsWith("bill:")) { const b = billOf(i.key.slice(5)); return { kind: t("inbox.kind.approved"), text: t("inbox.bill", { number: b.number, supplier: tx(b.supplier), amount: rsd(b.amount) }) }; }
    const r = invOf(i.key.slice(4));
    return { kind: t("inbox.kind.approved"), text: t("inbox.reminder", { customer: r ? cust(r) : "", number: r?.inv.number ?? "" }), rem: true };
  };

  const firmSide = () => {
    const docs = box.filter((i) => i.dec.kind === "upload").length;
    const answers = box.filter((i) => i.dec.kind === "message").length;
    return (
      <div className="cv-firm">
        <h2 className="cv-firm-h">{t("firm.title", { client: tx(client.name) })}</h2>
        <p className="muted">{t("firm.lead")}</p>
        <div className="kpis">
          <div className="kpi ai"><span data-kpi="new">{fresh}</span><small>{t("firm.kNew")}</small></div>
          <div className="kpi warn"><span data-kpi="waiting">{todoNow.total}</span><small>{t("firm.kWaiting")}</small></div>
          <div className="kpi"><span>{docs}</span><small>{t("firm.kDocs")}</small></div>
          <div className="kpi"><span>{answers}</span><small>{t("firm.kAnswers")}</small></div>
        </div>

        <section className="card cv-sec" aria-labelledby="cv-inbox-h">
          <h3 id="cv-inbox-h">{t("inbox.title")}</h3>
          {box.length === 0 && <p className="muted">{t("inbox.empty")}</p>}
          <ul className="cv-list cv-inbox">
            {box.map((i) => {
              const l = inboxLine(i);
              return (
                <li key={i.key} className={`cv-item ${i.done ? "done" : ""}`} data-inbox={i.key}>
                  <p><span className={`tag ${i.done ? "" : "approved"}`}>{l.kind}</span> <small className="muted">{stamp(i.dec.at)}</small></p>
                  <p className="cv-wrap">{l.text}</p>
                  {l.rem && !i.done && <p className="small"><ModuleLink slug="payment-reminders">{t("inbox.toReminders")}</ModuleLink></p>}
                  {i.done ? <span className="tag">{t("inbox.done")}</span> : <Button className="cv-btn" onClick={() => markDone(i.key)}>{t("inbox.markDone")}</Button>}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card cv-sec" aria-labelledby="cv-wait-h">
          <h3 id="cv-wait-h">{t("firm.waitTitle")}</h3>
          {todoNow.total === 0 ? <p className="muted">{t("firm.waitNone")}</p> : (
            <ul className="cv-plain">
              {todoNow.missing.map((m) => <li key={m.req.id}>{t("todo.missing", { count: m.left, what: reqText(m.req.id) })}</li>)}
              {todoNow.questions.map((th) => <li key={th.q.id}>{t("firm.waitQuestion", { q: t(`data.q.${th.q.id}`) })}</li>)}
              {todoNow.bills.map((b) => <li key={b.id}>{t("firm.waitBill", { number: b.number, supplier: tx(b.supplier) })}</li>)}
              {todoNow.reminders.map((r) => <li key={r.inv.id}>{t("firm.waitReminder", { customer: cust(r), number: r.inv.number })}</li>)}
            </ul>
          )}
        </section>

        <section className="card cv-sec" aria-labelledby="cv-fmsg-h">
          <h3 id="cv-fmsg-h">{t("firm.threadsTitle")}</h3>
          {thr.map((th) => thread(th, "firm"))}
        </section>
      </div>
    );
  };

  // ---- A new client in onboarding: the document requests of stage 4 as their to-dos (read from /api/client-onboarding) ----
  const onbSide = (id: NewClientId) => {
    const reqs = clientRequests(onb, id);
    const open = reqs.filter((r) => r.status !== "done"), got = reqs.filter((r) => r.status === "done");
    const who = NEW_CLIENTS.find((c) => c.id === id)!.contact;
    const style = styleOf(brand);
    return (
      <div className="cv-client" style={style} data-onb-view={id}>
        <header className="cv-brand">
          <span className="cv-logo" aria-hidden="true">{brand.monogram}</span>
          <div><strong>{tx(brand.name)}</strong><small>{t("brandFor", { client: tx(clientName(id)) })}</small></div>
        </header>
        <p className="cv-hello"><b>{t("hello", { name: tx(who.split(" ")[0]) })}</b> {t("onb.lead")}</p>
        <section className="card cv-sec" aria-labelledby="cv-onb-h">
          <h3 id="cv-onb-h">{t("onb.todoTitle")}</h3>
          {open.length === 0 && <p className="muted">{t("onb.none")}</p>}
          <ul className="cv-list">
            {open.map((r) => (
              <li key={r.task} className="cv-item" data-onb-req={r.task}>
                <p><strong>{t(`client-onboarding:task.${r.task}`)}</strong></p>
                <p className="small">{t("onb.due", { date: day(r.due) })}{r.late && <> · <span className="tag warn">{t("onb.late")}</span></>}</p>
              </li>
            ))}
          </ul>
          {got.length > 0 && (
            <ul className="cv-list cv-done-list">
              {got.map((r) => <li key={r.task} className="cv-item done"><p><span className="tag approved">{t("onb.received")}</span> {t(`client-onboarding:task.${r.task}`)}</p></li>)}
            </ul>
          )}
          <p className="muted small">{t("onb.note")}</p>
        </section>
        <p className="small"><ModuleLink slug="client-onboarding">{t("onb.firmLink")}</ModuleLink></p>
      </div>
    );
  };

  // The log of the shown company only (entries saved before #88 belong to the default company).
  const auditRows = (): AuditRow[] => log.map((e, n) => ({ e, n })).filter(({ e }) => (e.client ?? "c1") === CO).map(({ e, n }): AuditRow => {
    const time = stamp(e.at);
    const base = { key: String(n), recordId: e.action === "done" ? e.subject : e.id, time, action: e.action, actionLabel: t(`audit.${e.action}`), by: e.by ? tx(e.by) : whoOf(e.side) };
    if (e.action === "switched") return { ...base, tone: "", title: t("audit.tSwitch"), subject: tx(clientName(e.subject as CompanyId)) };
    const tone: Partial<Record<LogAction, string>> = { approved: "approved", uploaded: "approved", answered: "approved", undone: "warn" };
    return { ...base, tone: tone[e.action] ?? "", title: auditTitle(e), subject: auditSubject(e) };
  });
  const auditTitle = (e: LogRow) => {
    if (e.action === "uploaded") return t("audit.tUpload");
    if (e.action === "answered" || e.action === "replied") return t("audit.tMessage");
    const key = e.action === "done" ? e.subject : e.id;
    if (key.startsWith("bill:")) return t("audit.tBill");
    if (key.startsWith("rem:")) return t("audit.tReminder");
    if (key.startsWith("up:")) return t("audit.tUpload");
    return t("audit.tMessage");
  };
  const auditSubject = (e: LogRow) => {
    if (e.action === "answered" || e.action === "replied") return t(`data.q.${e.subject}`);
    if (e.action !== "done") return e.subject;
    const d = decs[e.subject];
    if (!d) return "";
    if (d.kind === "upload") return d.name;
    if (d.kind === "message") return t(`data.q.${d.q}`);
    if (e.subject.startsWith("bill:")) return billOf(e.subject.slice(5)).number;
    return invOf(e.subject.slice(4))?.inv.number ?? "";
  };

  // Switching the company (firm side, or a visitor who has not signed in): every section follows, and the switch is logged.
  const switchTo = (id: string) => {
    setPicked(id);
    setFlash("");
    setParams((p) => { const n = new URLSearchParams(p); n.set("client", id); return n; }, { replace: true });
    if (isCompany(id) && id !== CO) {
      const by = who?.name;
      update((s) => ({ ...s, log: [{ at: now(), id: `switch:${id}`, action: "switched", side: "firm", subject: id, client: id, ...(by ? { by } : {}) }, ...s.log] }));
      void logCompanySwitch(by ?? "", id);
    }
  };
  const brandStyle = styleOf(brand);

  return (
    <>
      <main className="cv">
        <h1 className="page-title">{t("title")}</h1>
        <p className="lead">{signedClient ? t("leadClient") : t("lead")}</p>
        {signedClient ? (
          <div className="cv-co" style={brandStyle} data-company={CO}>
            <span className="cv-logo cv-co-logo" aria-hidden="true">{client.name[0]}</span>
            <div><strong>{tx(client.name)}</strong><small>{tx(signedClient.name)} · {t(`common:access.clientRole.${role}`)}</small></div>
          </div>
        ) : (
          <div className="cv-field cv-whose">
            <label htmlFor="cv-whose">{t("onb.pick")}</label>
            <select id="cv-whose" value={viewOf} data-view-of onChange={(e) => switchTo(e.target.value)}>
              {D.COMPANIES.map((id) => <option key={id} value={id}>{tx(clientName(id))}</option>)}
              {newIds.map((id) => <option key={id} value={id}>{tx(clientName(id))} ({t("onb.newTag")})</option>)}
            </select>
          </div>
        )}
        {isNewClient(viewOf) ? onbSide(viewOf) : <>
          {!signedClient && toggle}
          <p className="cv-flash" role="status" aria-live="polite">{flash}</p>
          {side === "client" || signedClient ? clientSide() : firmSide()}
        </>}
        <AuditLog rows={auditRows()} title={t("audit.title")} lead={t("audit.lead")} empty={t("audit.empty")} />
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

export default function ClientViewScreen() {
  const load = () => Promise.all([api.clientView.get(), api.paymentReminders.get(), api.clientOnboarding.get(), api.admin.get()]);
  const company = <ApiScreen key="company" load={() => Promise.all([api.admin.get(), api.clientView.get()])}>{([adm, cv]) => <MyCompany dto={adm} cv={cv} />}</ApiScreen>;
  return moduleRoutes("client-view", <ApiScreen load={load}>{([dto, rem, onb, adm]) => <ClientView dto={dto} rem={rem} onb={onb} adm={adm} />}</ApiScreen>, { company });
}
