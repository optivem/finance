import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { SimulatedNote } from "@/module-template/SimulatedNote";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import type { AdminDto, AdminLogRow, SefDto } from "@/lib/contracts";
import { SEF_BATCH, sefOutageOn } from "@/lib/connectors";
import { DataAsOf } from "@/module-template/DataAsOf";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable, parseAmount } from "@/module-template/StackTable";
import { emphasis, pageAction } from "@/module-template/DecisionButtons";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { useFormat } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { ConfidenceChip } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { MONTH, REJECT_REASONS, STD_STATUSES, USER, WARN_DAYS, type EInvoiceSystem, type RejectReason, type StdStatus } from "./data";
import { D, bindData, inRows, kpis, mappingOf, outRows, postKey, suggestedReason, systemOf, type Dec, type InRow, type LogRow, type OutRow } from "./logic";
import { entityOf, resolve, useMappingBook, type UsedField } from "@/lib/mapping";
import { MappingUsed } from "@/module-template/MappingUsed";
import "./style.css";

type InSort = "left" | "amount" | "supplier" | "received";
const IN_SORTS: InSort[] = ["left", "amount", "supplier", "received"];

/** One invoice in the CSV export (#131): both directions share the columns. */
interface CsvRow {
  dir: string; country: string; system: string; client: string; erp: string; partner: string; pib: string; invoice: string; date: string;
  net: number; vat: number; gross: number; cur: string; status: string; native: string; std: string; deadline: string; left: number | null;
  match: string; decision: string; reason: string; posted: string;
}
interface LogCsvRow { at: Date; dir: string; invoice: string; partner: string; action: string; before: string; after: string; reason: string; by: string }

const TONE: Record<StdStatus, string> = { draft: "", sent: "prog", delivered: "prog", accepted: "approved", rejected: "rejected", cancelled: "warn", reversed: "warn" };

