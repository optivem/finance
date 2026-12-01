import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { setClient, useClientChoice } from "@/lib/clientChoice";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { actingWho, FIRM_NAME, FIRM_PEOPLE, useSession, type Who } from "@/lib/session";
import { useAdminDecisions } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { SimulatedNote } from "@/module-template/SimulatedNote";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { pageAction } from "@/module-template/DecisionButtons";
import { formatDate, formatInt, formatMoney, formatMonth, formatPct, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { KpiTiles, type KpiDelta } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import type { BillingDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import {
  VAT_PCT, adjKey, allExtras, bindData, costOf, costRate, extraStatus, hoursOf, invKey, invoiceOf, invoices, kpis, nextNumber,
  parseAmount, personHours, profitOf, reasonProblem, receivables, remKey, xKey,
  type AmountProblem, type Dec, type ExtraLine, type Invoice, type Line, type LogAction, type LogRow, type ReasonProblem,
} from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const TONE: Record<string, string> = { ready: "prog", approved: "approved", held: "warn", pending: "warn", rejected: "rejected" };

type Form = { client: ClientId; mode: "adj" | "hold"; amount: string; reason: string; amountErr: AmountProblem | null; reasonErr: ReasonProblem | null } | null;

/** What the acting person may do here: the firm CFO and partners run the billing; only a partner approves extra hours. */
function rightsOf(who: Who | null) {
  const firm = who?.side === "firm" ? who.role : null;
  return { run: !who || firm === "cfo" || firm === "partner", extra: !who || firm === "partner" };
}

function Billing({ dto, admin }: { dto: BillingDto; admin: Record<string, unknown> }) {
  bindData(dto.data);
  const D = dto.data;
  const { t } = useTranslation("firm-billing");
  const { locale, tx } = useTx();
  const who = actingWho(useSession());
  const rights = rightsOf(who);
  const actor = who?.name ?? FIRM_PEOPLE.partner;
  const { decisions: decs, log, update } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.firmBilling.save });
  const shared = useClientChoice();
  const [preview, setPreview] = useState<ClientId | null>(shared === "all" ? null : shared); // the chosen client's invoice opens first (#128)
  const [form, setForm] = useState<Form>(null);

  const K = kpis(decs, admin);
  const INV = invoices(decs, admin);

  // ---- Formatting ----
  // Shared formatting (#130): amounts with 2 decimals in tables and on the invoice, whole RSD on the tiles; hours whole unless they have a fraction.
  const nf = (n: number) => (Number.isInteger(n) ? formatInt(n, locale) : formatMoney(n, locale));
  const pct = (n: number, d = 0) => formatPct(n, locale, d);
  const money = (n: number) => t("money", { v: formatMoney(n, locale) });
  const tileMoney = (n: number) => t("money", { v: formatMoney(n, locale, undefined, { whole: true }) });
  const hrs = (n: number) => t("hours", { v: nf(n) });
  const date = (iso: string) => formatDate(iso, locale);
  const monthName = (ym: string) => formatMonth(`${ym}-01`, locale, { long: true });
  const cname = (c: ClientId) => tx(clientById(c).name);
  const pkgName = (l: Line) => [l.base, ...(l.addons ?? [])].map((p) => t(`admin:pkg.name.${p}`)).join(" + ");
  const taskOf = (x: { task: string }) => t(`data.task.${x.task}`);
  const extraById = new Map(allExtras().map((x) => [x.id, x]));
  const lineText = (l: Line) => l.kind === "fee" ? `${t("line.fee", { month: monthName(D.MONTH) })} · ${pkgName(l)}`
    : l.kind === "extra" ? `${t("line.extra")}: ${extraById.get(l.ref) ? taskOf(extraById.get(l.ref)!) : l.ref}`
    : `${t("line.adj")}: ${l.reason ?? ""}`;
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  // Revenue this month against October (#117): a percentage once an invoice is approved, October's figure before that.
  const prevRevenue = D.REVENUE_PRIOR[D.REVENUE_PRIOR.length - 1];
  const revDelta = (): KpiDelta => {
    if (!K.revenueMonth) return { value: tileMoney(prevRevenue), vs: t("k.inPrev") };
    const p = ((K.revenueMonth - prevRevenue) / prevRevenue) * 100;
    return { value: pct(Math.abs(p), 1), vs: t("k.vsPrev"), good: p >= 0, dir: p >= 0 ? "up" : "down" };
  };
  // Tile state (#136): unbilled extra hours and held invoices need a look; invoices are done once approved and sent.
  const unbilledState = { done: 0, total: 0, attention: K.unbilled > 0 ? 1 : 0 };
  const invState = { done: K.approved, total: INV.length, attention: K.held };
  const isRs = (c: ClientId) => D.COUNTRY[c] === "RS";

  // ---- Changes: each one goes to the decision log ----
  type Entry = Omit<LogRow, "at" | "by">;
  const change = (key: string, next: Dec | null, entry: Entry) => update((s) => {
    const decisions = { ...s.decisions };
    if (next) decisions[key] = next; else delete decisions[key];
    return { ...s, decisions, log: [{ at: new Date(), by: actor, ...entry }, ...s.log] };
  });
  const decideExtra = (x: ExtraLine, to: "approved" | "rejected" | null) => {
    const before = extraStatus(decs, x.id);
    const action: LogAction = to === "approved" ? "extraApproved" : to === "rejected" ? "extraRejected" : "extraUndone";
    change(xKey(x.id), to ? { kind: "extra", status: to, by: actor } : null, { id: x.id, client: x.client, action, before, after: to ?? "pending", amount: x.amount });
  };
  const approveAll = (cs: ClientId[]) => update((s) => {
    const decisions = { ...s.decisions };
    const entries: LogRow[] = [];
    for (const c of cs) {
      const inv = invoiceOf(c, decisions, admin);
      if (inv.status === "approved") continue;
      const number = nextNumber(decisions);
      decisions[invKey(c)] = { kind: "inv", status: "approved", by: actor, number, lines: inv.lines, net: inv.net, vat: inv.vat, due: inv.due };
      entries.unshift({ at: new Date(), by: actor, id: number, client: c, action: "invApproved", before: inv.status, after: number, amount: inv.net, ...(cs.length > 1 ? { bulk: true } : {}) });
    }
    return { ...s, decisions, log: [...entries, ...s.log] };
  });
  const undoInvoice = (inv: Invoice) => change(invKey(inv.client), null, { id: inv.number ?? invKey(inv.client), client: inv.client, action: "invUndone", before: inv.number ?? inv.status, after: "ready", amount: inv.net });
  const undoAdj = (inv: Invoice) => change(adjKey(inv.client), null, { id: adjKey(inv.client), client: inv.client, action: "adjUndone", before: String(inv.net), after: String(inv.proposedNet), amount: inv.proposedNet });
  const remind = (id: string, c: ClientId, on: boolean) => change(remKey(id), on ? { kind: "rem", by: actor } : null, { id, client: c, action: on ? "reminder" : "reminderUndone" });

  const openForm = (c: ClientId, mode: "adj" | "hold", inv: Invoice) =>
    setForm({ client: c, mode, amount: mode === "adj" ? String(inv.net) : "", reason: "", amountErr: null, reasonErr: null });
  const submit = (inv: Invoice) => {
    if (!form) return;
    const r = reasonProblem(form.reason);
    if (form.mode === "hold") {
      if (r) { setForm({ ...form, reasonErr: r }); return; }
      change(invKey(inv.client), { kind: "inv", status: "held", by: actor, reason: form.reason.trim() }, { id: invKey(inv.client), client: inv.client, action: "invHeld", before: inv.status, after: "held", amount: inv.net, reason: form.reason.trim() });
    } else {
      const a = parseAmount(form.amount, inv.proposedNet);
      const amountErr = "code" in a ? a : null;
      if (amountErr || r) { setForm({ ...form, amountErr, reasonErr: r }); return; }
      const value = (a as { value: number }).value;
      change(adjKey(inv.client), { kind: "adj", amount: value, reason: form.reason.trim(), by: actor }, { id: adjKey(inv.client), client: inv.client, action: "invAdjusted", before: String(inv.net), after: String(value), amount: value, reason: form.reason.trim() });
    }
    setForm(null);
  };

  // ---- Who acts here ----
  const actorNote = () => {
    const key = !who ? "visitor" : who.side === "firm" && (who.role === "cfo" || who.role === "partner") ? who.role : "viewOnly";
    return <p className="fb-note" data-actor={key}>{t(`actor.${key}`, { name: tx(actor), partner: tx(FIRM_PEOPLE.partner) })}</p>;
  };

  // ---- Margin trend: six small bars, June to November ----
  const months = Array.from({ length: 6 }, (_, i) => formatMonth(`2026-${String(6 + i).padStart(2, "0")}-01`, locale, { year: false }));
  const trend = (vals: number[]) => {
    const max = Math.max(50, ...vals.map(Math.abs));
    const label = t("trendLabel", { list: vals.map((v, i) => `${months[i]} ${pct(v)}`).join(", ") });
    return (
      <span className="fb-trend" role="img" aria-label={label} title={label}>
        {vals.map((v, i) => <i key={i} className={v < 0 ? "neg" : i === vals.length - 1 ? "now" : ""} style={{ height: `${Math.max(2, (Math.abs(v) / max) * 100)}%` }} />)}
      </span>
    );
  };

  // ---- Step 1: firm overview ----
  const overview = ({ go }: StepNav) => {
    const P = CLIENTS.map((c) => profitOf(c.id, decs, admin));
    const rec = receivables(decs, admin);
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead", { month: monthName(D.MONTH) })} />
        {actorNote()}
        <KpiTiles items={[
          { label: t("k.revenueMonth"), value: <span data-kpi="revenue">{tileMoney(K.revenueMonth)}</span>, delta: revDelta() },
          { label: t("k.revenueYtd"), value: <span data-kpi="ytd">{tileMoney(K.revenueYtd)}</span> },
          { label: t("k.unbilled"), value: <span data-kpi="unbilled">{hrs(K.unbilled)}</span>, state: unbilledState },
          { label: t("k.utilisation"), value: <span data-kpi="util">{pct(K.utilisation, 1)}</span> },
        ]} />
        <div className="card">
          <h3>{t("profitTitle")}</h3>
          <p className="small muted">{t("profitLead")}</p>
          <div className="fb-scroll" tabIndex={0} role="region" aria-label={t("profitTitle")}>
          <StackTable
            className="fb-profit"
            columns={[
              { label: t("cols.client"), role: "party" }, { label: t("cols.margin"), role: "amount", className: "num" }, { label: t("cols.flags"), role: "status" },
              { label: t("cols.hours"), role: "date", className: "num" }, { label: t("cols.billed"), className: "num" }, { label: t("cols.cost"), className: "num" }, { label: t("cols.trend"), role: "act" },
            ]}
            rows={P.map((p) => {
              const w = clientById(p.client).work;
              return {
                key: p.client, cells: [
                  <strong>{cname(p.client)}</strong>,
                  <span className={p.margin < 0 ? "fb-neg" : ""} data-margin={p.client}>{money(p.margin)} <small>({pct(p.pct)})</small></span>,
                  <span className="fb-flags">
                    {p.margin < 0 && <span className="tag rejected" data-flag="loss">▼ {t("flag.loss")}</span>}
                    {p.over && <span className="tag warn" data-flag="over">⚠ {t("flag.over")}</span>}
                    {p.margin >= 0 && !p.over && <span className="tag approved">✓ {t("flag.ok")}</span>}
                  </span>,
                  <span data-hours={p.client}>{t("hoursOf", { a: nf(w.actual), b: nf(w.budget) })}</span>,
                  money(p.revenue), money(p.cost), trend(p.trend),
                ],
              };
            })}
          />
          </div>
          <p className="small muted">{t("profitNote", { pct: VAT_PCT() })}</p>
        </div>

        <div className="card" data-section="receivables">
          <h3>{t("recTitle")}</h3>
          <p className="small muted">{t("recLead", { total: money(K.open), overdue: money(K.overdue), n: K.overdueN })}</p>
          <StackTable
            columns={[{ label: t("cols.client"), role: "party" }, { label: t("cols.amount"), role: "amount", className: "num" }, { label: t("cols.state"), role: "status" }, { label: t("cols.due"), role: "date" }, { label: t("cols.reminder"), role: "act" }]}
            rows={rec.map((r) => ({
              key: r.id, cells: [
                <><strong>{cname(r.client)}</strong><span className="sub-line mono">{r.number}</span><RecordHistory rows={auditRows()} id={r.id} /></>,
                money(r.amount),
                r.days > 0 ? <span className="tag rejected">{t("overdueDays", { count: r.days })}</span> : <span className="tag">{r.fresh ? t("recFresh") : t("notDue", { count: -r.days })}</span>,
                date(r.due),
                r.days > 0
                  ? r.reminded
                    ? <span className="fb-rem"><span className="tag approved">✓ {t("remQueued")}</span> <Button variant="ghost" disabled={!rights.run} onClick={() => remind(r.id, r.client, false)}>{t("common:template.undo")}</Button></span>
                    : <Button variant="mini" data-remind={r.id} disabled={!rights.run} onClick={() => remind(r.id, r.client, true)}>{t("remAdd")}</Button>
                  : <span className="muted">—</span>,
              ],
            }))}
          />
          <p className="small fb-sim">{t("remSim")} <Link to="/payment-reminders/" className="link" data-link="reminders">{t("remLink")}</Link></p>
        </div>
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("toTime")}</Button></div>
      </>
    );
  };

  // ---- Step 2: time per client and person, extra hours ----
  const time = () => {
    const X = allExtras();
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <div className="card">
          <h3>{t("perClient")}</h3>
          <p className="small muted">{t("perClientLead")}</p>
          <StackTable
            columns={[{ label: t("cols.client"), role: "party" }, { label: t("cols.hours"), role: "amount", className: "num" }, { label: t("cols.flags"), role: "status" }, { label: t("cols.people"), role: "date" }]}
            rows={CLIENTS.map((c) => ({
              key: c.id, cells: [
                <strong>{cname(c.id)}</strong>,
                <span data-strip={c.id}>{t("hoursOf", { a: nf(c.work.actual), b: nf(c.work.budget) })}</span>,
                c.work.actual > c.work.budget ? <span className="tag warn">⚠ {t("flag.over")}</span> : <span className="tag">{t("flag.within")}</span>,
                <span className="small">{hoursOf(c.id).map((p) => `${tx(p.name)} ${hrs(p.hours)}`).join(" · ")}</span>,
              ],
            }))}
          />
        </div>
        <div className="card">
          <h3>{t("perPerson")}</h3>
          <StackTable
            columns={[{ label: t("cols.person"), role: "party" }, { label: t("cols.hours"), role: "amount", className: "num" }, { label: t("cols.util"), role: "status", className: "num" }, { label: t("cols.costRate"), role: "date", className: "num" }]}
            rows={D.STAFF.map((s) => {
              const h = personHours(s.name);
              return { key: s.name, cells: [<><strong>{tx(s.name)}</strong><span className="sub-line">{t(`staff.${s.role}`)}</span></>, t("hoursOf", { a: nf(h), b: nf(s.capacity) }), pct((h / s.capacity) * 100), t("perHour", { v: money(costRate(s.name)) })] };
            })}
          />
          <p className="small muted">{t("utilNote", { h: nf(K.hours), c: nf(K.capacity), pct: pct(K.utilisation, 1) })}</p>
        </div>
        <h3 className="sub">{t("extraTitle")}</h3>
        <p className="lead">{t("extraLead", { partner: tx(FIRM_PEOPLE.partner) })}</p>
        {!rights.extra && <p className="fb-note" data-blocked="extra">{t("extraBlocked", { partner: tx(FIRM_PEOPLE.partner) })}</p>}
        <div className="fb-items" data-list="extras">
          {X.map((x) => {
            const st = extraStatus(decs, x.id), sent = invoiceOf(x.client, decs, admin).status === "approved";
            return (
              <article key={x.id} className={`fb-item st-${st}`} data-extra={x.id}>
                <div className="fb-sum">
                  <div className="fb-main">
                    <strong>{cname(x.client)}</strong>
                    <p className="small">{taskOf(x)} · {tx(x.who)}</p>
                    <p className="small muted">{t("extraCalc", { h: nf(x.hours), rate: money(x.rate), amount: money(x.amount) })}</p>
                  </div>
                  <span className={`tag ${TONE[st]}`}>{t(`xst.${st}`)}</span>
                </div>
                {sent
                  ? <p className="small muted">{t("extraLocked")}</p>
                  : st === "pending"
                    ? <div className="fb-btns">
                        <Button className={pageAction(false)} data-xapprove={x.id} disabled={!rights.extra} onClick={() => decideExtra(x, "approved")}>{t("xApprove")}</Button>
                        <Button variant="ghost" disabled={!rights.extra} onClick={() => decideExtra(x, "rejected")}>{t("xReject")}</Button>
                      </div>
                    : <div className="fb-btns"><Button variant="ghost" data-xundo={x.id} disabled={!rights.extra} onClick={() => decideExtra(x, null)}>{t("common:template.undo")}</Button></div>}
                <RecordHistory rows={auditRows()} id={x.id} />
              </article>
            );
          })}
        </div>
        <StepActions />
      </>
    );
  };

  // ---- The check message: what was seen and what was expected (#108) ----
  const checkMsg = (inv: Invoice) => {
    if (!form || (!form.amountErr && !form.reasonErr)) return null;
    const rows: { what: string; seen: string; expected: string }[] = [];
    if (form.amountErr) {
      const e = form.amountErr;
      rows.push({ what: t(`check.amount_${e.code}`), seen: form.amount.trim(), expected: t("check.amountExpected", { max: money(e.code === "range" ? e.max : inv.proposedNet * D.MAX_FACTOR), example: nf(inv.proposedNet) }) });
    }
    if (form.reasonErr) rows.push({ what: t("check.reasonShort", { len: form.reasonErr.len, min: form.reasonErr.min }), seen: form.reason.trim(), expected: t("check.reasonExpected", { min: form.reasonErr.min }) });
    return (
      <div className="fb-check" role="alert" id={`err-${inv.client}`}>
        {rows.map((r) => (
          <ValidationIssue key={r.what} issue={r.what} field={r.what} source="user" seen={r.seen ? `"${r.seen.length > 60 ? r.seen.slice(0, 60) + "…" : r.seen}"` : ""} expected={r.expected} />
        ))}
      </div>
    );
  };

  // ---- The invoice preview ----
  const invPreview = (inv: Invoice) => (
    <div className="fb-preview" data-preview={inv.client}>
      <div className="fb-ph">
        <div><strong>{tx(FIRM_NAME)}</strong><span className="small muted">{t("pv.to", { name: cname(inv.client) })}</span></div>
        <div className="fb-pmeta small">
          <span>{t("pv.number")}: <b className="mono">{inv.number ?? t("pv.numberLater")}</b></span>
          <span>{t("pv.date")}: {date(D.TODAY)}</span>
          <span>{t("pv.due")}: {date(inv.due)}</span>
        </div>
      </div>
      <ul className="fb-lines">
        {inv.lines.map((l, i) => (
          <li key={i}>
            <span>{lineText(l)}{l.hours !== undefined && <span className="small muted"> · {t("extraCalc", { h: nf(l.hours), rate: money(l.rate ?? 0), amount: money(l.amount) })}</span>}</span>
            <b className="num">{money(l.amount)}</b>
          </li>
        ))}
        <li className="fb-sub"><span>{t("pv.net")}</span><b className="num">{money(inv.net)}</b></li>
        <li><span>{t("pv.vat", { pct: VAT_PCT() })}</span><b className="num">{money(inv.vat)}</b></li>
        <li className="fb-total"><span>{t("pv.total")}</span><b className="num">{money(inv.gross)}</b></li>
      </ul>
      <p className="small fb-sim">{isRs(inv.client) ? (inv.status === "approved" ? t("pv.sefSent") : t("pv.sefWill")) : t("pv.mail")}</p>
    </div>
  );

  // ---- One invoice of the run ----
  const invCard = (inv: Invoice) => {
    const f = form && form.client === inv.client ? form : null;
    const open = preview === inv.client;
    const adj = decs[adjKey(inv.client)];
    const fid = (s: string) => `${s}-${inv.client}`;
    return (
      <article key={inv.client} className={`fb-item st-${inv.status}`} data-inv={inv.client} data-status={inv.status}>
        <div className="fb-sum">
          <div className="fb-main">
            <strong>{cname(inv.client)}</strong>
            <p className="small">{t("invLine", { net: money(inv.net), gross: money(inv.gross) })}{inv.number && <> · <span className="mono">{inv.number}</span></>}</p>
            {inv.pendingHours > 0 && inv.status !== "approved" && <p className="small fb-warn">⚠ {t("pendingExtra", { h: nf(inv.pendingHours), partner: tx(FIRM_PEOPLE.partner) })}</p>}
            {inv.pendingHours > 0 && inv.status === "approved" && <p className="small muted">{t("pendingLater", { h: nf(inv.pendingHours) })}</p>}
            {inv.status === "held" && <p className="small fb-warn">{t("heldBy", { name: tx(inv.by ?? ""), reason: inv.reason })}</p>}
            {inv.status === "approved" && <p className="small fb-ok">✓ {isRs(inv.client) ? t("sentSef", { name: tx(inv.by ?? "") }) : t("sentMail", { name: tx(inv.by ?? "") })}</p>}
            {adj?.kind === "adj" && inv.status !== "approved" && <p className="small muted">{t("adjusted", { from: money(inv.proposedNet), to: money(adj.amount), reason: adj.reason })}</p>}
          </div>
          <span className={`tag ${TONE[inv.status]}`}>{t(`ist.${inv.status}`)}</span>
        </div>
        <div className="fb-btns">
          <Button variant="ghost" aria-expanded={open} aria-controls={fid("pv")} data-pv={inv.client} onClick={() => { setPreview(open ? null : inv.client); if (!open) setClient(inv.client); }}>{open ? t("pvClose") : t("pvOpen")}</Button>
          {inv.status === "ready" && <>
            <Button className={pageAction(false)} data-approve={inv.client} disabled={!rights.run} onClick={() => { approveAll([inv.client]); setForm(null); }}>{t("approveSend")}</Button>
            <Button variant="ghost" data-adjust={inv.client} disabled={!rights.run} aria-expanded={f?.mode === "adj"} onClick={() => openForm(inv.client, "adj", inv)}>{t("adjust")}</Button>
            <Button variant="ghost" data-hold={inv.client} disabled={!rights.run} aria-expanded={f?.mode === "hold"} onClick={() => openForm(inv.client, "hold", inv)}>{t("hold")}</Button>
          </>}
          {inv.status !== "ready" && <Button variant="ghost" data-undo={inv.client} disabled={!rights.run} onClick={() => undoInvoice(inv)}>{inv.status === "held" ? t("release") : t("common:template.undo")}</Button>}
          {adj?.kind === "adj" && inv.status === "ready" && <Button variant="ghost" disabled={!rights.run} onClick={() => undoAdj(inv)}>{t("adjUndo")}</Button>}
        </div>
        {inv.status === "ready" && <SimulatedNote>{t("simSend")}</SimulatedNote>}
        {inv.status === "approved" && <p className="small muted">{t("undoNote")}</p>}
        {f && (
          <div className="fb-form">
            {f.mode === "adj" && <>
              <label htmlFor={fid("amt")}>{t("adjAmount")}</label>
              <input id={fid("amt")} inputMode="decimal" autoComplete="off" value={f.amount} aria-invalid={!!f.amountErr} aria-describedby={f.amountErr ? `err-${inv.client}` : undefined}
                onChange={(e) => setForm({ ...f, amount: e.target.value, amountErr: null })} />
              <p className="small muted">{t("adjHint", { proposed: money(inv.proposedNet) })}</p>
            </>}
            <label htmlFor={fid("why")}>{f.mode === "adj" ? t("adjReason") : t("holdReason")}</label>
            <textarea id={fid("why")} rows={2} value={f.reason} aria-invalid={!!f.reasonErr} aria-describedby={f.reasonErr ? `err-${inv.client}` : undefined}
              onChange={(e) => setForm({ ...f, reason: e.target.value, reasonErr: null })} />
            {checkMsg(inv)}
            <div className="fb-btns">
              <Button variant="primary" data-save={inv.client} onClick={() => submit(inv)}>{f.mode === "adj" ? t("adjSave") : t("holdSave")}</Button>
              <Button variant="ghost" onClick={() => setForm(null)}>{t("common:template.cancel")}</Button>
            </div>
          </div>
        )}
        {open && <div id={fid("pv")}>{invPreview(inv)}</div>}
        <RecordHistory rows={auditRows()} id={invKey(inv.client)} />
      </article>
    );
  };

  // ---- Step 3: the billing run ----
  const run = () => {
    const ready = INV.filter((i) => i.status === "ready").map((i) => i.client);
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead", { month: monthName(D.MONTH) })} actions={csvBtn(c("invoices"), `firm-billing-invoices-${D.MONTH}.csv`, invCols, () => INV)} />
        {actorNote()}
        <KpiTiles items={[
          { label: t("k.hours"), value: <span data-kpi="hours">{hrs(K.hours)}</span> },
          { label: t("k.utilisation"), value: <span data-kpi="util2">{pct(K.utilisation, 1)}</span> },
          { label: t("k.ready"), value: <span data-kpi="ready">{K.ready}</span>, state: invState },
          { label: t("k.revenueMonth"), value: <span data-kpi="revenue2">{tileMoney(K.revenueMonth)}</span>, delta: revDelta() },
        ]} />
        <div className="fb-bulk">
          <Button variant="primary" data-approve-all disabled={!rights.run || !ready.length} onClick={() => { approveAll(ready); setForm(null); }}>{t("approveAll", { count: ready.length })}</Button>
          <span className="small muted">{t("bulkNote")}</span>
        </div>
        <div className="fb-items" data-list="run">{INV.map(invCard)}</div>
        <StepActions />
      </>
    );
  };

  // ---- Step 4: log and export ----
  const auditRows = (): AuditRow[] => log.map((e, n) => {
    const x = extraById.get(e.id);
    const st = (s?: string) => (s ? (["pending", "approved", "rejected"].includes(s) ? t(`xst.${s}`) : ["ready", "held"].includes(s) ? t(`ist.${s}`) : s) : "");
    const amt = (s?: string) => (s && /^\d+$/.test(s) ? money(+s) : st(s));
    const changeTxt = e.action === "invAdjusted" || e.action === "adjUndone" ? `${amt(e.before)} → ${amt(e.after)}`
      : e.action === "reminder" || e.action === "reminderUndone" ? undefined
      : `${st(e.before)} → ${st(e.after)}${e.amount !== undefined ? ` · ${money(e.amount)}` : ""}`;
    const tone = /Approved|reminder$/.test(e.action) ? "approved" : /Rejected/.test(e.action) ? "rejected" : /Held|Adjusted/.test(e.action) ? "warn" : "prog";
    const rec = D.RECEIVABLES.find((r) => r.id === e.id);
    return {
      key: String(n), recordId: /^(inv|adj)/.test(e.action) ? invKey(e.client) : e.id, time: formatTime(e.at, locale, true), action: e.action, actionLabel: t(`audit.${e.action}`), tone,
      title: cname(e.client), subject: x ? taskOf(x) : rec ? rec.number : e.id.startsWith(D.INVOICE_PREFIX) ? e.id : undefined,
      by: tx(e.by), change: changeTxt, reason: e.reason, badge: e.bulk ? t("bulk") : undefined,
    };
  });

  // CSV (#131): translated headers, amounts with the language's decimal mark, ISO dates and times.
  const c = (k: string) => t(`csv.${k}`);
  const num = (header: string, value: (x: Invoice) => number, decimals = 2): CsvColumn<Invoice> => ({ header, value, type: "number", decimals });
  const feeOf = (inv: Invoice) => inv.lines.find((l) => l.kind === "fee")!;
  const extrasOf = (inv: Invoice) => inv.lines.filter((l) => l.kind === "extra");
  const invCols: CsvColumn<Invoice>[] = [
    { header: t("cols.client"), value: (inv) => cname(inv.client) },
    { header: c("package"), value: (inv) => pkgName(feeOf(inv)) },
    num(c("fee"), (inv) => feeOf(inv).amount),
    num(c("extraHours"), (inv) => extrasOf(inv).reduce((a, l) => a + (l.hours ?? 0), 0)),
    num(c("extraAmount"), (inv) => extrasOf(inv).reduce((a, l) => a + l.amount, 0)),
    num(c("adjustment"), (inv) => inv.lines.filter((l) => l.kind === "adj").reduce((a, l) => a + l.amount, 0)),
    num(t("pv.net"), (inv) => inv.net),
    num(c("vatPct"), () => VAT_PCT(), 0),
    num(c("vat"), (inv) => inv.vat),
    num(t("pv.total"), (inv) => inv.gross),
    { header: t("cols.state"), value: (inv) => t(`ist.${inv.status}`) },
    { header: t("pv.number"), value: (inv) => inv.number ?? "" },
    { header: t("cols.due"), value: (inv) => inv.due, type: "date" },
    num(c("hoursActual"), (inv) => clientById(inv.client).work.actual),
    num(c("hoursBudget"), (inv) => clientById(inv.client).work.budget),
    num(c("waiting"), (inv) => inv.pendingHours),
    num(t("cols.cost"), (inv) => costOf(inv.client)),
    num(t("cols.margin"), (inv) => profitOf(inv.client, decs, admin).margin),
    num(c("marginPct"), (inv) => profitOf(inv.client, decs, admin).pct, 0),
    { header: c("holdReason"), value: (inv) => inv.reason ?? "" },
  ];
  type Log = (typeof log)[number];
  const logCols: CsvColumn<Log>[] = [
    { header: c("time"), value: (e) => new Date(e.at), type: "datetime" },
    { header: t("cols.client"), value: (e) => cname(e.client) },
    { header: c("action"), value: (e) => t(`audit.${e.action}`) },
    { header: c("subject"), value: (e) => { const x = extraById.get(e.id); return x ? taskOf(x) : e.id; } },
    { header: c("before"), value: (e) => e.before ?? "" },
    { header: c("after"), value: (e) => e.after ?? "" },
    { header: c("amount"), value: (e) => e.amount, type: "number" },
    { header: c("reason"), value: (e) => e.reason ?? "" },
    { header: c("by"), value: (e) => tx(e.by) },
  ];
  const csvBtn = (label: string, file: string, columns: CsvColumn<never>[] | CsvColumn<Invoice>[] | CsvColumn<Log>[], data: () => unknown[]) =>
    <CsvExportButton variant="default" className={pageAction(false)} label={label} filename={file} columns={columns as CsvColumn<unknown>[]} data={data} />;

  const result = () => (
    <>
      <StepHeading title={t("s4Title")} lead={t("s4Lead")} actions={csvBtn(t("common:actions.exportLog"), `firm-billing-log-${D.MONTH}.csv`, logCols, () => log.slice().reverse())} />
      <KpiTiles items={[
        { label: t("k.approved"), value: <span data-kpi="approved">{K.approved}</span>, state: { done: K.approved, total: INV.length } },
        { label: t("k.held"), value: K.held, state: { done: 0, total: 0, attention: K.held } },
        { label: t("k.revenueMonth"), value: tileMoney(K.revenueMonth), delta: revDelta() },
        { label: t("k.unbilled"), value: hrs(K.unbilled), state: unbilledState },
      ]} />
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <div className="card"><h3>{t("rulesTitle")}</h3><ul className="rai">{arr("rules").map((s) => <li key={s}>{s}</li>)}</ul></div>
      <StepActions />
    </>
  );

  const labels = arr("steps");
  const steps = [overview, time, run, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="fb"><ModulePage title={t("appName")} helpTo="/firm-billing/help/" steps={steps} /></div>;
}

/** Waits for the admin's saved packages (the fixed fees) before showing the screen. */
function WithAdmin({ dto }: { dto: BillingDto }) {
  const admin = useAdminDecisions();
  return admin ? <Billing dto={dto} admin={admin} /> : null;
}

export default function FirmBilling() {
  return moduleRoutes("firm-billing", <ApiScreen load={api.firmBilling.get}>{(dto) => <WithAdmin dto={dto} />}</ApiScreen>);
}
