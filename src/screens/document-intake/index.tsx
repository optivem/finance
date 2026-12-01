import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import type { IntakeDto } from "@/lib/contracts";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { DataAsOf } from "@/module-template/DataAsOf";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { actionClass, emphasis, pageAction, type Suggested } from "@/module-template/DecisionButtons";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { useFormat } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { ConfidenceChip } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ASK_MAX, AUTO_CONF, CHECKED_MIN, DOC_TYPES, MANUAL_MIN, TODAY, USER, type DocType, type Fields, type QueueId } from "./data";
import {
  D, bindData, checkRoute, checkText, duplicateOf, kpis, mailOf, partsOf, routed, rows as buildRows,
  type Action, type Dec, type LogRow, type Problem, type Row, type Status,
} from "./logic";
import "./style.css";

/** What the software suggests for a waiting document; drives the one filled button per row (#135). */
type Sug = "discard" | "split" | "ask" | "check";
const SUG_BUTTON: Record<Sug, Suggested> = { check: "accept", split: "accept", discard: "reject", ask: "other" };

/** One line of the CSV export (#131): a document or one part of a split file. */
interface CsvRow {
  mail: string; received: string; from: string; subject: string; file: string; pages: number | null; client: string; type: string; conf: number | null;
  supplier: string; pib: string; number: string; date: string; net: number | null; vat: number | null; gross: number | null; cur: string;
  dupOf: string; why: string; status: string; queue: string; by: string; note: string;
}
const TONE: Record<Status, string> = { auto: "approved", routed: "approved", split: "approved", waiting: "warn", asked: "prog", discarded: "rejected" };

interface Draft { type: DocType | ""; client: ClientId | ""; pib: string | null; problems: Problem[] }