function Sef({ dto, adm }: { dto: SefDto; adm: AdminDto }) {
  bindData(dto.data);
  const { t } = useTranslation("sef");
  const { locale, tx, lang } = useTx();
  const { decisions, log, decide: put, decideMany: putMany, undo: drop } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.sef.save });
  // #100: the SEF outage switch (admin page) and the fallback lines it leaves in the system audit log.
  const admin = useDecisionStore<unknown, AdminLogRow>({ saved: adm.state, save: api.admin.save });
  const outage = sefOutageOn(admin.decisions);
  const fbLog = (row: Omit<AdminLogRow, "at" | "by">) => admin.update((s) => ({ ...s, log: [{ at: new Date(), by: USER, ...row }, ...s.log] }));
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [why, setWhy] = useState<RejectReason | "">("");
  const [whyErr, setWhyErr] = useState(false);

  const outs = outRows(decisions), ins = inRows(decisions), K = kpis(outs, ins);
  const queued = outs.filter((r) => r.dec?.action === "queued").length;
  const fmt = useFormat();
  const money = (n: number) => fmt.money(n, "RSD");
  const date = (iso: string) => fmt.date(iso.slice(0, 10));
  const stamp = (local: string) => fmt.date(local, { year: false, time: true });
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const arrWith = (k: string, v: Record<string, string | number>) => t(k, { returnObjects: true, ...v }) as string[];
  const cname = (c: Parameters<typeof clientById>[0]) => tx(clientById(c).name);
  /** A status: the translated SEF name, the standard status it maps to, and (outside Serbian) SEF's own word. */
  const status = (system: Parameters<typeof systemOf>[0], code: string) => {
    const m = mappingOf(system, code);
    return (
      <span className="sef-st">
        <span className={`tag ${TONE[m.std]}`}>{t(`sefStatus.${code}`)}</span>
        {lang !== "sr" && <small className="muted" lang="sr-Latn"> {systemOf(system).name}: „{m.native}“</small>}
      </span>
    );
  };

  /** Country names from Intl in the display language (codes on an old browser). */
  let regions: Intl.DisplayNames | null = null;
  try { regions = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* show codes */ }
  const countryName = (cc: string) => regions?.of(cc) ?? cc;
  /** The country column of an invoice: country code and its system, shown as-is. */
  const countryOf = (system: Parameters<typeof systemOf>[0]) => {
    const s = systemOf(system);
    return <span className="sef-cc" data-country={s.country} title={countryName(s.country)}>{s.country} · {s.name}</span>;
  };

  // ---- Decisions (each one goes to the decision log) ----
  const now = () => new Date();
  // #109: an outgoing e-invoice translates our VAT code to a SEF category and our customer to their PIB with the code mapping hub.
  const book = useMappingBook();
  const usedOf = (r: OutRow): UsedField[] => {
    if (!book) return [];
    const rate = Math.round((r.inv.vat / r.inv.net) * 100), vat = rate === 10 ? "OV10" : "OV20";
    const cust = entityOf(book, r.inv.client)?.rows.find((x) => x.type === "customer" && x.name === r.inv.customer);
    const out = [resolve(book, r.inv.client, "sef", "vat", vat)];
    if (cust) out.push(resolve(book, r.inv.client, "sef", "customer", cust.code, cust.name));
    return out;
  };
  const blocked = (r: OutRow) => !book || usedOf(r).some((f) => !f.sent);
  const sendOut = (r: OutRow) => {
    // While SEF is down the invoice waits in the queue (the generated mapping is kept) and is sent later in a batch.
    if (outage) {
      put(r.inv.id, { action: "queued", at: now(), map: usedOf(r) }, () => ({ at: now(), id: r.inv.id, action: "queued", before: "Draft", after: "queued" }));
      fbLog({ id: r.inv.id, action: "fbQueued", subject: r.inv.number, client: r.inv.client });
      return;
    }
    put(r.inv.id, { action: "sent", at: now(), map: usedOf(r) }, () => ({ at: now(), id: r.inv.id, action: "sent", before: "Draft", after: "Sent" }));
  };
  /** Sends the queue once SEF is back: in batches of SEF_BATCH (a made-up request limit), one audit line for the whole queue. */
  const sendQueue = () => {
    const q = outs.filter((r) => r.dec?.action === "queued");
    q.forEach((r) => put(r.inv.id, { action: "sent", at: now(), map: r.dec?.map }, () => ({ at: now(), id: r.inv.id, action: "sent", before: "queued", after: "Sent" })));
    fbLog({ id: "sef-queue", action: "fbSent", subject: `${q.length}|${Math.ceil(q.length / SEF_BATCH)}` });
  };
  const fixOut = (r: OutRow) => {
    const action = r.inv.fix === "credit" ? "credit" : "corrected";
    put(r.inv.id, { action, at: now(), map: usedOf(r) }, () => ({ at: now(), id: r.inv.id, action, before: r.code, after: action }));
  };
  const undoOut = (r: OutRow) => drop(r.inv.id, (prev) => ({ at: now(), id: r.inv.id, action: "undone", before: prev?.action, after: r.inv.code }));
  const accept = (r: InRow) => put(r.inv.id, { action: "accepted", at: now() }, () => ({ at: now(), id: r.inv.id, action: "accepted", before: r.inv.code, after: "Approved" }));
  const reject = (r: InRow, reason: RejectReason) => put(r.inv.id, { action: "rejected", at: now(), reason }, () => ({ at: now(), id: r.inv.id, action: "rejected", before: r.inv.code, after: "Rejected", reason }));
  const undoIn = (r: InRow) => drop(r.inv.id, () => ({ at: now(), id: r.inv.id, action: "undone", before: r.code, after: r.inv.code }));
  const post = (r: InRow) => put(postKey(r.inv.id), { action: "posted", at: now() }, () => ({ at: now(), id: postKey(r.inv.id), action: "posted", before: "Approved", after: "posted" }));
  const unpost = (r: InRow) => drop(postKey(r.inv.id), () => ({ at: now(), id: postKey(r.inv.id), action: "undone", before: "posted", after: "Approved" }));
  const openReject = (r: InRow) => { setRejecting(r.inv.id); setWhy(r.suggest === "reject" ? suggestedReason(r) : ""); setWhyErr(false); };
  const confirmReject = (r: InRow) => { if (!why) { setWhyErr(true); return; } reject(r, why); setRejecting(null); };

  const kpiTiles = () => (
    <KpiTiles items={[
      // #136: the tone comes from the state (all decided = green, due soon or a step to take = amber, else neutral).
      { label: t("kWaiting"), value: <span data-kpi="waiting">{K.waiting}</span>, state: { done: ins.length - K.waiting, total: ins.length } },
      { label: t("kDue3", { n: WARN_DAYS }), value: <span data-kpi="due3">{K.due3}</span>, state: { done: 0, total: 0, attention: K.due3 } },
      { label: t("kRejected"), value: <span data-kpi="rejected">{K.rejectedMonth}</span> },
      { label: t("kToPost"), value: <span data-kpi="toPost">{K.toPost}</span>, state: { done: 0, total: 0, attention: K.toPost } },
      { label: t("kToFix"), value: <span data-kpi="toFix">{K.toFix}</span>, state: { done: 0, total: 0, attention: K.toFix } },
    ]} />
  );

  const sef = systemOf("sef");

  // ---- Step 1: e-invoicing by country (#103): one standard view, one connector per national system ----
  /** A mandate starts on the first of a month: shown as that date ("1 Jan 2026"). */
  const monthName = (ym: string) => fmt.date(`${ym}-01`);
  const mandates = (s: EInvoiceSystem) => (
    <ul className="sef-mand">
      {s.mandates.map((m) => (
        <li key={m.scope} data-scope={m.scope}>
          {m.phase === "receive"
            ? t("mandateReceive", { scope: t(`scope.${m.scope}`), date: monthName(m.from), send: monthName(m.sendFrom ?? m.from) })
            : t(m.from > MONTH ? "mandateFrom" : "mandateSince", { scope: t(`scope.${m.scope}`), date: monthName(m.from) })}
        </li>
      ))}
    </ul>
  );
  const countries = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
      <p className="small sef-law"><span className="tag warn">{t("demoData")}</span> {t("lawNote")}</p>
      <div className="card">
        <h3>{t("cTitle")}</h3>
        <StackTable
          className="sef-countries"
          columns={[
            { label: t("cCols.country"), role: "party" }, { label: t("cCols.system"), role: "status" },
            { label: t("cCols.mandatory"), role: "date" }, { label: t("cCols.statuses") }, { label: t("cCols.connector") },
          ]}
          rows={D.EINV_COUNTRIES.map(({ code, system }) => {
            const s = system ? systemOf(system) : null;
            const n = s ? D.STATUS_MAP.filter((m) => m.system === s.id).length : 0;
            return {
              key: code,
              cells: [
                <span data-country-row={code}><strong>{countryName(code)}</strong> <small className="muted">{code}</small></span>,
                s ? <span><strong>{s.name}</strong> <small className="muted" lang={code.toLowerCase()}>{s.native}</small></span> : <span className="muted">—</span>,
                s ? mandates(s) : <span className="tag" data-no-mandate={code}>{t("noMandate")}</span>,
                s ? t("statusesN", { count: n }) : "—",
                s ? <Link to="/connectors/" className="sef-conn">{t("connectorLink")}</Link> : "—",
              ],
            };
          })}
        />
      </div>
      {D.SYSTEMS.map((s, i) => (
        <details key={s.id} className="card sef-sys" data-system={s.id} open={i === 0}>
          <summary><strong>{countryName(s.country)} · {s.name}</strong> <small className="muted" lang={s.country.toLowerCase()}>{s.native}</small></summary>
          <div className="sef-sys-body">
            <h4>{t("cCols.mandatory")}</h4>
            {mandates(s)}
            <p className="small">
              <b>{t("formats")}:</b> <span lang="en">{s.formats}</span> · {s.deadlineDays ? t("deadlineLine", { days: s.deadlineDays }) : t("noAcceptStep")}
            </p>
            <h4>{t("limitsTitle")}</h4>
            <ul className="rai" data-limits={s.id}>
              {arrWith(`limits.${s.id}`, { mb: s.limits.maxFileMb ?? "", days: s.limits.sendWithinDays ?? s.deadlineDays ?? "" }).map((x) => <li key={x}>{x}</li>)}
            </ul>
            <h4>{t("mapCountry")}</h4>
            <StackTable
              columns={[{ label: t("cCols.code"), role: "party" }, { label: t("cCols.native"), role: "amount" }, { label: t("cols.std"), role: "status" }]}
              rows={D.STATUS_MAP.filter((m) => m.system === s.id).map((m) => ({
                key: m.code,
                cells: [<span className="mono">{m.code}</span>, <span lang={s.country.toLowerCase()}>{m.native}</span>, <span className={`tag ${TONE[m.std]}`} data-std={m.std}>{t(`std.${m.std}`)}</span>],
              }))}
            />
          </div>
        </details>
      ))}
      <div className="actions"><Button className={pageAction(true)} onClick={() => go(1)}>{t("toOutgoing")}</Button></div>
    </>
  );

  // ---- Step 2: outgoing invoices ----
  const outgoing = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={exportBtn("outgoing", () => outs.map(outCsv))} />
      <DataAsOf sources={["sef"]} outage={false} />
      {outage && <p className="sef-banner bad" role="alert" data-outage-banner>{t("outageBanner", { count: queued })}</p>}
      {!outage && queued > 0 && (
        <div className="sef-banner warn" role="status" data-queue-banner>
          <p>{t("queueBanner", { count: queued, batches: Math.ceil(queued / SEF_BATCH), size: SEF_BATCH })}</p>
          <Button className={pageAction(true)} onClick={sendQueue} data-send-queue>{t("sendQueue", { count: queued })}</Button>
          <small className="muted"> {t("queueSim")}</small>
        </div>
      )}
      <div className="card sef-plain">
        <h3>{t("plainTitle")}</h3>
        <ul className="rai">{arr("plain").map((s) => <li key={s}>{s}</li>)}</ul>
      </div>
      {kpiTiles()}
      <div className="ai-list">
        {outs.map((r) => {
          const done = r.dec && r.dec.action !== "sent" && r.dec.action !== "queued";
          return (
            <article key={r.inv.id} className={`ai sef-card ${r.open ? "flag" : ""} ${r.std === "accepted" ? "approved" : ""}`} data-out={r.inv.id}>
              <div className="ai-row">
                <div className="ai-main">
                  <div className="ai-kind">{countryOf(r.inv.system)} {cname(r.inv.client)} · <span className="sef-erp">{t("fromErp", { erp: D.CLIENT_ERP[r.inv.client] })}</span></div>
                  <div className="ai-line sef-line"><span className="sef-who"><strong>{tx(r.inv.customer)}</strong> · <span className="mono">{r.inv.number}</span></span><b className="sef-amt">{money(r.inv.net + r.inv.vat)}</b></div>
                  <p className="small">{t("issuedLine", { date: date(r.inv.issued), net: money(r.inv.net), vat: money(r.inv.vat) })}</p>
                  <ol className="sef-tl" aria-label={t("timeline")}>
                    {r.timeline.map(([code, at], i) => (
                      <li key={i} className={i === r.timeline.length - 1 ? "now" : ""}><b>{t(`sefStatus.${code}`)}</b> <small>{stamp(at)}</small></li>
                    ))}
                  </ol>
                  {r.inv.reason && (
                    <p className={r.std === "rejected" ? "lowflag" : "small"}>
                      {t(r.std === "rejected" ? "buyerReason" : r.inv.fix === "credit" ? "buyerRemark" : "note")}: {t(`data.reason.${r.inv.id}`)}
                    </p>
                  )}
                  {r.inv.fix && <p className="small sef-fix"><b>{t(`fix.${r.inv.fix}.title`)}</b> {t(`fix.${r.inv.fix}.how`, { amount: money((r.inv.creditNet ?? 0) + (r.inv.creditVat ?? 0)) })}</p>}
                  {(r.dec?.map || r.open) && (r.dec?.map ?? usedOf(r)).length > 0 && (
                    <MappingUsed fields={r.dec?.map ?? usedOf(r)} target={systemOf(r.inv.system).name} client={cname(r.inv.client)} frozen={!!r.dec?.map} />
                  )}
                  {r.dec?.action === "queued" && <p className="small"><span className="tag warn" data-queued={r.inv.id}>{t("queuedTag")}</span></p>}
                  {done && <p className="small"><span className="tag approved">{t(`done.${r.dec!.action}`, { number: `${r.inv.number}-${r.dec!.action === "credit" ? "KO" : "K"}1` })}</span></p>}
                </div>
                <div className="ai-side">
                  {status(r.inv.system, r.code)}
                  <div className="ai-btns">
                    {r.std === "draft" && !r.dec && <Button variant="ok" className="fill" data-send={r.inv.id} disabled={blocked(r)} onClick={() => sendOut(r)}>{t(outage ? "queueBtn" : "sendBtn")}</Button>}
                    {r.inv.fix && !r.dec && <Button variant="ok" className="fill" data-fix={r.inv.id} disabled={blocked(r)} onClick={() => fixOut(r)}>{t(`fix.${r.inv.fix}.btn`)}</Button>}
                    {r.dec && <Button variant="link" onClick={() => undoOut(r)}>{t("common:template.undo")}</Button>}
                    {!r.dec && ((r.std === "draft") || r.inv.fix) && <SimulatedNote />}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <div className="card">
        <h3>{t("mapTitle")}</h3>
        <p className="muted small">{t("mapLead")}</p>
        <StackTable
          columns={[
            { label: t("cols.sefStatus"), role: "party" }, { label: t("cols.std"), role: "status" },
            { label: t("cols.meaning") }, { label: t("cols.code") },
          ]}
          rows={D.STATUS_MAP.filter((m) => m.system === "sef").map((m) => ({
            key: `${m.system}-${m.code}`,
            cells: [<span><strong>{t(`sefStatus.${m.code}`)}</strong>{lang !== "sr" && <small className="muted" lang="sr-Latn"> „{m.native}“</small>}</span>,
              <span className={`tag ${TONE[m.std]}`}>{t(`std.${m.std}`)}</span>, t(`meaning.${m.code}`), <span className="mono">{systemOf(m.system).name} · {m.code}</span>],
          }))}
        />
      </div>
      <div className="actions"><Button className={pageAction(queued === 0 || outage)} onClick={() => go(2)}>{t("toInbox")}</Button></div>
    </>
  );

  // ---- Step 3: incoming inbox ----
  // Bulk accept (#129): only waiting invoices that match a purchase order and goods receipt, suggested "accept" and not low confidence.
  const sel = useBulkSelection(ins.filter((r) => r.waiting && r.inv.match === "ok" && r.suggest === "accept" && r.inv.conf >= 70).map((r) => r.inv.id));
  const acceptMany = (ids: string[]) => {
    const at = now();
    putMany(ids, () => ({ action: "accepted", at }), (id) => ({ at, id, action: "accepted", before: D.INCOMING.find((x) => x.id === id)?.code, after: "Approved" }));
  };
  // Sort (#127): days left by default (open invoices first, most urgent on top); search on supplier, invoice no., PIB or amount.
  const [sortBy, setSortBy] = useState<InSort>("left");
  const [q, setQ] = useState("");
  const shown = (() => {
    const query = q.trim().toLowerCase(), amount = parseAmount(query);
    const hit = (r: InRow) => !query
      || (amount !== null && Math.abs(r.inv.net + r.inv.vat - amount) <= 0.01 + 1e-9)
      || [tx(r.inv.supplier), r.inv.supplier, r.inv.invoice, r.inv.pib, cname(r.inv.client)].join("\n").toLowerCase().includes(query);
    const key: Record<InSort, (r: InRow) => number | string> = {
      left: (r) => (r.waiting ? r.left : 10_000 + r.left), amount: (r) => -(r.inv.net + r.inv.vat),
      supplier: (r) => tx(r.inv.supplier), received: (r) => -Date.parse(r.inv.received),
    };
    const k = key[sortBy];
    return ins.filter(hit).map((r, i) => ({ r, i, v: k(r) })).sort((a, b) => {
      const d = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v), locale);
      return d || a.i - b.i;
    }).map((x) => x.r);
  })();
  const incoming = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead", { days: sef.deadlineDays })} actions={exportBtn("incoming", () => shown.map(inCsv))} />
      <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
      <p className="small sef-law"><span className="tag warn">{t("demoValue")}</span> {t("deadlineNote", { days: sef.deadlineDays })}</p>
      {kpiTiles()}
      {K.waiting === 0 && <div className="done-card" role="status"><h3>{t("allDone")}</h3><Button variant="link" onClick={() => go(3)}>{t("toLog")}</Button></div>}
      <div className="st-tools sef-tools">
        <label className="st-search" htmlFor="sef-q">
          <span>{t("searchIn")}</span>
          <input id="sef-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" data-sef-search />
        </label>
        <label className="st-sort-select" htmlFor="sef-sort">
          <span>{t("common:stackTable.sortBy")}</span>
          <select id="sef-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as InSort)} data-sef-sort>
            {IN_SORTS.map((k) => <option key={k} value={k}>{t(`sort.${k}`)}</option>)}
          </select>
        </label>
        <p className="st-count" aria-live="polite">{t("common:stackTable.shown", { n: fmt.int(shown.length), m: fmt.int(ins.length) })}</p>
      </div>
      <SelectAll sel={sel} label={t("selectMatched")} />
      <div className="ai-list" data-tour="sef-inbox">
        {shown.length === 0 && (
          <div className="st-empty" role="status">
            <p>{t("common:stackTable.noMatch", { q: q.trim() })}</p>
            <button type="button" className="mini" onClick={() => setQ("")}>{t("common:stackTable.clear")}</button>
          </div>
        )}
        {shown.map((r) => {
          const erp = D.CLIENT_ERP[r.inv.client];
          return (
            <article key={r.inv.id} className={`ai sef-card ${r.warn ? "flag" : ""} ${r.dec?.action === "accepted" ? "approved" : r.dec?.action === "rejected" ? "rejected" : ""}`} data-in={r.inv.id}>
              <div className="ai-row">
                <RowPick sel={sel} id={r.inv.id} label={`${tx(r.inv.supplier)} · ${r.inv.invoice}`} />
                <div className="ai-main">
                  <div className="ai-kind">{countryOf(r.inv.system)} {cname(r.inv.client)} · <span className="sef-erp">{erp}</span></div>
                  <div className="ai-line sef-line"><span className="sef-who"><strong>{tx(r.inv.supplier)}</strong> · <span className="mono">{r.inv.invoice}</span></span><b className="sef-amt">{money(r.inv.net + r.inv.vat)}</b></div>
                  <p className="small">{t("receivedLine", { date: date(r.inv.received), pib: r.inv.pib })}</p>
                  {r.waiting && (
                    <p className={`sef-count ${r.warn ? "sef-warn" : ""}`} data-countdown={r.left}>
                      {r.warn && <span aria-hidden="true">⚠ </span>}
                      <b>{r.left < 0 ? t("lapsed") : t("leftN", { count: r.left })}</b> · {t("deadlineOn", { date: date(r.deadline) })}
                      {r.warn && <> · {t("warnText")}</>}
                    </p>
                  )}
                  <p className="small">
                    <b>{t(`match.${r.inv.match}.title`)}</b>{" "}
                    {t(`match.${r.inv.match}.text`, { po: r.inv.po ?? "", grn: r.inv.grn ?? "", erp })}
                  </p>
                  {r.waiting && (
                    <p className="small sef-sug">{t("suggest", { what: t(`suggestWhat.${r.suggest}`) })}{r.suggest === "reject" && <> ({t(`rejectReason.${suggestedReason(r)}`)})</>}</p>
                  )}
                  {r.dec?.reason && <p className="small">{t("cols.reason")}: {t(`rejectReason.${r.dec.reason}`)}</p>}
                  {r.posted && <p className="small"><span className="tag approved" data-posted={r.inv.id}>{t("postedIn", { erp })}</span></p>}
                </div>
                <div className="ai-side">
                  {status(r.inv.system, r.code)}
                  {r.waiting && <ConfidenceChip value={r.inv.conf} />}
                  <div className="ai-btns">
                    {r.waiting && <>
                      <Button variant="ok" className={emphasis("accept", r.suggest)} data-accept={r.inv.id} onClick={() => accept(r)}>{t("acceptBtn")}</Button>
                      <Button variant="no" className={emphasis("reject", r.suggest)} data-reject={r.inv.id} aria-expanded={rejecting === r.inv.id} onClick={() => openReject(r)}>{t("rejectBtn")}</Button>
                    </>}
                    {r.dec?.action === "accepted" && !r.posted && <Button variant="ok" className="fill" data-post={r.inv.id} onClick={() => post(r)}>{t("postBtn", { erp })}</Button>}
                    {r.dec && !r.posted && <Button variant="link" onClick={() => undoIn(r)}>{t("common:template.undo")}</Button>}
                    {r.posted && <Button variant="link" onClick={() => unpost(r)}>{t("common:template.undo")}</Button>}
                  </div>
                </div>
              </div>
              {rejecting === r.inv.id && r.waiting && (
                <div className="rej">
                  <label htmlFor={`why-${r.inv.id}`}>{t("rejectWhy")}</label>
                  <select id={`why-${r.inv.id}`} value={why} aria-invalid={whyErr} onChange={(e) => { setWhy(e.target.value as RejectReason); setWhyErr(false); }}>
                    <option value="">{t("rejectPick")}</option>
                    {REJECT_REASONS.map((k) => <option key={k} value={k}>{t(`rejectReason.${k}`)}</option>)}
                  </select>
                  <p className="muted small">{t("rejectNote")}</p>
                  <div className="rej-btns">
                    <Button data-confirm-reject={r.inv.id} onClick={() => confirmReject(r)}>{t("rejectGo")}</Button>
                    <Button variant="no" onClick={() => setRejecting(null)}>{t("common:template.cancel")}</Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <BulkConfirmBar sel={sel} action={(n) => t("acceptSelected", { count: n })} onConfirm={acceptMany}
        items={ins.map((r) => ({ id: r.inv.id, label: `${tx(r.inv.supplier)} · ${r.inv.invoice}`, detail: money(r.inv.net + r.inv.vat) }))} />
      <div className="actions">
        <Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>
        <Button className={pageAction(sel.pickable.length === 0)} onClick={() => go(3)}>{t("common:actions.nextArrow")}</Button>
      </div>
    </>
  );

  // ---- Step 4: decision log and export ----
  const sefName = (v?: string) => (!v ? "" : D.STATUS_MAP.some((m) => m.code === v) ? t(`sefStatus.${v}`) : t(`logState.${v}`));
  const auditRows = (): AuditRow[] => {
    const time = (d: Date) => fmt.date(d, { year: false, time: true });
    return log.map((e, n): AuditRow => {
      const id = e.id.startsWith("post:") ? e.id.slice(5) : e.id;
      const o = D.OUTGOING.find((x) => x.id === id), i = D.INCOMING.find((x) => x.id === id);
      const tone = e.action === "rejected" ? "rejected" : e.action === "undone" ? "warn" : "approved";
      return {
        key: String(n), time: time(e.at), action: e.action, actionLabel: t(`audit.${e.action}`), tone, by: tx(USER),
        title: o ? tx(o.customer) : i ? tx(i.supplier) : id, subject: o ? `${t("dirOut")} · ${o.number}` : i ? `${t("dirIn")} · ${i.invoice}` : undefined,
        change: `${sefName(e.before)} → ${sefName(e.after)}`, reason: e.reason ? t(`rejectReason.${e.reason}`) : undefined,
      };
    });
  };

  // ---- CSV export (#131): translated headers, the language's decimal mark, ISO dates ----
  const outCsv = (r: OutRow): CsvRow => {
    const m = mappingOf(r.inv.system, r.code), s = systemOf(r.inv.system);
    return {
      dir: t("dirOut"), country: s.country, system: s.name, client: cname(r.inv.client), erp: D.CLIENT_ERP[r.inv.client], partner: tx(r.inv.customer), pib: r.inv.pib,
      invoice: r.inv.number, date: r.inv.issued.slice(0, 10), net: r.inv.net, vat: r.inv.vat, gross: r.inv.net + r.inv.vat, cur: "RSD",
      status: t(`sefStatus.${m.code}`), native: m.native, std: t(`std.${m.std}`), deadline: "", left: null, match: "",
      decision: r.dec ? t(`audit.${r.dec.action}`) : "", reason: r.inv.reason ? t(`data.reason.${r.inv.id}`) : "", posted: "",
    };
  };
  const inCsv = (r: InRow): CsvRow => {
    const m = mappingOf(r.inv.system, r.code), s = systemOf(r.inv.system);
    return {
      dir: t("dirIn"), country: s.country, system: s.name, client: cname(r.inv.client), erp: D.CLIENT_ERP[r.inv.client], partner: tx(r.inv.supplier), pib: r.inv.pib,
      invoice: r.inv.invoice, date: r.inv.received.slice(0, 10), net: r.inv.net, vat: r.inv.vat, gross: r.inv.net + r.inv.vat, cur: "RSD",
      status: t(`sefStatus.${m.code}`), native: m.native, std: t(`std.${m.std}`), deadline: r.deadline, left: r.waiting ? r.left : null,
      match: t(`match.${r.inv.match}.title`), decision: r.dec ? t(`audit.${r.dec.action}`) : "", reason: r.dec?.reason ? t(`rejectReason.${r.dec.reason}`) : "",
      posted: r.dec?.action === "accepted" ? t(r.posted ? "csv.yes" : "csv.no") : "",
    };
  };
  const C = (k: string) => t(`csv.${k}`);
  const csvCols: CsvColumn<CsvRow>[] = [
    { header: C("dir"), value: (r) => r.dir }, { header: C("country"), value: (r) => r.country }, { header: C("system"), value: (r) => r.system },
    { header: C("client"), value: (r) => r.client }, { header: C("erp"), value: (r) => r.erp }, { header: C("partner"), value: (r) => r.partner },
    { header: C("pib"), value: (r) => r.pib }, { header: C("invoice"), value: (r) => r.invoice }, { header: C("date"), value: (r) => r.date, type: "date" },
    { header: C("net"), value: (r) => r.net, type: "number" }, { header: C("vat"), value: (r) => r.vat, type: "number" }, { header: C("gross"), value: (r) => r.gross, type: "number" },
    { header: C("cur"), value: (r) => r.cur }, { header: C("status"), value: (r) => r.status }, { header: C("native"), value: (r) => r.native },
    { header: C("std"), value: (r) => r.std }, { header: C("deadline"), value: (r) => r.deadline, type: "date" }, { header: C("left"), value: (r) => r.left, type: "number", decimals: 0 },
    { header: C("match"), value: (r) => r.match }, { header: C("decision"), value: (r) => r.decision }, { header: C("reason"), value: (r) => r.reason },
    { header: C("posted"), value: (r) => r.posted },
  ];
  const exportBtn = (name: string, data: () => CsvRow[]) => (
    <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.export")} filename={`sef-${name}-2026-11-30.csv`} columns={csvCols} data={data} />
  );
  const logCsv = (): LogCsvRow[] => log.map((e) => {
    const id = e.id.startsWith("post:") ? e.id.slice(5) : e.id;
    const o = D.OUTGOING.find((x) => x.id === id), i = D.INCOMING.find((x) => x.id === id);
    return {
      at: new Date(e.at), dir: o ? t("dirOut") : i ? t("dirIn") : "", invoice: o?.number ?? i?.invoice ?? id, partner: o ? tx(o.customer) : i ? tx(i.supplier) : "",
      action: t(`audit.${e.action}`), before: sefName(e.before), after: sefName(e.after), reason: e.reason ? t(`rejectReason.${e.reason}`) : "", by: tx(USER),
    };
  });
  const logCols: CsvColumn<LogCsvRow>[] = [
    { header: C("time"), value: (r) => r.at, type: "datetime" }, { header: C("dir"), value: (r) => r.dir }, { header: C("invoice"), value: (r) => r.invoice },
    { header: C("partner"), value: (r) => r.partner }, { header: C("action"), value: (r) => r.action }, { header: C("before"), value: (r) => r.before },
    { header: C("after"), value: (r) => r.after }, { header: C("reason"), value: (r) => r.reason }, { header: C("by"), value: (r) => r.by },
  ];

  const result = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<>
        {exportBtn("invoices", () => [...outs.map(outCsv), ...ins.map(inCsv)])}
        <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="sef-log-2026-11-30.csv" columns={logCols} data={logCsv} />
      </>} />
      {kpiTiles()}
      <div className="card">
        <h3>{t("stdTitle")}</h3>
        <StackTable
          columns={[{ label: t("cols.std"), role: "party" }, { label: t("dirOut"), role: "amount", className: "num" }, { label: t("dirIn"), role: "status", className: "num" }]}
          rows={STD_STATUSES.map((s) => ({ key: s, cells: [<span className={`tag ${TONE[s]}`}>{t(`std.${s}`)}</span>, outs.filter((r) => r.std === s).length, ins.filter((r) => r.std === s).length] }))}
        />
      </div>
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{arr("rai").map((s) => <li key={s}>{s}</li>)}</ul></div>
      <div className="actions">
        <Button onClick={() => go(2)}>{t("common:actions.backArrow")}</Button>
      </div>
    </>
  );

  const labels = arr("steps");
  const steps = [countries, outgoing, incoming, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="sef"><ModulePage title={t("appName")} helpTo="/sef/help/" steps={steps} /></div>;
}

export default function SefScreen() {
  const load = () => Promise.all([api.sef.get(), api.admin.get()]);
  return moduleRoutes("sef", <ApiScreen load={load}>{([dto, adm]) => <Sef dto={dto} adm={adm} />}</ApiScreen>);
}
