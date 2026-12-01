import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { setClient as setSharedClient, useClientChoice } from "@/lib/clientChoice";
import { Link } from "react-router-dom";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { ApiScreen } from "@/components/ApiScreen";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { ErpDto } from "@/lib/contracts";
import { clientById, type ClientId } from "@/lib/clients";
import { configPath } from "@/lib/connectors";
import { buildCsv, downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import { emphasis, pageAction } from "@/module-template/DecisionButtons";
import { matrixNow, useAdminDecisions, type PermRole } from "@/lib/permissions";
import { FIRM_PEOPLE, FIRM_ROLES, actingWho, useSession, type FirmRole } from "@/lib/session";
import { StatusChip } from "@/screens/connectors/StatusChip";
import { cellKey, cellOf, resolve, schemaOfConn, useMappingBook, type UsedField } from "@/lib/mapping";
import { MappingUsed } from "@/module-template/MappingUsed";
import { MIN_REASON, type Entry } from "./data";
import {
  bindData, bindHub, canApprove, canPost, decOf, dateOf, kpis, linesOf, moduleOf, periodOf, post, reasonError, targetOf, total, unknownCc,
  mappingOf, type Check, type Dec, type LogRow, type Status, type Target,
} from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const TONE: Record<Status, string> = { pending: "warn", approved: "prog", rejected: "rejected", posted: "approved", failed: "rejected", asked: "warn", exported: "approved" };

function ErpPosting({ dto }: { dto: ErpDto }) {
  bindData(dto.data);
  const D = dto.data;
  const { t } = useTranslation("erp-posting");
  const { locale, tx } = useTx();
  const { decisions: decs, log, update } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.erpPosting.save });
  const adminDecs = useAdminDecisions();
  const matrix = matrixNow(adminDecs);
  // Who acts: the signed-in firm role, else the reviewer; the picker below changes it for this page only.
  const who = actingWho(useSession());
  const [role, setRole] = useState<FirmRole>(who?.side === "firm" ? who.role : "reviewer");
  const person = FIRM_PEOPLE[role];
  const permRole: PermRole = role;
  const [refusal, setRefusal] = useState<{ id: string; check: Check } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState<{ len: number; min: number } | null>(null);
  const [ccPick, setCcPick] = useState<Record<string, string>>({});

  // Shared formatting (#130): amounts with 2 decimals in the entry, the journal lines and the documents table.
  const nf = (n: number) => formatMoney(n, locale);
  const rsd = (n: number) => t("money", { v: nf(n) });
  const day = (iso: string) => formatDate(iso, locale);
  const cname = (id: ClientId) => tx(clientById(id).name);
  /**
   * A translation with product names and codes kept as they are: Serbian is shown in Cyrillic, but "Business Central"
   * or "COSTCENTRE" must stay Latin, so they are put in after the text is converted.
   */
  const tl = (key: string, keep: Record<string, string | null | undefined>, opts: Record<string, unknown> = {}): ReactNode => {
    const names = Object.keys(keep);
    const text = t(key, { ...opts, ...Object.fromEntries(names.map((k, i) => [k, `§${i}§`])) });
    // One wrapping span, so a flex parent (a button, a summary) keeps the spaces between the parts.
    return <span>{text.split(/§(\d+)§/).map((part, i) => (i % 2 ? <span key={i} className="ep-name">{keep[names[Number(part)]] ?? ""}</span> : part))}</span>;
  };
  const target = (id: ClientId): Target => targetOf(id, adminDecs ?? undefined);
  // #109: our konto and cost centres are translated with the code mapping hub (its column for the client's ERP or file).
  const book = useMappingBook();
  const hubTarget = (c: ClientId) => { const tg = target(c); return tg.conn ? schemaOfConn(tg.conn.system) : tg.file ? "excel" : null; };
  bindHub((c, type, ours) => {
    const tid = hubTarget(c);
    if (!book || !tid) return undefined;
    const cell = cellOf(book, cellKey(c, tid, type, ours));
    return cell && cell.theirs.length && cell.dir !== "in" ? { code: cell.theirs[0].code, name: cell.theirs[0].name ?? cell.theirs[0].code } : null;
  });
  /** The fields the posting translates, as the hub resolves them now (a per-entry cost-centre fix shows as set by a person). */
  const usedOf = (e: Entry, d: Dec): UsedField[] => {
    const tid = hubTarget(e.client);
    if (!book || !tid) return [];
    return mappingOf(e, d).map((m) => {
      const f = resolve(book, e.client, tid, m.kind, m.ours, m.oursName);
      return m.fixed && m.theirs ? { ...f, sent: [{ code: m.theirs, ...(m.theirsName ? { name: m.theirsName } : {}) }], rule: "person" as const, by: d.by ?? person } : f;
    });
  };
  const sysName = (tg: Target) => tg.system ?? "Excel / CSV";
  const clientsWith = [...new Set(D.ENTRIES.map((e) => e.client))];
  // The shared client choice (#128); a client without entries here shows all clients.
  const shared = useClientChoice();
  const client: ClientId | "all" = shared !== "all" && clientsWith.includes(shared) ? shared : "all";
  const setClient = setSharedClient;
  const shown = (pred: (s: Status) => boolean) => D.ENTRIES.filter((e) => (client === "all" || e.client === client) && pred(decOf(e, decs).status));
  const K = kpis(D.ENTRIES, decs);

  // ---- Changes: every one goes to the decision log, with the acting person ----
  const apply = (e: Entry, next: Dec | null, rows: Omit<LogRow, "at" | "by">[]) => update((s) => {
    const decisions = { ...s.decisions };
    if (next) decisions[e.id] = next; else delete decisions[e.id];
    const at = new Date();
    return { ...s, decisions, log: [...[...rows].reverse().map((r) => ({ at, by: person, ...r })), ...s.log] };
  });
  const refuse = (e: Entry, check: Check) => {
    setRefusal({ id: e.id, check });
    if (check.ok) return;
    // A refused attempt changes nothing but is logged (entries only).
    const row: LogRow = { at: new Date(), by: person, id: e.id, action: "refused", role: permRole, why: check.why, ...(check.why === "limit" ? { limit: check.limit ?? null } : {}) };
    update((s) => ({ ...s, log: [row, ...s.log] }));
  };
  const approve = (e: Entry) => {
    const c = canApprove(matrix, permRole, person, e);
    if (!c.ok) return refuse(e, c);
    setRefusal(null);
    apply(e, { status: "approved", by: person }, [{ id: e.id, action: "approved" }]);
  };
  const reject = (e: Entry, text: string) => {
    const c = canApprove(matrix, permRole, person, e);
    if (!c.ok) return refuse(e, c);
    setRefusal(null);
    apply(e, { status: "rejected", by: person, text }, [{ id: e.id, action: "rejected", text }]);
  };
  const undo = (e: Entry) => {
    const d = decOf(e, decs);
    setRefusal(null);
    if (d.status === "asked") return apply(e, { ...d, status: "failed", asked: false }, [{ id: e.id, action: "undone", text: "asked" }]);
    apply(e, e.seed === "pending" ? null : { status: "pending" }, [{ id: e.id, action: "undone", text: d.status }]);
  };
  /** Post or retry, after the rights check; `pre` changes the decision first (move period, map cost centre). */
  const doPost = (e: Entry, pre?: { dec: Dec; row: Omit<LogRow, "at" | "by"> }) => {
    const c = canPost(matrix, permRole, e);
    if (!c.ok) return refuse(e, c);
    setRefusal(null);
    const d0 = pre?.dec ?? decOf(e, decs);
    const r = post(e, d0, target(e.client));
    // The document keeps the mapping it was generated with.
    if (r.next.status === "posted" || r.next.status === "exported") r.next = { ...r.next, map: usedOf(e, r.next) };
    apply(e, r.next, pre ? [pre.row, r.row] : [r.row]);
    return r;
  };
  const exportFile = (e: Entry) => {
    const r = doPost(e);
    if (r) downloadCsv(r.next.doc ?? `${e.id}.csv`, buildCsv(fileRows(e)));
  };
  const moveToOpen = (e: Entry) => {
    const d = decOf(e, decs), tg = target(e.client);
    doPost(e, { dec: { ...d, date: D.OPEN_DATE }, row: { id: e.id, action: "moved", text: `${periodOf(tg.system, dateOf(e, d))} → ${periodOf(tg.system, D.OPEN_DATE)}` } });
  };
  const askReopen = (e: Entry) => {
    const d = decOf(e, decs), tg = target(e.client);
    setRefusal(null);
    apply(e, { ...d, status: "asked", asked: true }, [{ id: e.id, action: "asked", period: periodOf(tg.system, dateOf(e, d)) }]);
  };
  const mapCc = (e: Entry, theirs: string) => {
    const d = decOf(e, decs), u = unknownCc(e, d)!;
    doPost(e, { dec: { ...d, cc: { ours: u.ours, theirs } }, row: { id: e.id, action: "mapped", cc: theirs, text: `${u.ours} → ${theirs}` } });
  };

  // ---- CSV (always English headers; UTF-8 with BOM, separated by semicolons) ----
  /** The posting file an Excel / CSV client imports itself: their konto and cost centre, one row per line. */
  const fileRows = (e: Entry) => {
    const d = decOf(e, decs);
    const out: (string | number)[][] = [["posting_date", "document", "konto", "konto_name", "cost_centre", "debit", "credit", "description"]];
    for (const l of linesOf(e, d)) out.push([dateOf(e, d), e.id.toUpperCase(), l.gl?.code ?? l.konto, l.gl?.name ?? l.kontoName, l.cc?.theirs ?? "", l.debit.toFixed(2), l.credit.toFixed(2), i18n.getFixedT("en", "erp-posting")(`kind.${e.kind}`)]);
    return out;
  };
  /** All postings, one row per journal line (#131): translated headers, amounts with the language's decimal mark, ISO dates. */
  type CsvLine = { e: Entry; d: Dec; tg: Target; l: ReturnType<typeof linesOf>[number] };
  const allLines = (): CsvLine[] => D.ENTRIES.flatMap((e) => { const d = decOf(e, decs), tg = target(e.client); return linesOf(e, d).map((l) => ({ e, d, tg, l })); });
  const csvCols: CsvColumn<CsvLine>[] = [
    { header: t("csv.entry"), value: (x) => x.e.id },
    { header: t("csv.client"), value: (x) => cname(x.e.client) },
    { header: t("csv.kind"), value: (x) => t(`kind.${x.e.kind}`) },
    { header: t("cols.system"), value: (x) => sysName(x.tg) },
    { header: t("csv.status"), value: (x) => t(`status.${x.d.status}`) },
    { header: t("cols.doc"), value: (x) => x.d.doc ?? "" },
    { header: t("cols.period"), value: (x) => periodOf(x.tg.system, dateOf(x.e, x.d)) },
    { header: t("csv.date"), value: (x) => dateOf(x.e, x.d), type: "date" },
    { header: t("f.prepared"), value: (x) => tx(x.e.preparedBy) },
    { header: t("f.approved"), value: (x) => (x.d.status !== "pending" && x.d.by ? tx(x.d.by) : "") },
    { header: t("cols.konto"), value: (x) => x.l.konto },
    { header: t("csv.kontoName"), value: (x) => tx(x.l.kontoName) },
    { header: t("csv.glCode"), value: (x) => x.l.gl?.code ?? "" },
    { header: t("csv.glName"), value: (x) => (x.l.gl ? tx(x.l.gl.name) : "") },
    { header: t("csv.ccOurs"), value: (x) => x.l.cc?.ours ?? "" },
    { header: t("csv.ccTheirs"), value: (x) => x.l.cc?.theirs ?? "" },
    { header: t("cols.debit"), value: (x) => x.l.debit, type: "number" },
    { header: t("cols.credit"), value: (x) => x.l.credit, type: "number" },
  ];

  // ---- Shared parts ----
  const roleWord = (r: PermRole) => t(`admin:perm.role.${r}`);
  const modWord = (e: Entry) => t(`admin:perm.mod.${moduleOf(e)}`);
  /** Why an attempt was refused; `r` is the role and `who` the person that tried. */
  const refusalText = (e: Entry, c: Check, r: PermRole = permRole, who: string = person) => {
    if (c.ok) return "";
    if (c.why === "own") return t("why.own", { who: tx(who) });
    if (c.why === "limit") return t("why.limit", { role: roleWord(r), amount: rsd(total(e)), limit: rsd(c.limit ?? 0) });
    return t(`why.${c.why}`, { role: roleWord(r), module: modWord(e) });
  };
  const actingPanel = () => (
    <div className="card ep-acting">
      <label htmlFor="ep-role" className="ep-l">{t("actingLabel")}</label>
      <select id="ep-role" data-role value={role} onChange={(e) => { setRole(e.target.value as FirmRole); setRefusal(null); }}>
        {FIRM_ROLES.map((r) => <option key={r} value={r}>{tx(FIRM_PEOPLE[r])} · {roleWord(r)}</option>)}
      </select>
      <p className="small muted">{t("actingNote")}</p>
    </div>
  );
  const clientChips = () => (
    <div className="ep-chips" role="group" aria-label={t("common:template.clientLabel")}>
      <button type="button" className={`ep-chip ${client === "all" ? "on" : ""}`} aria-pressed={client === "all"} data-client="all" onClick={() => setClient("all")}>{t("allClients")}</button>
      {clientsWith.map((c) => (
        <button key={c} type="button" className={`ep-chip ${client === c ? "on" : ""}`} aria-pressed={client === c} data-client={c} onClick={() => setClient(c)}>
          {cname(c)} <span className="muted small">· {sysName(target(c))}</span>
        </button>
      ))}
    </div>
  );
  const kpiTiles = () => (
    <KpiTiles items={[
      // Tile tones from state (#136): to approve and still to post are work not done yet (neutral), failed postings are a problem.
      { label: t("kPending"), value: String(K.pending), tone: "neutral" },
      { label: t("kReady"), value: String(K.ready), tone: "neutral" },
      { label: t("kFailed"), value: String(K.failed), state: { done: 0, total: 0, problems: K.failed } },
      { label: t("kDone"), value: `${K.done} / ${K.total}`, state: { done: K.done, total: K.total } },
    ]} />
  );
  const linesTable = (e: Entry, d: Dec, tg: Target, open = false) => {
    const lines = linesOf(e, d);
    const dr = lines.reduce((a, l) => a + l.debit, 0), cr = lines.reduce((a, l) => a + l.credit, 0);
    const diff = Math.round((dr - cr) * 100) / 100;
    return (
    <details className="ep-lines" data-lines={e.id} open={open}>
      <summary>{tl("linesTitle", { system: sysName(tg) }, { n: e.lines.length })}</summary>
      <div className="ep-scroll" role="region" aria-label={`${t("linesAria", { n: e.lines.length })} · ${sysName(tg)}`} tabIndex={0}>
        <table className="ep-t">
          <thead>
            <tr>
              <th scope="col">{t("cols.konto")}</th>
              <th scope="col">{tl("cols.gl", { system: sysName(tg) })}</th>
              <th scope="col">{t("cols.cc")}</th>
              <th scope="col" className="num">{t("cols.debit")}</th>
              <th scope="col" className="num">{t("cols.credit")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, n) => (
              <tr key={n}>
                <th scope="row"><span className="mono">{l.konto}</span> {tx(l.kontoName)}</th>
                <td>{l.gl ? <><span className="mono">{l.gl.code}</span> {tx(l.gl.name)}</> : <span className="ep-bad">{t("notMapped")}</span>}</td>
                <td>{l.cc ? (
                  <span className={l.cc.known ? "" : "ep-bad"} data-cc={l.cc.ours}>
                    <span className="mono">{l.cc.ours}</span> → <span className="mono">{l.cc.theirs}</span>
                    {!l.cc.known && <> <span className="tag rejected">{t("ccUnknown")}</span></>}
                    {l.cc.fixed && <> <span className="tag approved">{t("ccFixed")}</span></>}
                  </span>
                ) : "–"}</td>
                <td className="num">{l.debit ? nf(l.debit) : ""}</td>
                <td className="num">{l.credit ? nf(l.credit) : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="ep-total" data-balance={diff === 0 ? "ok" : "off"}>
              <th scope="row" colSpan={3}>
                {t("totalDrCr")}{" "}
                {diff === 0
                  ? <span className="ep-bal ok"><span aria-hidden="true">✓</span> {t("balanced")}</span>
                  : <span className="tag rejected ep-bal" role="alert"><span aria-hidden="true">✕</span> {t("imbalance", { v: nf(Math.abs(diff)) })}</span>}
              </th>
              <td className="num">{nf(dr)}</td>
              <td className="num">{nf(cr)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="small muted">{t("linesNote")}</p>
    </details>
    );
  };
  const head = (e: Entry, d: Dec, tg: Target) => (
    <>
      <div className="ep-top">
        <span className="tag">{t(`kind.${e.kind}`)}</span>
        <strong>{cname(e.client)}</strong>
        <span className={`tag ${TONE[d.status]}`} data-state={d.status}>{t(`status.${d.status}`)}</span>
      </div>
      <p className="ep-desc">{t(`desc.${e.id}`)}</p>
      <dl className="ep-dl">
        <div><dt>{t("f.amount")}</dt><dd>{rsd(total(e))}</dd></div>
        <div><dt>{t("f.date")}</dt><dd>{day(dateOf(e, d))} · {periodOf(tg.system, dateOf(e, d))}</dd></div>
        <div><dt>{t("f.target")}</dt><dd>{tg.system ?? t("exportInstead")}</dd></div>
        <div><dt>{t("f.prepared")}</dt><dd>{tx(e.preparedBy)}</dd></div>
        {d.by && d.status !== "pending" && <div><dt>{t(d.status === "rejected" ? "f.rejected" : "f.approved")}</dt><dd>{tx(d.by)}</dd></div>}
        {d.doc && <div><dt>{t(d.status === "exported" ? "f.file" : "f.doc")}</dt><dd className="mono" data-doc={e.id}>{d.doc}</dd></div>}
      </dl>
    </>
  );
  const refusalLine = (e: Entry) => (refusal?.id === e.id && !refusal.check.ok
    ? <p className="why small" role="alert" data-refused={e.id}><span aria-hidden="true">✕</span> {refusalText(e, refusal.check)}</p> : null);

  // ---- Step 1: approve (four-eyes) ----
  const approveCard = (e: Entry) => {
    const d = decOf(e, decs), tg = target(e.client), isRej = rejecting === e.id;
    return (
      <article key={e.id} className="card ep-entry" data-entry={e.id}>
        {head(e, d, tg)}
        {d.status === "rejected" && d.text && <p className="small"><b>{t("reasonLabel")}:</b> {d.text}</p>}
        {linesTable(e, d, tg, d.status === "pending")}
        {refusalLine(e)}
        {isRej && (
          <div className="ep-rej">
            <label htmlFor={`rej-${e.id}`} className="ep-l">{t("reasonLabel")}</label>
            <textarea id={`rej-${e.id}`} className="ep-ta" rows={3} value={reason} data-reason={e.id} autoFocus
              aria-invalid={!!reasonErr} aria-describedby={reasonErr ? `rej-err-${e.id}` : undefined}
              onChange={(ev) => { setReason(ev.target.value); setReasonErr(null); }} />
            {reasonErr && <ValidationIssue id={`rej-err-${e.id}`} alert issue="reason" source="user" mono={false} field={t("reasonErr", { len: reasonErr.len, min: reasonErr.min })} seen={reason.trim() ? `"${reason.trim()}"` : ""} expected={t("reasonExp", { len: reasonErr.len, min: reasonErr.min })} />}
            <div className="ai-btns ep-btns">
              <Button variant="no" data-reject-save={e.id} onClick={() => {
                const err = reasonError(reason, MIN_REASON);
                if (err) { setReasonErr(err); return; }
                reject(e, reason.trim()); setRejecting(null); setReason("");
              }}>{t("rejectSave")}</Button>
              <Button variant="ghost" onClick={() => { setRejecting(null); setReason(""); setReasonErr(null); }}>{t("common:template.cancel")}</Button>
            </div>
          </div>
        )}
        {!isRej && (
          <div className="ai-btns ep-btns">
            {d.status === "pending" ? (
              <>
                <Button variant="ok" className={emphasis("accept", "none")} data-approve={e.id} onClick={() => approve(e)}>{t("approve")}</Button>
                <Button variant="no" className={emphasis("reject", "none")} data-reject={e.id} onClick={() => { setRejecting(e.id); setReason(""); setReasonErr(null); }}>{t("common:template.reject")}</Button>
              </>
            ) : <Button variant="link" data-undo={e.id} onClick={() => undo(e)}>{t("common:template.undo")}</Button>}
          </div>
        )}
        <RecordHistory rows={auditRows()} id={e.id} />
      </article>
    );
  };
  const approveStep = () => {
    const list = shown((s) => s === "pending" || s === "rejected" || (s === "approved"));
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        {kpiTiles()}
        {actingPanel()}
        {clientChips()}
        {list.length === 0 && <div className="done-card" role="status"><h3>{t("noneToApprove")}</h3><p>{t("noneToApproveText")}</p></div>}
        <div className="ep-list">{list.map(approveCard)}</div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: post into the client's system ----
  const targetsCard = () => (
    <div className="card">
      <h3>{t("targetsTitle")}</h3>
      <p className="muted small">{t("targetsLead")}</p>
      <ul className="ep-targets">
        {clientsWith.map((c) => {
          const tg = target(c), conn = tg.conn ?? tg.file;
          return (
            <li key={c} data-target={c}>
              <strong>{cname(c)}</strong>
              <span>{tg.system ?? <>Excel / CSV · <em>{t("exportInstead")}</em></>}</span>
              <span>{conn && <StatusChip state={conn.state} />}</span>
              {conn && <Link className="small" to={configPath(c, conn.system)}>{t("configure")}</Link>}
            </li>
          );
        })}
      </ul>
      <p className="small muted">{t("targetsNote")}</p>
    </div>
  );
  const failBox = (e: Entry, d: Dec, tg: Target) => {
    const period = periodOf(tg.system, dateOf(e, d));
    if (d.error === "closedPeriod") {
      return (
        <div className="ep-fail" data-error="closedPeriod">
          <ValidationIssue issue="closedPeriod" source="erp" field={tl("replyFrom", { system: tg.system })} seen={period} expected={periodOf(tg.system, D.OPEN_DATE)} reason={tl("err.closedPeriod", { period, co: D.COMPANY_CODE[e.client] })} />
          <p className="small"><b>{t("fixLabel")}:</b> {t("fix.closedPeriod", { open: periodOf(tg.system, D.OPEN_DATE) })}</p>
          {d.status === "asked" ? (
            <>
              <p className="small ep-wait" role="status">{t("waitingReopen", { period })}</p>
              <div className="ai-btns ep-btns">
                <Button variant="ok" className={emphasis("accept", "none")} data-retry={e.id} onClick={() => doPost(e)}>{t("retryReopened")}</Button>
                <Button variant="link" data-undo={e.id} onClick={() => undo(e)}>{t("common:template.undo")}</Button>
              </div>
            </>
          ) : (
            <div className="ai-btns ep-btns">
              <Button variant="ok" data-fix-move={e.id} onClick={() => moveToOpen(e)}>{t("moveOpen", { open: periodOf(tg.system, D.OPEN_DATE), date: day(D.OPEN_DATE) })}</Button>
              <Button data-fix-ask={e.id} onClick={() => askReopen(e)}>{t("askReopen", { period })}</Button>
              <Button variant="link" data-retry={e.id} onClick={() => doPost(e)}>{t("retry")}</Button>
            </div>
          )}
        </div>
      );
    }
    const u = unknownCc(e, d)!;
    const sug = D.CC_SUGGEST[`${e.client}:${u.ours}`];
    const options = D.THEIR_CC[e.client] ?? [];
    const pick = ccPick[e.id] ?? sug?.code ?? options[0]?.code ?? "";
    return (
      <div className="ep-fail" data-error="unknownCostCentre">
        <ValidationIssue issue="unknownCostCentre" source="erp" field={tl("replyFrom", { system: tg.system })} seen={u.theirs} expected={options.map((o) => o.code).join(", ")} reason={tl("err.unknownCostCentre", { cc: u.theirs, dim: "COSTCENTRE" })} />
        <p className="small"><b>{t("fixLabel")}:</b> {tl("fix.unknownCostCentre", { ours: u.ours, system: tg.system }, { name: tx(u.oursName) })}</p>
        {sug && (
          <div className="ep-sug">
            <div className="ep-sug-main">
              <p className="small"><b>{t("sugLabel")}:</b> <span className="mono">{sug.code}</span> {tx(options.find((o) => o.code === sug.code)?.name ?? "")}</p>
              <p className="small"><b>{t("basisLabel")}:</b> {t(`sugWhy.${e.id}`)}</p>
            </div>
            <div className="ep-sug-side">
              <ConfidenceChip value={sug.conf} />
              <ConfidenceMeter value={sug.conf} label={t("sugBy")} />
            </div>
          </div>
        )}
        <label htmlFor={`cc-${e.id}`} className="ep-l">{tl("ccPickLabel", { ours: u.ours, system: tg.system })}</label>
        <select id={`cc-${e.id}`} data-cc-pick={e.id} value={pick} onChange={(ev) => setCcPick({ ...ccPick, [e.id]: ev.target.value })}>
          {options.map((o) => <option key={o.code} value={o.code}>{o.code} · {tx(o.name)}</option>)}
        </select>
        <div className="ai-btns ep-btns">
          <Button variant="ok" className={emphasis("accept", sug ? "accept" : "none")} data-fix-map={e.id} onClick={() => mapCc(e, pick)}>{t("mapRetry")}</Button>
          <Button variant="link" data-retry={e.id} onClick={() => doPost(e)}>{t("retry")}</Button>
        </div>
      </div>
    );
  };
  /** #109 "Mapping used": live while the entry waits, the saved fields once it was posted or exported. */
  const mappingPanel = (e: Entry, d: Dec, tg: Target) => {
    const frozen = (d.status === "posted" || d.status === "exported") && !!d.map;
    const fields = frozen ? d.map! : usedOf(e, d);
    return fields.length ? <MappingUsed fields={fields} target={sysName(tg)} client={cname(e.client)} frozen={frozen} /> : null;
  };
  /** A konto or cost centre without an outbound mapping blocks the posting (or the hub has not loaded yet). */
  const blocked = (e: Entry, d: Dec) => !book || usedOf(e, d).some((f) => !f.sent);
  const postCard = (e: Entry) => {
    const d = decOf(e, decs), tg = target(e.client), conn = tg.conn;
    return (
      <article key={e.id} className={`card ep-entry ${d.status === "failed" ? "ep-failed" : ""}`} data-entry={e.id}>
        {head(e, d, tg)}
        {conn && (conn.state === "error" || conn.state === "paused") && (d.status === "approved" || d.status === "failed") && (
          <p className="small ep-warn" data-conn-warn={e.client}>
            <span aria-hidden="true">◆</span> {tl("connWarn", { system: conn.system })} <Link to={configPath(e.client, conn.system)}>{t("configure")}</Link>
          </p>
        )}
        {linesTable(e, d, tg)}
        {mappingPanel(e, d, tg)}
        {refusalLine(e)}
        {(d.status === "failed" || d.status === "asked") && failBox(e, d, tg)}
        {d.status === "approved" && (
          <>
            <div className="ai-btns ep-btns">
              {tg.system
                ? <Button variant="ok" className={emphasis("accept", "none")} data-post={e.id} disabled={blocked(e, d)} onClick={() => doPost(e)}>{tl("postTo", { system: tg.system })}</Button>
                : <Button variant="ok" className={emphasis("accept", "none")} data-export={e.id} disabled={blocked(e, d)} onClick={() => exportFile(e)}>{t("exportFile")}</Button>}
            </div>
            <p className="small muted ep-sim">{tg.system ? tl("postSim", { system: tg.system }) : t("exportSim")}</p>
          </>
        )}
        {d.status === "posted" && <p className="small ep-ok" role="status"><span aria-hidden="true">✓</span> {tl("postedLine", { system: tg.system, doc: d.doc, period: periodOf(tg.system, dateOf(e, d)) })} {tl("noUndo", { system: tg.system })}</p>}
        {d.status === "exported" && (
          <>
            <p className="small ep-ok" role="status"><span aria-hidden="true">✓</span> {tl("exportedLine", { file: d.doc })}</p>
            <div className="ai-btns ep-btns"><Button className={pageAction(false)} data-export-again={e.id} onClick={() => downloadCsv(d.doc ?? `${e.id}.csv`, buildCsv(fileRows(e)))}>{t("exportAgain")}</Button></div>
          </>
        )}
        <RecordHistory rows={auditRows()} id={e.id} />
      </article>
    );
  };
  const postStep = () => {
    const list = shown((s) => s !== "pending" && s !== "rejected");
    const waiting = shown((s) => s === "pending").length;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {kpiTiles()}
        {targetsCard()}
        {actingPanel()}
        {clientChips()}
        {waiting > 0 && <p className="small muted" data-waiting>{t("stillWaiting", { count: waiting })}</p>}
        <div className="ep-list">{list.map(postCard)}</div>
        <StepActions />
      </>
    );
  };

  // ---- Step 3: posted documents, export and the decision log ----
  const doneStep = () => {
    const done = D.ENTRIES.filter((e) => ["posted", "exported"].includes(decOf(e, decs).status));
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} label={t("csvAll")} filename="erp-postings-2026-11.csv" columns={csvCols} data={allLines} />} />
        {kpiTiles()}
        <div className="card">
          <h3>{t("docsTitle")}</h3>
          <p className="muted small">{t("docsLead")}</p>
          <div className="ep-scroll" role="region" aria-label={t("docsTitle")} tabIndex={0}>
            <table className="ep-t ep-docs" data-docs>
              <thead>
                <tr>
                  <th scope="col">{t("cols.entry")}</th>
                  <th scope="col">{t("cols.system")}</th>
                  <th scope="col">{t("cols.doc")}</th>
                  <th scope="col">{t("cols.period")}</th>
                  <th scope="col" className="num">{t("f.amount")}</th>
                </tr>
              </thead>
              <tbody>
                {done.length === 0 && <tr><td colSpan={5} className="muted">{t("docsEmpty")}</td></tr>}
                {done.map((e) => {
                  const d = decOf(e, decs), tg = target(e.client);
                  return (
                    <tr key={e.id} data-doc-row={e.id}>
                      <th scope="row">{cname(e.client)}<span className="muted small"> · {t(`kind.${e.kind}`)}</span></th>
                      <td>{sysName(tg)}</td>
                      <td className="mono">{d.doc}</td>
                      <td>{periodOf(tg.system, dateOf(e, d))}</td>
                      <td className="num">{nf(total(e))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <AuditLog rows={auditRows()} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <StepActions />
      </>
    );
  };

  // ---- Decision log ----
  const changeOf = (r: LogRow, e: Entry | undefined): string => {
    const tg = e ? target(e.client) : null;
    switch (r.action) {
      case "posted": return t("chg.posted", { doc: r.doc, period: r.period ?? "" });
      case "failed": return r.error === "unknownCostCentre" ? t("chg.failedCc", { cc: r.cc ?? "" }) : t("chg.failedPeriod", { period: r.period ?? "" });
      case "refused": return e ? refusalText(e, { ok: false, why: r.why ?? "role", limit: r.limit }, r.role ?? permRole, r.by) : "";
      case "mapped": case "moved": return r.text ?? "";
      case "asked": return t("chg.asked", { period: r.period ?? "" });
      case "exported": return r.doc ?? "";
      case "undone": return r.text ? t("chg.undone", { from: t(`status.${r.text}`) }) : "";
      default: return tg ? sysName(tg) : "";
    }
  };
  const auditRows = (): AuditRow[] => log.map((r, n) => {
    const e = D.ENTRIES.find((x) => x.id === r.id);
    return {
      key: String(n),
      recordId: r.id,
      time: formatTime(r.at, locale, true),
      action: r.action,
      actionLabel: t(`audit.${r.action}`),
      tone: ["rejected", "refused", "failed"].includes(r.action) ? "rejected" : r.action === "undone" || r.action === "asked" ? "warn" : "approved",
      title: e ? `${cname(e.client)} · ${t(`kind.${e.kind}`)}` : r.id,
      subject: e ? sysName(target(e.client)) : "",
      by: tx(r.by),
      change: changeOf(r, e),
      reason: r.action === "rejected" ? r.text : undefined,
      badge: r.retry ? t("retryBadge") : undefined,
    };
  });

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [approveStep, postStep, doneStep].map((render, n) => ({ label: labels[n], render }));
  return <div className="ep"><ModulePage title={t("appName")} helpTo="/erp-posting/help/" steps={steps} /></div>;
}

export default function ErpPostingScreen() {
  return moduleRoutes("erp-posting", <ApiScreen load={api.erpPosting.get}>{(dto) => <ErpPosting dto={dto} />}</ApiScreen>);
}
