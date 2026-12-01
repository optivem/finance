import { Fragment, useState } from "react";
import { formatInt, formatMoney } from "@/lib/format";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { GroupDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { LOW_CONF, MIN_REASON, SUBS, USER, type CoId, type SubId } from "./data";
import {
  IS_ROWS, bindData, company, currencyOf, fixKey, flows, groupView, isOf, kpis, pairs, pkgKey, pkgLines, ratesOf,
  reasonError, statusOf, unmapped, type Dec, type LogRow, type Pair, type PkgStatus,
} from "./logic";
import { cellKey, cellOf, isMapped, resolve, useMappingBook, type Book } from "@/lib/mapping";
import type { MappingHubData } from "@/lib/contracts";
import { MappingUsed } from "@/module-template/MappingUsed";
import { SUBS as SUB_IDS } from "./data";
import "./style.css";

/** The package data with every subsidiary account's line as the hub maps it (a removed or unknown mapping = no line). */
function withHub(d: GroupDto["data"], book: Book): GroupDto["data"] {
  const chart = (book.data as unknown as MappingHubData).GROUP_CHART ?? {};
  const lineOf = Object.fromEntries(Object.entries(chart).map(([line, th]) => [th.code, line]));
  const ACCOUNTS = { ...d.ACCOUNTS };
  for (const s of SUB_IDS) {
    ACCOUNTS[s] = d.ACCOUNTS[s].map((a) => {
      const c = cellOf(book, cellKey(`g-${s}`, "group", "account", a.code));
      return { ...a, line: isMapped(c) && c!.dir !== "in" ? lineOf[c!.theirs[0].code] ?? "unmapped" : "unmapped" };
    });
  }
  return { ...d, ACCOUNTS };
}

const NS = "group-reporting"; // i18n namespace (the same literal is passed to useTranslation, which the key check reads)
/** Lines of the group chart that are not in the financial statements' line labels. */
const OWN_LINES = new Set(["icRec", "icPay"]);

function GroupReporting({ dto }: { dto: GroupDto }) {
  // #109: each local account's group line comes from the code mapping hub (its column "group chart"); not loaded yet = the package's own.
  const book = useMappingBook();
  bindData(book ? withHub(dto.data, book) : dto.data);
  const { t } = useTranslation("group-reporting");
  const { locale, tx } = useTx();
  const { decisions: decs, log, decide: put, undo: drop } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.groupReporting.save });
  const [cur, setCur] = useState<SubId>("rs");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState<{ len: number; min: number } | null>(null);

  const nf = (n: number, d = 0) => (d ? formatMoney(n, locale) : formatInt(n, locale));
  const money = (n: number, ccy: string, d = 0) => t("money", { cur: ccy, v: nf(n, d) });
  const eur0 = (n: number) => money(n, "EUR");
  const eur2 = (n: number) => money(n, "EUR", 2);
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* old browser: show codes */ }
  const countryName = (id: CoId) => names?.of(company(id).country) ?? company(id).country;
  const coName = (id: CoId) => tx(company(id).name);
  /** Account names are shown as-is in the country's language; Serbian ones follow the script of the display. */
  const accName = (id: CoId, s: string) => (id === "rs" ? tx(s) : s);
  const lineLabel = (id: string) => (OWN_LINES.has(id) ? t(`lines.${id}`) : t(`financial-statements:lines.${id}`));
  const enLine = (id: string) => (OWN_LINES.has(id) ? i18n.getFixedT("en", NS)(`lines.${id}`) : i18n.getFixedT("en", "financial-statements")(`lines.${id}`));
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const K = kpis(decs);
  const P = pairs();
  const now = () => new Date();

  // ---- Decisions (each one goes to the decision log) ----
  const setStatus = (s: SubId, to: PkgStatus) => {
    const from = statusOf(decs, s), id = pkgKey(s);
    const entry = (): LogRow => ({ at: now(), id, action: to === "draft" || (from === "sent" && to === "reviewed") ? "undone" : to, before: from, after: to });
    if (to === "draft") drop(id, entry); else put(id, { action: to }, entry);
  };
  const acceptFix = (p: string) => put(fixKey(p), { action: "accepted" }, (prev) => ({ at: now(), id: fixKey(p), action: "accepted", before: prev?.action ?? "open", after: "accepted" }));
  const rejectFix = (p: string, text: string) => put(fixKey(p), { action: "rejected", text }, (prev) => ({ at: now(), id: fixKey(p), action: "rejected", before: prev?.action ?? "open", after: "rejected", text }));
  const undoFix = (p: string) => drop(fixKey(p), (prev) => ({ at: now(), id: fixKey(p), action: "undone", before: prev?.action ?? "open", after: "open" }));

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kSent"), value: `${K.sent} / ${K.subs}`, tone: "good" },
      { label: t("kCleared"), value: `${K.cleared} / ${K.pairs}`, tone: "ai" },
      { label: t("kOpen"), value: eur0(K.openEur), tone: "warn" },
    ]} />
  );
  const statusTag = (s: PkgStatus) => <span className={`tag ${s === "sent" ? "approved" : s === "reviewed" ? "prog" : "warn"}`}>{t(`status.${s}`)}</span>;

  const ratesCard = () => (
    <details className="panel gr-rates" data-rates>
      <summary>{t("ratesTitle")}</summary>
      <div className="gr-pad">
        <p className="muted small">{t("ratesLead")}</p>
        <div className="gr-scroll" role="region" aria-label={t("ratesTitle")} tabIndex={0}>
          <table className="gr-t gr-t-rates">
            <thead><tr><th scope="col">{t("cols.company")}</th><th scope="col">{t("cols.currency")}</th><th scope="col" className="num">{t("cols.closing")}</th><th scope="col" className="num">{t("cols.average")}</th></tr></thead>
            <tbody>
              {dto.data.COMPANIES.map((c) => {
                const r = ratesOf(c.id), ccy = currencyOf(c.id);
                return (
                  <tr key={c.id}>
                    <th scope="row">{coName(c.id)}<span className="muted small gr-country"> {countryName(c.id)}</span></th>
                    <td>{ccy}</td>
                    <td className="num">{ccy === "EUR" ? "–" : nf(r.closing, 2)}</td>
                    <td className="num">{ccy === "EUR" ? "–" : nf(r.average, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">{t("ratesNote")}</p>
      </div>
    </details>
  );

  // ---- Step 1: reporting packages ----
  const pkgTable = (id: CoId) => {
    const lines = pkgLines(id), ccy = currencyOf(id);
    const section = (kind: "pl" | "bs") => (
      <>
        <tr className="gr-head"><th scope="rowgroup" colSpan={5}><span>{t(`section.${kind}`)}</span></th></tr>
        {lines.filter((l) => l.acc.kind === kind).map((l) => (
          <tr key={l.acc.code} data-acc={l.acc.code} className={l.acc.ic ? "gr-ic" : undefined}>
            <th scope="row"><span className="mono">{l.acc.code}</span> {accName(id, l.acc.name)}{l.acc.ic && <span className="tag gr-ictag">{t("icTag", { co: company(l.acc.ic).country })}</span>}</th>
            <td>{lineLabel(l.acc.line)}</td>
            <td className="num">{nf(l.acc.amount)}</td>
            <td className="num">{ccy === "EUR" ? "–" : nf(l.rate, 2)}</td>
            <td className="num">{nf(l.eur)}</td>
          </tr>
        ))}
      </>
    );
    const is = isOf(id);
    return (
      <div className="gr-scroll" role="region" aria-label={t("pkgTable", { co: coName(id) })} tabIndex={0}>
        <table className="gr-t" data-pkg={id}>
          <thead>
            <tr>
              <th scope="col">{t("cols.account")}</th>
              <th scope="col">{t("cols.groupLine")}</th>
              <th scope="col" className="num">{t("cols.local", { cur: ccy })}</th>
              <th scope="col" className="num">{t("cols.rate")}</th>
              <th scope="col" className="num">{t("cols.eur")}</th>
            </tr>
          </thead>
          <tbody>
            {section("pl")}
            <tr className="gr-total" data-row="net"><th scope="row" colSpan={4}>{t("netRow")}</th><td className="num">{nf(is.get("net") ?? 0)}</td></tr>
            {section("bs")}
          </tbody>
        </table>
      </div>
    );
  };

  // The CSV is always English, whatever the display language: one row per account of the package.
  const pkgCsv = (id: SubId) => () => {
    const ccy = currencyOf(id);
    const out: (string | number)[][] = [["company", "country", "currency", "status", "section", "local_account", "local_account_name", "group_line", "intercompany_partner", "amount_local", "rate_type", "rate_per_eur", "amount_eur"]];
    for (const l of pkgLines(id)) out.push([
      company(id).name, company(id).country, ccy, statusOf(decs, id), l.acc.kind === "pl" ? "income statement" : "balance", l.acc.code, l.acc.name,
      enLine(l.acc.line), l.acc.ic ? company(l.acc.ic).name : "", l.acc.amount, l.rateType, l.rate, l.eur.toFixed(2),
    ]);
    return out;
  };

  const packagesStep = () => {
    const st = statusOf(decs, cur), miss = unmapped(cur), n = dto.data.ACCOUNTS[cur].length;
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        {kpiTiles()}
        <div className="gr-subs" role="group" aria-label={t("subsLabel")}>
          {SUBS.map((s) => (
            <button key={s} type="button" className={`gr-sub-btn ${cur === s ? "on" : ""}`} aria-pressed={cur === s} data-sub={s} onClick={() => { setCur(s); }}>
              <strong>{coName(s)}</strong>
              <span className="small muted">{countryName(s)} · {currencyOf(s)}</span>
              {statusTag(statusOf(decs, s))}
            </button>
          ))}
        </div>
        {ratesCard()}
        <div className="card" data-package={cur}>
          <h3>{t("pkgTitle", { co: coName(cur) })}</h3>
          <p className="muted small">{t("pkgLead", { country: countryName(cur), city: tx(company(cur).city), cur: currencyOf(cur), chart: t(`chart.${cur}`) })}</p>
          <p className="gr-status">{t("statusLabel")}: {statusTag(st)}</p>
          <p className={`gr-check ${miss.length ? "bad" : "ok"}`} role="status">
            <span aria-hidden="true">{miss.length ? "✗" : "✓"}</span>{" "}
            {miss.length ? t("mapMissing", { n: miss.length, total: n }) : t("mapOk", { total: n })}
          </p>
          {book && (
            <MappingUsed target={t("common:mapping.target.group")} client={coName(cur)} nameOf={(_f, th) => th.name}
              fields={dto.data.ACCOUNTS[cur].map((a) => resolve(book, `g-${cur}`, "group", "account", a.code, cur === "rs" ? a.name : undefined))} />
          )}
          {pkgTable(cur)}
          <p className="muted small">{t("pkgNote")}</p>
          <div className="ai-btns gr-actions">
            {st === "draft" && <Button variant="ok" data-review={cur} disabled={miss.length > 0} onClick={() => setStatus(cur, "reviewed")}>{t("markReviewed")}</Button>}
            {st === "reviewed" && (
              <>
                <Button variant="ok" data-send={cur} onClick={() => setStatus(cur, "sent")}>{t("sendParent")}</Button>
                <Button variant="link" data-undo-pkg={cur} onClick={() => setStatus(cur, "draft")}>{t("common:template.undo")}</Button>
              </>
            )}
            {st === "sent" && <Button variant="link" data-undo-pkg={cur} onClick={() => setStatus(cur, "reviewed")}>{t("common:template.undo")}</Button>}
          </div>
          <p className="small muted gr-sim">{t("sendSim")}</p>
        </div>
        <div className="card">
          <h3>{t("exportTitle")}</h3>
          <p className="muted small">{t("exportLead", { co: coName(cur) })}</p>
          <CsvExportButton label={t("csvPkg")} filename={`group-package-${cur}-2026-11.csv`} rows={pkgCsv(cur)} />
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: intercompany matching ----
  const side = (id: CoId, local: number, eur: number, k: "rec" | "pay") => (
    <div className="gr-side">
      <span className="small muted">{t(`side.${k}`, { co: coName(id) })}</span>
      <strong>{eur2(eur)}</strong>
      {currencyOf(id) !== "EUR" && <span className="small muted">{money(local, currencyOf(id))} · {t("atClosing")}</span>}
    </div>
  );
  const pairCard = (p: Pair) => {
    const d = decs[fixKey(p.id)], low = (p.conf ?? 100) < LOW_CONF, isRej = rejecting === p.id;
    const head = `${coName(p.creditor)} → ${coName(p.debtor)}`;
    return (
      <article key={p.id} className={`ai gr-pair ${p.state === "matched" || d?.action === "accepted" ? "approved" : ""} ${low ? "flag" : ""}`} data-pair={p.id} data-state={p.state}>
        <div className="ai-kind">{t(`what.${p.what}`)} · {p.state === "matched"
          ? <span className="tag approved">{t("matched")}</span>
          : <span className={`tag ${d?.action === "accepted" ? "approved" : d?.action === "rejected" ? "rejected" : "warn"}`}>{t(`fix.${d?.action ?? "open"}`)}</span>}
        </div>
        <div className="ai-line"><strong>{head}</strong></div>
        <div className="gr-sides">
          {side(p.creditor, p.recLocal, p.rec, "rec")}
          {side(p.debtor, p.payLocal, p.pay, "pay")}
          <div className="gr-side">
            <span className="small muted">{t("diffLabel")}</span>
            <strong className={p.state === "matched" ? "gr-ok" : "gr-bad"}>{eur2(p.diff)}</strong>
            <span className="small muted">{t("tolerance", { v: eur0(dto.data.TOLERANCE_EUR) })}</span>
          </div>
        </div>
        {p.state === "diff" && p.cause && (
          <div className="ai-row gr-ai">
            <div className="ai-main">
              <p className="small"><b>{t("causeLabel")}:</b> <span className="tag prog">{t(`causes.${p.cause}`)}</span></p>
              <p className="small"><b>{t("basisLabel")}:</b> {t(`cause.${p.id}.why`)}</p>
              <p className="small"><b>{t("fixLabel")}:</b> {t(`cause.${p.id}.fix`)}</p>
              {low && <p className="why small"><span aria-hidden="true">▼</span> {t("lowFlag")}</p>}
              {d?.action === "rejected" && d.text && <p className="small"><b>{t("reasonLabel")}:</b> {d.text}</p>}
              {isRej && (
                <div className="gr-rej">
                  <label htmlFor={`rej-${p.id}`} className="gr-l">{t("reasonLabel")}</label>
                  <textarea id={`rej-${p.id}`} className="gr-ta" rows={3} value={reason} data-reason={p.id}
                    aria-invalid={!!reasonErr} aria-describedby={reasonErr ? `rej-err-${p.id}` : undefined}
                    onChange={(e) => { setReason(e.target.value); setReasonErr(null); }} autoFocus />
                  {reasonErr && <p id={`rej-err-${p.id}`} className="why small" role="alert">{t("reasonErr", { len: reasonErr.len, min: reasonErr.min })}</p>}
                  <div className="ai-btns">
                    <Button variant="no" data-reject-save={p.id} onClick={() => {
                      const err = reasonError(reason, MIN_REASON);
                      if (err) { setReasonErr(err); return; }
                      rejectFix(p.id, reason.trim()); setRejecting(null); setReason("");
                    }}>{t("rejectSave")}</Button>
                    <Button variant="ghost" onClick={() => { setRejecting(null); setReason(""); setReasonErr(null); }}>{t("common:template.cancel")}</Button>
                  </div>
                </div>
              )}
            </div>
            <div className="ai-side">
              <ConfidenceChip value={p.conf ?? 0} />
              <ConfidenceMeter value={p.conf ?? 0} label={t("causeBy")} />
              {!isRej && (
                <div className="ai-btns">
                  {d ? <Button variant="link" data-undo={p.id} onClick={() => undoFix(p.id)}>{t("common:template.undo")}</Button> : (
                    <>
                      <Button variant="ok" data-accept={p.id} onClick={() => acceptFix(p.id)}>{t("acceptFix")}</Button>
                      <Button variant="no" data-reject={p.id} onClick={() => { setRejecting(p.id); setReason(""); setReasonErr(null); }}>{t("common:template.reject")}</Button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  const icStep = () => {
    const open = P.filter((p) => p.state === "diff" && !decs[fixKey(p.id)]).length;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {kpiTiles()}
        {open === 0 && <div className="done-card" role="status"><h3>{t("allClear")}</h3><p>{t("allClearText")}</p></div>}
        <div className="ai-list">{P.map(pairCard)}</div>
        <p className="small muted gr-sim">{t("fixSim")}</p>
        <StepActions />
      </>
    );
  };

  // ---- Step 3: group view (simplified consolidation) ----
  const groupCsv = () => {
    const g = groupView(), en = i18n.getFixedT("en", "financial-statements");
    const out: (string | number)[][] = [["line", ...g.cols.map((c) => `${company(c).country}_eur`), "eliminations_eur", "group_eur"]];
    for (const row of IS_ROWS) {
      if (row.type === "head") continue;
      out.push([en(`lines.${row.id}`), ...g.cols.map((c) => (g.is[c].get(row.id) ?? 0).toFixed(2)), (g.elim.get(row.id) ?? 0).toFixed(2), (g.total.get(row.id) ?? 0).toFixed(2)]);
    }
    out.push([en("lines.cash"), ...g.cols.map((c) => g.cash[c].toFixed(2)), "0.00", g.cashTotal.toFixed(2)]);
    return out;
  };

  const groupStep = () => {
    const g = groupView(), F = flows();
    const notSent = SUBS.filter((s) => statusOf(decs, s) !== "sent");
    const cell = (n: number, cls = "") => <td className={`num ${cls}`}>{nf(n)}</td>;
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kRevenue"), value: eur0(g.total.get("incT") ?? 0), tone: "good" },
          { label: t("kResult"), value: eur0(g.total.get("net") ?? 0), tone: "ai" },
          { label: t("kCash"), value: eur0(g.cashTotal), tone: "good" },
        ]} />
        <div className="guard gr-simplified" data-simplified>
          <strong>{t("simpTitle")}</strong>
          <ul className="rai">{arr("simp").map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        {notSent.length > 0 && (
          <p className="gr-check bad" role="status" data-draft-warning>
            <span aria-hidden="true">!</span> {t("draftWarn", { list: notSent.map(coName).join(", ") })}
          </p>
        )}
        <div className="card">
          <h3>{t("gvTitle")}</h3>
          <p className="muted small">{t("gvLead")}</p>
          <div className="gr-scroll" role="region" aria-label={t("gvTitle")} tabIndex={0}>
            <table className="gr-t gr-gv" data-group>
              <thead>
                <tr>
                  <th scope="col">{t("cols.line")}</th>
                  {g.cols.map((c) => (
                    <th key={c} scope="col" className="num" title={company(c).name}>
                      {company(c).country}
                      {c !== "at" && <span className={`gr-dot ${statusOf(decs, c as SubId)}`} title={t(`status.${statusOf(decs, c as SubId)}`)} aria-label={t(`status.${statusOf(decs, c as SubId)}`)} />}
                    </th>
                  ))}
                  <th scope="col" className="num">{t("cols.elim")}</th>
                  <th scope="col" className="num">{t("cols.group")}</th>
                </tr>
              </thead>
              <tbody>
                {IS_ROWS.map((row) => {
                  if (row.type === "head") return <tr key={row.id} className="gr-head"><th scope="rowgroup" colSpan={g.cols.length + 3}><span>{lineLabel(row.id)}</span></th></tr>;
                  const e = g.elim.get(row.id) ?? 0;
                  return (
                    <tr key={row.id} className={row.type === "line" ? "" : `gr-${row.type}`} data-row={row.id}>
                      <th scope="row">{lineLabel(row.id)}</th>
                      {g.cols.map((c) => <Fragment key={c}>{cell(g.is[c].get(row.id) ?? 0)}</Fragment>)}
                      {cell(e, e ? "gr-elim" : "")}
                      {cell(g.total.get(row.id) ?? 0, "gr-grp")}
                    </tr>
                  );
                })}
                <tr className="gr-head"><th scope="rowgroup" colSpan={g.cols.length + 3}><span>{t("section.bs")}</span></th></tr>
                <tr data-row="cash">
                  <th scope="row">{lineLabel("cash")}</th>
                  {g.cols.map((c) => <Fragment key={c}>{cell(g.cash[c])}</Fragment>)}
                  {cell(0)}
                  {cell(g.cashTotal, "gr-grp")}
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="gr-legend small muted">
            {g.cols.map((c) => <li key={c}><b>{company(c).country}</b> {coName(c)} · {countryName(c)}{c === "at" ? ` · ${t("parent")}` : ` · ${t(`status.${statusOf(decs, c as SubId)}`)}`}</li>)}
          </ul>
          <p className="muted small">{t("gvNote")}</p>
        </div>
        <div className="card">
          <h3>{t("elimTitle")}</h3>
          <p className="muted small">{t("elimLead")}</p>
          <ul className="gr-flows">
            {F.filter((f) => f.sales || f.costs).map((f) => {
              const fix = decs[fixKey(f.pair)]?.action, missing = !f.costs;
              return (
                <li key={f.pair} data-flow={f.pair}>
                  <strong>{coName(f.seller)} → {coName(f.buyer)}</strong>
                  <dl className="gr-dl">
                    <div><dt>{t("flow.sales")}</dt><dd>{eur2(-f.sales || 0)}</dd></div>
                    <div><dt>{t("flow.costs")}</dt><dd>{eur2(-f.costs || 0)}</dd></div>
                    <div><dt>{t("flow.diff")}</dt><dd>{eur2(f.diff)}</dd></div>
                  </dl>
                  <p className="small muted">
                    {missing ? t(fix === "accepted" ? "flow.missingFixed" : "flow.missing") : f.diff ? t("flow.rates") : t("flow.equal")}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="card">
          <h3>{t("exportTitle")}</h3>
          <p className="muted small">{t("exportGroupLead")}</p>
          <div className="gr-exports">
            <CsvExportButton label={t("csvGroup")} filename="group-view-2026-11.csv" rows={groupCsv} />
            <CsvExportButton label={t("csvPkgOf", { co: coName(cur) })} filename={`group-package-${cur}-2026-11.csv`} rows={pkgCsv(cur)} />
          </div>
        </div>
        <AuditLog rows={auditRows()} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <StepActions />
      </>
    );
  };

  // ---- Decision log ----
  const subjectOf = (id: string) => {
    if (id.startsWith("pkg.")) { const s = id.slice(4) as SubId; return { title: coName(s), subject: t("pkgWord") }; }
    const p = P.find((x) => fixKey(x.id) === id);
    return p ? { title: `${coName(p.creditor)} → ${coName(p.debtor)}`, subject: t("fixWord") } : { title: id, subject: "" };
  };
  const word = (id: string, s?: string) => (id.startsWith("pkg.") ? t(`status.${s ?? "draft"}`) : t(`fix.${s ?? "open"}`));
  const auditRows = (): AuditRow[] => log.map((e, n) => ({
    key: String(n),
    time: new Date(e.at).toLocaleTimeString(locale, { hour12: false }),
    action: e.action,
    actionLabel: t(`audit.${e.action}`),
    tone: e.action === "rejected" ? "rejected" : e.action === "undone" ? "warn" : "approved",
    ...subjectOf(e.id),
    by: tx(USER),
    change: `${word(e.id, e.before)} → ${word(e.id, e.after)}`,
    reason: e.text,
  }));

  const labels = arr("steps");
  const steps = [packagesStep, icStep, groupStep].map((render, n) => ({ label: labels[n], render }));
  return <div className="gr"><ModulePage title={t("appName")} helpTo="/group-reporting/help/" steps={steps} /></div>;
}

export default function GroupReportingScreen() {
  return moduleRoutes("group-reporting", <ApiScreen load={api.groupReporting.get}>{(dto) => <GroupReporting dto={dto} />}</ApiScreen>);
}