function Intake({ dto }: { dto: IntakeDto }) {
  bindData(dto.data);
  const { t } = useTranslation("document-intake");
  const { tx } = useTx();
  const fmt = useFormat();
  const { decisions, log, decide: put, decideMany: putMany, undo: drop } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.documentIntake.save });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [askText, setAskText] = useState("");
  const [askErr, setAskErr] = useState<Problem | null>(null);

  const rs = buildRows(decisions), K = kpis(rs), out = routed(rs);
  const waiting = rs.filter((r) => r.why.length > 0);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const cname = (c: ClientId | null) => (c ? tx(clientById(c).name) : t("noClient"));
  const num = (n: number) => fmt.money(n);
  const date = (iso: string) => fmt.date(iso.slice(0, 10));
  const stamp = (local: string) => fmt.date(local, { year: false, time: true });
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
  const sugOf = (r: Row): Sug => (r.why.includes("dupSef") || r.why.includes("dupIntake") ? "discard" : r.doc.parts ? "split" : r.why.includes("noType") ? "ask" : "check");
  // Bulk confirm (#129): open documents read with high confidence whose suggestion needs no input (discard a duplicate, or route
  // when type, client and PIB already pass the checks). Low-confidence, multi-document and unclassified files stay one by one.
  const routeOk = (r: Row) => { const d = draftOf(r); return checkRoute(d.type, d.client, d.pib).length === 0; };
  const bulkOk = (r: Row) => r.status === "waiting" && r.doc.conf >= AUTO_CONF && (sugOf(r) === "discard" || (sugOf(r) === "check" && routeOk(r)));
  const sel = useBulkSelection(waiting.filter(bulkOk).map((r) => r.doc.id));
  const confirmMany = (ids: string[]) => {
    const at = now(), byId = (id: string) => rs.find((r) => r.doc.id === id)!;
    putMany(ids, (id): Dec => {
      const r = byId(id);
      if (sugOf(r) === "discard") return { action: "discarded", at };
      const d = draftOf(r);
      return { action: "confirmed", at, type: d.type as DocType, client: d.client as ClientId, ...(d.pib !== null ? { pib: d.pib.trim() } : {}) };
    }, (id): LogRow => {
      const r = byId(id);
      return sugOf(r) === "discard" ? { at, id, action: "discarded", before: duplicateOf(r.doc)?.ref } : { at, id, action: "confirmed", before: r.doc.type, after: draftOf(r).type || r.doc.type };
    });
  };
  const undo = (r: Row) => drop(r.doc.id, (prev) => ({ at: now(), id: r.doc.id, action: "undone", before: prev?.action }));

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kToday"), value: <span data-kpi="today">{K.today}</span> },
      { label: t("kAuto"), value: <span data-kpi="auto">{fmt.pct(K.autoPct)}</span>, tone: "good" },
      { label: t("kWaiting"), value: <span data-kpi="waiting">{K.waiting}</span>, state: { done: waiting.length - K.waiting, total: waiting.length, attention: K.waiting } },
      { label: t("kMinutes"), value: <span data-kpi="minutes">{fmt.duration(K.minutes)}</span>, tone: "ai" },
    ]} />
  );

  // ---- The check message: what was seen and what was expected (#108) ----
  const problemBox = (id: string, problems: Problem[]) => problems.length > 0 && (
    <div className="di-check" role="alert" id={`err-${id}`}>
      {problems.map((p) => (
        <ValidationIssue key={p.field} issue={p.field} field={t(`check.${p.field}`)} source={p.field === "pib" ? "scan" : "user"} mono={p.field === "pib"}
          seen={p.field === "type" ? (p.seen ? typeName(p.seen as DocType) : "")
            : p.field === "client" ? t("check.noClient")
            : p.seen ? `"${p.seen.length > 60 ? p.seen.slice(0, 60) + "…" : p.seen}"${p.field === "pib" ? ` (${t("check.digits", { count: p.seen.replace(/\D/g, "").length })})` : ""}` : ""}
          expected={p.field === "type" ? t("check.typeExpected", { list: DOC_TYPES.filter((x) => x !== "unknown").map((x) => t(`type.${x}`)).join(", ") })
            : p.field === "client" ? t("check.clientExpected")
            : p.field === "pib" ? <>{t("check.pibExpected")} <span className="mono">108273561</span></>
            : t("check.textExpected", { max: ASK_MAX, n: p.n })} />
      ))}
    </div>
  );

  // ---- Step 1: the intake inbox ----
  const inbox = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={exportBtn("inbox", () => rs)} />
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
      <div className="di-mails" data-tour="intake-mails">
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
      <div className="actions"><Button className={pageAction(true)} onClick={() => go(1)}>{t("toReview", { n: K.waiting })}</Button></div>
    </>
  );

  // ---- Step 2: the documents that wait for a person ----
  const review = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead", { conf: AUTO_CONF })} actions={exportBtn("review", () => waiting)} />
      <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
      {kpiTiles()}
      {K.waiting === 0 && <div className="done-card" role="status"><h3>{t("allDone")}</h3><Button variant="link" onClick={() => go(2)}>{t("toLog")}</Button></div>}
      <SelectAll sel={sel} label={t("selectHigh")} />
      <div className="ai-list">
        {waiting.map((r) => {
          const m = mailOf(r.doc.mail), d = draftOf(r), dup = duplicateOf(r.doc), open = r.status === "waiting", sug = SUG_BUTTON[sugOf(r)];
          return (
            <article key={r.doc.id} className={`ai di-card ${open ? "flag" : r.status === "discarded" ? "rejected" : "approved"}`} data-review={r.doc.id}>
              <div className="ai-row">
                <RowPick sel={sel} id={r.doc.id} label={r.doc.file} />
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
                  {open && <p className="small di-sug"><b>{t("suggestLabel")}</b> {t(`suggest.${sugOf(r)}`)}</p>}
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
                      ? <Button variant="ok" className={emphasis("accept", sug)} data-split={r.doc.id} onClick={() => split(r)}>{t("splitBtn", { n: r.doc.parts.length })}</Button>
                      : <Button variant="ok" className={emphasis("accept", sug)} data-confirm={r.doc.id} onClick={() => route(r)}>{t("routeBtn")}</Button>}
                    {dup && <Button variant="no" className={emphasis("reject", sug)} data-discard={r.doc.id} onClick={() => discard(r)}>{t("discardBtn")}</Button>}
                    <Button className={actionClass("other", sug)} data-ask={r.doc.id} aria-expanded={asking === r.doc.id} onClick={() => openAsk(r)}>{t("askBtn")}</Button>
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
      <BulkConfirmBar sel={sel} onConfirm={confirmMany}
        items={waiting.map((r) => ({ id: r.doc.id, label: r.doc.file, detail: sugOf(r) === "discard" ? t("bulkDiscard", { ref: duplicateOf(r.doc)?.ref ?? "" }) : t("bulkRoute", { queue: r.queue ? t(`queue.${r.queue}`) : "" }) }))} />
      <div className="actions">
        <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
        <Button className={pageAction(sel.pickable.length === 0)} onClick={() => go(2)}>{t("common:actions.nextArrow")}</Button>
      </div>
    </>
  );

  // ---- Step 3: what reached each queue, the decision log and the export ----
  const time = (d: Date) => fmt.date(d, { year: false, time: true });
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

  // ---- CSV export (#131): translated headers, the language's decimal mark, ISO dates ----
  const fieldsOf = (f: Fields, pib: string | null) => ({
    supplier: f.supplier ? tx(f.supplier) : "", pib: pib ?? "", number: f.number ?? "", date: f.date ?? "",
    net: f.net, vat: f.vat, gross: f.net === null ? null : f.net + (f.vat ?? 0), cur: f.cur,
  });
  const csvOf = (list: Row[]): CsvRow[] => list.flatMap((r) => {
    const m = mailOf(r.doc.mail), client = r.client ? cname(r.client) : "";
    const mail = { mail: m.id, received: m.at.replace("T", " "), from: m.from, subject: tx(m.subject) };
    const doc: CsvRow = {
      ...mail, file: r.doc.file, pages: r.doc.pages, client, type: typeName(r.type), conf: r.doc.conf, ...fieldsOf(r.doc.fields, r.pib),
      dupOf: duplicateOf(r.doc)?.ref ?? "", why: r.why.map((w) => t(`whyShort.${w}`)).join(", "), status: t(`status.${r.status}`),
      queue: r.queue ? t(`queue.${r.queue}`) : "", by: r.dec ? tx(USER) : r.status === "auto" ? t("software") : "", note: r.dec?.text ?? "",
    };
    return [doc, ...partsOf(r).map((p): CsvRow => ({
      ...mail, file: `${r.doc.file} (${t("partPages", { pages: p.pages })})`, pages: null, client, type: t(`type.${p.type}`), conf: null, ...fieldsOf(p.fields, p.fields.pib),
      dupOf: "", why: "", status: t("status.split"), queue: t(`queue.${D.QUEUE_OF[p.type]}`), by: tx(USER), note: "",
    }))];
  });
  const C = (k: string) => t(`csv.${k}`);
  const csvCols: CsvColumn<CsvRow>[] = [
    { header: C("mail"), value: (r) => r.mail }, { header: C("received"), value: (r) => r.received }, { header: C("from"), value: (r) => r.from },
    { header: C("subject"), value: (r) => r.subject }, { header: C("file"), value: (r) => r.file }, { header: C("pages"), value: (r) => r.pages, type: "number", decimals: 0 },
    { header: t("cols.client"), value: (r) => r.client }, { header: C("type"), value: (r) => r.type }, { header: t("common:kpi.confidence"), value: (r) => r.conf, type: "number", decimals: 0 },
    { header: C("supplier"), value: (r) => r.supplier }, { header: "PIB", value: (r) => r.pib }, { header: C("number"), value: (r) => r.number },
    { header: C("date"), value: (r) => r.date, type: "date" }, { header: C("net"), value: (r) => r.net, type: "number" }, { header: C("vat"), value: (r) => r.vat, type: "number" },
    { header: C("gross"), value: (r) => r.gross, type: "number" }, { header: C("cur"), value: (r) => r.cur }, { header: C("dupOf"), value: (r) => r.dupOf },
    { header: C("why"), value: (r) => r.why }, { header: C("status"), value: (r) => r.status }, { header: t("cols.queue"), value: (r) => r.queue },
    { header: t("cols.by"), value: (r) => r.by }, { header: C("note"), value: (r) => r.note },
  ];
  const exportBtn = (name: string, list: () => Row[]) => (
    <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.export")} filename={`document-intake-${name}-${TODAY}.csv`} columns={csvCols} data={() => csvOf(list())} />
  );
  type LogCsv = { at: Date; file: string; action: string; change: string; by: string; note: string };
  const logRows = (): LogCsv[] => log.map((e): LogCsv => ({
    at: new Date(e.at), file: D.DOCS.find((x) => x.id === e.id)?.file ?? e.id, action: t(`audit.${e.action}`),
    change: [e.before, e.after].filter(Boolean).join(" → "), by: tx(USER), note: e.text ?? "",
  }));
  const logCols: CsvColumn<LogCsv>[] = [
    { header: C("time"), value: (r) => r.at, type: "datetime" }, { header: C("file"), value: (r) => r.file }, { header: C("action"), value: (r) => r.action },
    { header: C("change"), value: (r) => r.change }, { header: t("cols.by"), value: (r) => r.by }, { header: C("note"), value: (r) => r.note },
  ];

  const result = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<>
        {exportBtn("all", () => rs)}
        <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename={`document-intake-log-${TODAY}.csv`} columns={logCols} data={logRows} />
      </>} />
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
