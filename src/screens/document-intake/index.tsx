import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import type { IntakeDto } from "@/lib/contracts";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { DataAsOf } from "@/module-template/DataAsOf";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ASK_MAX, AUTO_CONF, CHECKED_MIN, DOC_TYPES, MANUAL_MIN, TODAY, USER, type DocType, type Fields, type QueueId } from "./data";
import {
  D, bindData, checkRoute, checkText, duplicateOf, kpis, mailOf, partsOf, routed, rows as buildRows,
  type Action, type Dec, type LogRow, type Problem, type Row, type Status,
} from "./logic";
import "./style.css";

const NS = "document-intake"; // i18n namespace (the same literal is passed to useTranslation, which the key check reads)
const TONE: Record<Status, string> = { auto: "approved", routed: "approved", split: "approved", waiting: "warn", asked: "prog", discarded: "rejected" };

interface Draft { type: DocType | ""; client: ClientId | ""; pib: string | null; problems: Problem[] }

function Intake({ dto }: { dto: IntakeDto }) {
  bindData(dto.data);
  const { t } = useTranslation("document-intake");
  const { locale, tx } = useTx();
  const { decisions, log, decide: put, undo: drop } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.documentIntake.save });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [askText, setAskText] = useState("");
  const [askErr, setAskErr] = useState<Problem | null>(null);

  const rs = buildRows(decisions), K = kpis(rs), out = routed(rs);
  const waiting = rs.filter((r) => r.why.length > 0);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const cname = (c: ClientId | null) => (c ? tx(clientById(c).name) : t("noClient"));
  const num = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso.slice(0, 10) + "T00:00:00Z"));
  const stamp = (local: string) => `${new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(local.slice(0, 10) + "T00:00:00Z"))} ${local.slice(11, 16)}`;
  const typeName = (ty: DocType | "") => (ty ? t(`type.${ty}`) : t("check.nothing"));
  const queueLink = (q: QueueId | null) => {
    if (!q) return <span className="muted">{t("queue.none")}</span>;
    const href = D.QUEUES.find((x) => x.id === q)?.href;
    return href ? <Link className="di-q" to={href} data-queue={q}>{t(`queue.${q}`)} →</Link> : <span className="di-q" data-queue={q}>{t(`queue.${q}`)} <small className="muted">({t("noScreen")})</small></span>;
  };

  // ---- Key fields as read from the document ----
  const fieldsLine = (f: Fields, pib?: string | null) => {
    const bits: ReactNode[] = [];
    if (f.supplier) bits.push(<strong key="s">{tx(f.supplier)}</strong>);
    const p = pib === undefined ? f.pib : pib;
    if (p !== null) bits.push(<span key="p">PIB <span className="mono">{p}</span></span>);
    if (f.number) bits.push(<span key="n">{t("fNumber")} <span className="mono">{f.number}</span></span>);
    if (f.date) bits.push(<span key="d">{date(f.date)}</span>);
    if (f.net !== null) bits.push(<span key="a">{t("fAmount", { net: num(f.net), vat: num(f.vat ?? 0), total: num(f.net + (f.vat ?? 0)), cur: f.cur })}</span>);
    if (!bits.length) return <p className="small muted">{t("fNone")}</p>;
    return <p className="small di-fields">{bits.map((b, i) => <span key={i}>{i > 0 && " · "}{b}</span>)}</p>;
  };

  const statusTag = (r: Row) => (
    <span className={`tag ${TONE[r.status]}`} data-status={r.status}>{t(`status.${r.status}`)}</span>
  );

  // ---- Decisions (each one goes to the decision log) ----
  const now = () => new Date();
  const draftOf = (r: Row): Draft => drafts[r.doc.id] ?? { type: r.doc.type === "unknown" ? "" : r.doc.type, client: r.doc.client ?? "", pib: r.doc.fields.pib, problems: [] };
  const setDraft = (r: Row, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [r.doc.id]: { ...draftOf(r), ...patch, problems: [] } }));
  const route = (r: Row) => {
    const d = draftOf(r);
    const problems = checkRoute(d.type, d.client, d.pib);
    if (problems.length) { setDrafts((x) => ({ ...x, [r.doc.id]: { ...d, problems } })); return; }
    const type = d.type as DocType, client = d.client as ClientId, pib = d.pib?.trim() ?? null;
    const action: Action = type === r.doc.type && client === r.doc.client && pib === r.doc.fields.pib ? "confirmed" : "reclassified";
    put(r.doc.id, { action, at: now(), type, client, ...(pib !== null ? { pib } : {}) },
      () => ({ at: now(), id: r.doc.id, action, before: r.doc.type, after: type, ...(client !== r.doc.client ? { text: client } : {}) }));
    setDrafts((x) => { const n = { ...x }; delete n[r.doc.id]; return n; });
  };
  const split = (r: Row) => put(r.doc.id, { action: "split", at: now() }, () => ({ at: now(), id: r.doc.id, action: "split", after: String(r.doc.parts?.length ?? 0) }));
  const discard = (r: Row) => put(r.doc.id, { action: "discarded", at: now() }, () => ({ at: now(), id: r.doc.id, action: "discarded", before: duplicateOf(r.doc)?.ref }));
  const openAsk = (r: Row) => { setAsking(asking === r.doc.id ? null : r.doc.id); setAskText(t("askDraft", { file: r.doc.file })); setAskErr(null); };
  const sendAsk = (r: Row) => {
    const p = checkText(askText, ASK_MAX);
    if (p) { setAskErr(p); return; }
    const text = askText.trim();
    put(r.doc.id, { action: "asked", at: now(), text }, () => ({ at: now(), id: r.doc.id, action: "asked", text }));
    setAsking(null);
  };
  const undo = (r: Row) => drop(r.doc.id, (prev) => ({ at: now(), id: r.doc.id, action: "undone", before: prev?.action }));

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kToday"), value: <span data-kpi="today">{K.today}</span> },
      { label: t("kAuto"), value: <span data-kpi="auto">{K.autoPct}%</span>, tone: "good" },
      { label: t("kWaiting"), value: <span data-kpi="waiting">{K.waiting}</span>, tone: "warn" },
      { label: t("kMinutes"), value: <span data-kpi="minutes">{K.minutes} min</span>, tone: "ai" },
    ]} />
  );

  // ---- The check message: what was seen and what was expected (#108) ----
  const problemBox = (id: string, problems: Problem[]) => problems.length > 0 && (
    <div className="di-check" role="alert" id={`err-${id}`}>
      {problems.map((p) => (
        <div key={p.field}>
          <p><b>{t(`check.${p.field}`)}</b></p>
          <dl>
            <dt>{t("check.seen")}</dt>
            <dd className={p.seen ? "mono" : "muted"}>
              {p.field === "type" ? typeName(p.seen as DocType | "")
                : p.field === "client" ? t("check.noClient")
                : p.seen ? `"${p.seen.length > 60 ? p.seen.slice(0, 60) + "…" : p.seen}"${p.field === "pib" ? ` (${t("check.digits", { count: p.seen.replace(/\D/g, "").length })})` : ""}` : t("check.nothing")}
            </dd>
            <dt>{t("check.expected")}</dt>
            <dd>{p.field === "type" ? t("check.typeExpected", { list: DOC_TYPES.filter((x) => x !== "unknown").map((x) => t(`type.${x}`)).join(", ") })
              : p.field === "client" ? t("check.clientExpected")
              : p.field === "pib" ? <>{t("check.pibExpected")} <span className="mono">108273561</span></>
              : t("check.textExpected", { max: ASK_MAX, n: p.n })}</dd>
          </dl>
        </div>
      ))}
    </div>
  );

  // ---- Step 1: the intake inbox ----
  const inbox = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
      <p className="small di-sim"><span className="tag warn">{t("simTag")}</span> {t("simNote")}</p>
      <DataAsOf sources={["excel"]} />
      <div className="card">
        <h3>{t("addrTitle")}</h3>
        <p className="muted small">{t("addrLead")}</p>
        <ul className="di-addr">
          {CLIENTS.map((c) => <li key={c.id}><span>{tx(c.name)}</span> <span className="mono" lang="en">{D.ADDRESSES[c.id]}</span></li>)}
          <li><span>{t("generalAddr")}</span> <span className="mono" lang="en">{D.GENERAL_ADDRESS}</span></li>
        </ul>
      </div>
      {kpiTiles()}
      <div className="di-mails">
        {D.MAILS.map((m) => {
          const docs = rs.filter((r) => r.doc.mail === m.id);
          return (
            <article key={m.id} className="card di-mail" data-mail={m.id}>
              <div className="di-mail-head">
                <div className="di-mail-main">
                  <div className="ai-kind">{t("from")} <span className="mono" lang="en">{m.from}</span></div>
                  <div className="di-subj"><strong>{tx(m.subject)}</strong></div>
                  <p className="small muted">{t("to")} <span className="mono" lang="en">{m.to}</span> · {stamp(m.at)} · {t("attachments", { count: docs.length })}</p>
                </div>
              </div>
              <ul className="di-docs">
                {docs.map((r) => (
                  <li key={r.doc.id} className={`di-doc ${r.status === "waiting" ? "flag" : ""}`} data-doc={r.doc.id}>
                    <div className="di-doc-main">
                      <div className="di-file"><span className="mono">{r.doc.file}</span> <small className="muted">{t("pages", { count: r.doc.pages })}</small></div>
                      <p className="small"><b>{typeName(r.type)}</b> · {cname(r.client)}</p>
                      {fieldsLine(r.doc.fields, r.pib)}
                      {r.why.length > 0 && r.status === "waiting" && <p className="small di-why">{r.why.map((w) => t(`whyShort.${w}`)).join(" · ")}</p>}
                    </div>
                    <div className="di-doc-side">
                      {statusTag(r)}
                      <ConfidenceChip value={r.doc.conf} />
                      {(r.status === "auto" || r.status === "routed") && queueLink(r.queue)}
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("toReview", { n: K.waiting })}</Button></div>
    </>
  );

  // ---- Step 2: the documents that wait for a person ----
  const review = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead", { conf: AUTO_CONF })} />
      <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
      {kpiTiles()}
      {K.waiting === 0 && <div className="done-card" role="status"><h3>{t("allDone")}</h3><Button variant="link" onClick={() => go(2)}>{t("toLog")}</Button></div>}
      <div className="ai-list">
        {waiting.map((r) => {
          const m = mailOf(r.doc.mail), d = draftOf(r), dup = duplicateOf(r.doc), open = r.status === "waiting";
          return (
            <article key={r.doc.id} className={`ai di-card ${open ? "flag" : r.status === "discarded" ? "rejected" : "approved"}`} data-review={r.doc.id}>
              <div className="ai-row">
                <div className="ai-main">
                  <div className="ai-kind">{cname(r.doc.client)} · <span className="mono" lang="en">{m.from}</span></div>
                  <div className="ai-line"><span className="mono">{r.doc.file}</span> · {t("pages", { count: r.doc.pages })} · <span className="muted">{tx(m.subject)}</span></div>
                  <p className="small">{t("reading", { type: typeName(r.doc.type), conf: r.doc.conf })}</p>
                  {fieldsLine(r.doc.fields)}
                  <ul className="di-whys">
                    {r.why.map((w) => (
                      <li key={w} data-why={w}>{t(`why.${w}`, { conf: r.doc.conf, min: AUTO_CONF, ref: dup?.ref ?? "", date: dup && dup.where === "sef" ? date(dup.received) : "", n: r.doc.parts?.length ?? 0, pib: r.doc.fields.pib ?? "" })}</li>
                    ))}
                  </ul>
                  {open && <p className="small di-sug"><b>{t("suggestLabel")}</b> {t(`suggest.${r.why.includes("dupSef") || r.why.includes("dupIntake") ? "discard" : r.doc.parts ? "split" : r.why.includes("noType") ? "ask" : "check"}`)}</p>}
                  {r.status === "split" && (
                    <ul className="di-parts">
                      {partsOf(r).map((p) => (
                        <li key={p.id} data-part={p.id}><small className="muted">{t("partPages", { pages: p.pages })}</small> <b>{t(`type.${p.type}`)}</b> {fieldsLine(p.fields)} {queueLink(D.QUEUE_OF[p.type])}</li>
                      ))}
                    </ul>
                  )}
                  {(r.status === "routed") && <p className="small">{t("routedTo", { type: typeName(r.type), client: cname(r.client) })} {queueLink(r.queue)}</p>}
                  {r.status === "asked" && (
                    <p className="small di-asked"><b>{t("askedTo", { client: cname(r.doc.client) })}</b> „{r.dec?.text}“ <br /><span className="muted">{t("askSim")}</span> <Link to="/client-view/">{t("openClientView")} →</Link></p>
                  )}
                  {r.status === "discarded" && <p className="small">{t("discardedNote", { ref: dup?.ref ?? "" })}</p>}
                </div>
                <div className="ai-side">
                  {statusTag(r)}
                  <ConfidenceChip value={r.doc.conf} />
                  {!open && <Button variant="link" data-undo={r.doc.id} onClick={() => undo(r)}>{t("common:template.undo")}</Button>}
                </div>
              </div>
              {open && (
                <div className="di-form">
                  {!r.doc.parts && (
                    <div className="di-grid">
                      <label>{t("lType")}
                        <select value={d.type} data-type={r.doc.id} aria-invalid={d.problems.some((p) => p.field === "type")} onChange={(e) => setDraft(r, { type: e.target.value as DocType | "" })}>
                          <option value="">{t("pickType")}</option>
                          {DOC_TYPES.filter((x) => x !== "unknown").map((x) => <option key={x} value={x}>{t(`type.${x}`)}</option>)}
                        </select>
                      </label>
                      <label>{t("lClient")}
                        <select value={d.client} data-client={r.doc.id} aria-invalid={d.problems.some((p) => p.field === "client")} onChange={(e) => setDraft(r, { client: e.target.value as ClientId | "" })}>
                          <option value="">{t("pickClient")}</option>
                          {CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}
                        </select>
                      </label>
                      {d.pib !== null && (
                        <label>PIB
                          <input inputMode="numeric" value={d.pib} data-pib={r.doc.id} aria-invalid={d.problems.some((p) => p.field === "pib")} onChange={(e) => setDraft(r, { pib: e.target.value })} />
                        </label>
                      )}
                    </div>
                  )}
                  {problemBox(r.doc.id, d.problems)}
                  <div className="ai-btns di-btns">
                    {r.doc.parts
                      ? <Button variant="ok" data-split={r.doc.id} onClick={() => split(r)}>{t("splitBtn", { n: r.doc.parts.length })}</Button>
                      : <Button variant="ok" data-confirm={r.doc.id} onClick={() => route(r)}>{t("routeBtn")}</Button>}
                    {dup && <Button variant="no" data-discard={r.doc.id} onClick={() => discard(r)}>{t("discardBtn")}</Button>}
                    <Button data-ask={r.doc.id} aria-expanded={asking === r.doc.id} onClick={() => openAsk(r)}>{t("askBtn")}</Button>
                  </div>
                  {asking === r.doc.id && (
                    <div className="rej di-ask">
                      <label htmlFor={`ask-${r.doc.id}`}>{t("askLabel", { client: cname(r.doc.client) })}</label>
                      <textarea id={`ask-${r.doc.id}`} rows={3} value={askText} aria-invalid={!!askErr} onChange={(e) => { setAskText(e.target.value); setAskErr(null); }} />
                      <p className="muted small">{t("askSim")}</p>
                      {askErr && problemBox(`ask-${r.doc.id}`, [askErr])}
                      <div className="rej-btns">
                        <Button variant="ok" data-send-ask={r.doc.id} onClick={() => sendAsk(r)}>{t("askSend")}</Button>
                        <Button variant="no" onClick={() => setAsking(null)}>{t("common:template.cancel")}</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <div className="actions">
        <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
        <Button variant="primary" onClick={() => go(2)}>{t("common:actions.nextArrow")}</Button>
      </div>
    </>
  );

  // ---- Step 3: what reached each queue, the decision log and the export ----
  const time = (d: Date) => new Date(d).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const auditRows = (): AuditRow[] => {
    const person = log.map((e, n): AuditRow => {
      const doc = D.DOCS.find((x) => x.id === e.id);
      const tone = e.action === "discarded" ? "rejected" : e.action === "undone" ? "warn" : e.action === "asked" ? "prog" : "approved";
      const change = e.action === "confirmed" || e.action === "reclassified" ? `${typeName(e.before as DocType)} → ${typeName(e.after as DocType)}${e.text ? ` · ${cname(e.text as ClientId)}` : ""}`
        : e.action === "split" ? t("audit.parts", { n: e.after })
        : e.action === "discarded" ? t("audit.dupOf", { ref: e.before })
        : e.action === "undone" ? t(`audit.${e.before ?? "undone"}`) : undefined;
      return { key: `p${n}`, time: time(e.at), action: e.action, actionLabel: t(`audit.${e.action}`), tone, by: tx(USER), title: doc?.file ?? e.id, subject: doc ? cname(doc.client) : undefined, change, reason: e.text && e.action === "asked" ? e.text : undefined };
    });
    const auto = rs.filter((r) => r.why.length === 0).map((r): AuditRow => ({
      key: `a${r.doc.id}`, time: stamp(mailOf(r.doc.mail).at), action: "auto", actionLabel: t("audit.auto"), tone: "approved", by: t("software"),
      title: r.doc.file, subject: cname(r.client), change: `${typeName(r.type)} → ${r.queue ? t(`queue.${r.queue}`) : ""} (${r.doc.conf}%)`,
    })).reverse();
    return [...person, ...auto];
  };

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const ts = (d: Date) => new Date(d).toISOString().replace("T", " ").slice(0, 19);
    const head = ["record", "email", "received", "to", "from", "subject", "file", "pages", "client", "type", "confidence_pct", "supplier", "pib", "number", "doc_date", "net", "vat", "total", "currency", "duplicate_of", "waits_because", "status", "queue", "decided_by", "note"];
    const outRows: (string | number)[][] = [head];
    const f2 = (n: number | null) => (n === null ? "" : n.toFixed(2));
    const fieldCols = (f: Fields, pib: string | null) => [f.supplier ?? "", pib ?? "", f.number ?? "", f.date ?? "", f2(f.net), f2(f.vat), f.net === null ? "" : (f.net + (f.vat ?? 0)).toFixed(2), f.cur];
    rs.forEach((r) => {
      const m = mailOf(r.doc.mail);
      outRows.push(["document", m.id, m.at.replace("T", " "), m.to, m.from, m.subject, r.doc.file, r.doc.pages, r.client ? clientById(r.client).name : "", r.type, r.doc.conf, ...fieldCols(r.doc.fields, r.pib),
        duplicateOf(r.doc)?.ref ?? "", r.why.join(" "), r.status, r.queue ? en(`queue.${r.queue}`) : "", r.dec ? USER : r.status === "auto" ? "software" : "", r.dec?.text ?? ""]);
      partsOf(r).forEach((p) => outRows.push(["part", m.id, m.at.replace("T", " "), m.to, m.from, m.subject, `${r.doc.file} p. ${p.pages}`, "", r.client ? clientById(r.client).name : "", p.type, "", ...fieldCols(p.fields, p.fields.pib), "", "", "routed", en(`queue.${D.QUEUE_OF[p.type]}`), USER, ""]));
    });
    log.slice().reverse().forEach((e) => {
      outRows.push(["audit_log", "", ts(e.at), "", "", "", D.DOCS.find((x) => x.id === e.id)?.file ?? e.id, "", "", e.after ?? "", "", "", "", "", "", "", "", "", "", "", "", e.action, "", USER, e.text ?? e.before ?? ""]);
    });
    return outRows;
  };

  const result = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      {kpiTiles()}
      <p className="small muted">{t("minutesNote", { manual: MANUAL_MIN, checked: CHECKED_MIN })}</p>
      <div className="card">
        <h3>{t("queuesTitle")}</h3>
        <StackTable
          columns={[{ label: t("cols.queue"), role: "party" }, { label: t("cols.auto"), role: "amount", className: "num" }, { label: t("cols.person"), role: "status", className: "num" }]}
          rows={D.QUEUES.map((q) => ({
            key: q.id,
            cells: [queueLink(q.id), <span data-count-auto={q.id}>{out.filter((x) => x.queue === q.id && x.by === "auto").length}</span>, <span data-count-person={q.id}>{out.filter((x) => x.queue === q.id && x.by === "person").length}</span>],
          }))}
        />
      </div>
      <div className="card">
        <h3>{t("routedTitle")}</h3>
        <StackTable
          columns={[{ label: t("cols.doc"), role: "party" }, { label: t("cols.queue"), role: "status" }, { label: t("cols.by"), role: "date" }, { label: t("cols.client") }]}
          rows={out.map((x) => ({
            key: x.part?.id ?? x.doc.id,
            cells: [<span className="mono">{x.doc.file}{x.part ? ` (${t("partPages", { pages: x.part.pages })})` : ""}</span>, queueLink(x.queue), x.by === "auto" ? t("software") : tx(USER), cname(x.client)],
          }))}
        />
      </div>
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{arr("rai").map((s) => <li key={s}>{s}</li>)}</ul></div>
      <div className="actions">
        <Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>
        <CsvExportButton label={t("common:actions.export")} filename={`document-intake-${TODAY}.csv`} rows={csvRows} />
      </div>
    </>
  );

  const labels = arr("steps");
  const steps = [inbox, review, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="di"><ModulePage title={t("appName")} helpTo="/document-intake/help/" steps={steps} /></div>;
}

export default function DocumentIntakeScreen() {
  return moduleRoutes("document-intake", <ApiScreen load={api.documentIntake.get}>{(dto) => <Intake dto={dto} />}</ApiScreen>);
}
