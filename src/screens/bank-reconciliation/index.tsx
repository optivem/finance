import type { CSSProperties } from "react";
import { FIRST_VISIT } from "@/lib/demoVisit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { BalanceStrip, MatchRow, MatchTabs } from "@/module-template/MatchRow";
import { useQueueDecisions } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { DataAsOf } from "@/module-template/DataAsOf";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CardTop, ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { pageAction } from "@/module-template/DecisionButtons";
import { formatDate, formatDuration, formatInt, formatMoney, formatPct, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { AllClear, BulkBar, changeText, DecisionButtons, Privacy, RoleSelect, sysRow, sysText } from "@/screens/supplier-invoices/queue/parts";
import { reason as reasonOf, useRole } from "@/screens/supplier-invoices/queue/roles";
import { q } from "@/screens/supplier-invoices/queue/text";
import { queueRules } from "@/screens/supplier-invoices/queue/entries";
import { api } from "@/lib/api";
import type { BankDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { AiItem, AutoMatch, Manual, StatementRow } from "./data";
import { balance, dueOf, isoDay, textKey, timeSaved, toggled, withSeed } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const Q_NOUN: [string, string, string] = ["match", "matches", "uparivanja"];

function Tracker({ dto }: { dto: BankDto }) {
  const { AI, AI_LOW, AI_TEST, AUTO, BANK_PREVIEW, CLIENT_ROWS, ERP_PREVIEW, IMPACT, MANUAL, OPENING, POSTING, POST_FIELDS, SHEET, STATEMENT_TX } = dto.data;
  const { t } = useTranslation("bank-reconciliation");
  const { lang, locale, tx } = useTx();
  const [openPost, setOpenPost] = useState<Set<string>>(new Set());
  const [beforeOpen, setBeforeOpen] = useState(false);
  const [view, setView] = useState<"toMatch" | "confirmed" | "rules" | "manual">("toMatch");
  const role = useRole();
  const Q = useQueueDecisions({ saved: dto.state, save: api.bankReconciliation.save }, AI, queueRules<AiItem>({ rsd: (a) => a.amount, label: (a) => a.payer }));
  const { items, decisions, log, counts: c } = Q;

  const money = (n: number) => formatMoney(n, locale);
  const day = (s: string) => formatDate(isoDay(s), locale, { year: false });
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const reasonText = (why: "role" | "limit") => reasonOf(role, why, lang);
  const rsd = (n: number) => `${money(n)} RSD`;
  // One-tap confirm (#117): the row leaves "To match"; focus goes to the next open row, else to the tab it moved to.
  const decideRow = (id: string, action: "approved" | "rejected" | "undone") => {
    Q.decide(id, action);
    requestAnimationFrame(() => {
      const next = document.querySelector<HTMLElement>(`.mr-list [data-match]:not([data-match="${id}"]) .ai-btns .ok`);
      (next ?? document.querySelector<HTMLElement>(".mr-tabs button.on"))?.focus();
    });
  };
  // Balance strip (#117): statement vs books (bank account 2410). The books hold the rule matches and the confirmed suggestions.
  const tabCount = {
    toMatch: c.pending, confirmed: c.approved, rules: AUTO.length, manual: c.rejected + MANUAL.length,
  };
  const balanceItems = () => {
    const { stmt, books, diff, open: n } = balance(OPENING, AUTO, items, MANUAL, decisions, c);
    return [
      { key: "stmt", label: t("bal.stmt"), value: rsd(stmt) },
      { key: "books", label: t("bal.books"), value: rsd(books) },
      { key: "diff", label: t("bal.diff"), value: rsd(diff), note: diff ? t("bal.open", { n }) : t("bal.zero"), tone: diff ? "warn" as const : "ok" as const },
    ];
  };
  const togglePost = (id: string) => setOpenPost((s) => toggled(s, id));

  // ---- Step 0: clients ----
  const overview = ({ go }: StepNav) => {
    const N = (k: string) => t(`need.${k}`);
    const stories = t("need.stories", { returnObjects: true }) as { s: string; g: string; w: string; t: string }[];
    const openActive = c.pending + c.rejected + MANUAL.length;
    const openOf = (x: (typeof CLIENT_ROWS)[number]) => (x.active ? openActive : x.open ?? 0);
    const fmtD = (x: { d: number; m: number }) => formatDate(dueOf(x), locale, { year: false });
    const openN = CLIENT_ROWS.reduce((n, x) => n + openOf(x), 0);
    const k = (h: string) => t(`cCols.${h}`);
    const shCols = arr("shCols");
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename="bank-statements-2026-11-30.csv" columns={clientCols(openOf)} data={CLIENT_ROWS} />} />
        <details className="card panel q-panel" open={FIRST_VISIT}>
          <summary>{N("title")}</summary>
          <div>
            <h3 className="sh">{N("needLabel")}</h3><p>{N("need")}</p>
            <h3 className="sh">{N("storiesLabel")}</h3>
            <ol className="stories">
              {stories.map((s, i) => (
                <li key={i}><p>{s.s}</p><dl className="gwt"><dt>{N("gL")}</dt><dd>{s.g}</dd><dt>{N("wL")}</dt><dd>{s.w}</dd><dt>{N("tL")}</dt><dd>{s.t}</dd></dl></li>
              ))}
            </ol>
            <h3 className="sh">{N("ioLabel")}</h3>
            <div className="grid2 io">
              <div><strong>{N("inLabel")}</strong><ul>{arr("need.inputs").map((x) => <li key={x}>{x}</li>)}</ul></div>
              <div><strong>{N("outLabel")}</strong><ul>{arr("need.outputs").map((x) => <li key={x}>{x}</li>)}</ul></div>
            </div>
            <h3 className="sh">{N("layoutLabel")}</h3>
            <div className="tscroll">
              <table className="q-fields">
                <thead><tr><th>{N("cols.field")}</th><th>{N("cols.type")}</th><th>{N("cols.example")}</th></tr></thead>
                <tbody>{POST_FIELDS.map(([f, ty, ex]) => <tr key={f}><td className="mono">{f}</td><td>{ty}</td><td className="mono">{ex}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="muted small">{N("excel")}</p>
          </div>
        </details>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: CLIENT_ROWS.length }, { label: t("kStatements"), value: CLIENT_ROWS.filter((x) => x.tx).length },
          { label: t("kOpen"), value: openN, state: { done: openN ? 0 : 1, total: 1, attention: openN } }, { label: t("kDue"), value: fmtD(CLIENT_ROWS[0]) },
        ]} />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button className={pageAction(true)} onClick={() => go(1)}>{t("openBtn")}</Button>} />
          <StackTable
            search defaultSort={{ col: 6, dir: "asc" }}
            columns={[
              { label: k("client"), role: "party", sortable: "text" }, { label: k("bank"), sortable: "text" }, { label: k("stmt"), sortable: "text" }, { label: k("tx"), className: "num", sortable: "number" }, { label: k("status"), role: "status", sortable: "text" },
              { label: k("open"), className: "num", sortable: "number" }, { label: k("due"), role: "date", sortable: "date" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENT_ROWS.map((x) => {
              const cls = x.status === "done" ? "approved" : x.status === "waiting" ? "rejected" : "";
              return {
                key: x.client,
                values: [tx(clientById(x.client).name), tx(x.bank), x.stmt, x.tx || null, t(`st.${x.status}`), x.tx ? openOf(x) : null, dueOf(x)],
                cells: [
                  <strong>{tx(clientById(x.client).name)}</strong>, tx(x.bank), <span className="mono">{x.stmt}</span>, x.tx ? formatInt(x.tx, locale) : "—", <span className={`tag ${cls}`}>{t(`st.${x.status}`)}</span>,
                  x.tx ? formatInt(openOf(x), locale) : "—", fmtD(x), x.active ? <Button variant="mini" onClick={() => go(1)}>{t("common:actions.open")}</Button> : null,
                ],
              };
            })}
          />
        </div>
        <div className="actions before-actions">
          <Button aria-expanded={beforeOpen} aria-controls="beforeCard" onClick={() => setBeforeOpen(!beforeOpen)}>{t(beforeOpen ? "beforeHide" : "beforeShow")}</Button>
        </div>
        {beforeOpen && (
          <div className="card" id="beforeCard">
            <h3>{t("beforeTitle")}</h3>
            <p className="muted small">{t("beforeLead")}</p>
            <div className="sheet-wrap">
              <table className="sheet">
                <thead>
                  <tr><th></th>{"ABCDEF".split("").map((x) => <th key={x}>{x}</th>)}</tr>
                  <tr><th>1</th>{shCols.map((h) => <th key={h} className="hd">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {SHEET.map((r, i) => (
                    <tr key={i} className={r.hot ? "hot" : ""}>
                      <th>{i + 2}</th><td>{day(r.date)}</td><td>{tx(r.payer)}</td><td className="num">{money(r.amount)}</td><td>{r.inv}</td><td className="tick">{r.tick ? "✓" : ""}</td><td className="note">{r.note ? t(`data.sheet.${i}`) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="per-month warnline">{t("beforeTime")}</p>
          </div>
        )}
      </>
    );
  };

  // ---- Step 1: import ----
  const importStep = () => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={<>
        <CsvExportButton variant="default" className={pageAction(false)} label={t("exportBank")} filename="bank-statement-214.csv" columns={bankCols} data={BANK_PREVIEW} />
        <CsvExportButton variant="default" className={pageAction(false)} label={t("exportErp")} filename="open-items-2026-11-30.csv" columns={erpCols} data={ERP_PREVIEW} />
      </>} />
      <DataAsOf sources={["bank"]} />
      <div className="grid2">
        <div className="card">
          <div className="card-head"><span className="badge">{t("bankBadge")}</span><h3 className="as-h2">{t("bankTitle")}</h3><p className="muted">{t("bankMeta")}</p></div>
          <StackTable
            search defaultSort={{ col: 0, dir: "asc" }}
            columns={[{ label: t("cols.date"), role: "date", sortable: "date" }, { label: t("cols.payer"), role: "party", sortable: "text" }, { label: t("cols.ref"), sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }]}
            rows={BANK_PREVIEW.map((r, i) => ({ key: String(i), values: [isoDay(r.date), tx(r.payer), r.ref, r.amount], cells: [day(r.date), tx(r.payer), r.ref, money(r.amount)] }))}
          />
        </div>
        <div className="card">
          <div className="card-head"><span className="badge erp">{t("erpBadge")}</span><h3 className="as-h2">{t("erpTitle")}</h3><p className="muted">{t("erpMeta")}</p></div>
          <StackTable
            search defaultSort={{ col: 4, dir: "asc" }}
            columns={[{ label: t("cols.doc"), sortable: "text" }, { label: t("cols.customer"), role: "party", sortable: "text" }, { label: t("cols.invoice"), sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }, { label: t("cols.due"), role: "date", sortable: "date" }]}
            rows={ERP_PREVIEW.map((r) => ({ key: r.doc, values: [r.doc, tx(r.customer), r.invoice, r.amount, isoDay(r.due)], cells: [<span className="mono">{r.doc}</span>, tx(r.customer), r.invoice, money(r.amount), day(r.due)] }))}
          />
        </div>
      </div>
      <Actions back={0} next={2} nextLabel={t("runBtn")} filled />
    </>
  );

  // ---- Step 2: automatic matches ----
  const autoStep = () => {
    const shown = 10;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename="rule-matches-214.csv" columns={autoCols} data={AUTO} />} />
        <BalanceStrip label={t("bal.label")} items={balanceItems()} />
        <KpiTiles items={[
          { label: t("kTx"), value: STATEMENT_TX }, { label: t("kAuto"), value: AUTO.length, state: { done: AUTO.length, total: AUTO.length } },
          { label: t("kAi"), value: items.length, state: { done: c.approved + c.rejected, total: items.length } }, { label: t("kManual"), value: MANUAL.length, state: { done: 0, total: MANUAL.length, attention: MANUAL.length } },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules"><li>{t("rule1")}</li><li>{t("rule2")}</li><li>{t("rule3")}</li></ol>
        </div>
        <div className="card">
          <StackTable
            search
            columns={[{ label: t("cols.payer"), role: "party", sortable: "text" }, { label: t("cols.ref"), sortable: "text" }, { label: t("cols.invoice"), sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }, { label: t("cols.rule"), role: "status", sortable: "number" }]}
            rows={AUTO.slice(0, shown).map((r, i) => ({ key: String(i), values: [tx(r.payer), r.ref, r.invoice, r.amount, r.rule], search: r.doc, cells: [tx(r.payer), <span className="mono">{r.ref}</span>, r.invoice, money(r.amount), <span className="tag approved">#{r.rule}</span>] }))}
          />
          <p className="muted small">{t("shownOf", { a: shown, b: AUTO.length })}</p>
        </div>
        <Actions back={1} next={3} filled />
      </>
    );
  };

  // Audit rows (#133: `recordId` feeds each match row's History disclosure).
  const auditRows = () => log.map((e, n): AuditRow => {
    if (e.kind !== "decision") return sysRow(e, lang, String(n));
    const a = items.find((x) => x.id === e.id)!;
    return {
      key: String(n), recordId: e.id, time: formatTime(e.at, locale, true),
      action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : e.action === "approved" ? "approved" : "rejected",
      title: t(`data.ai.${textKey(a.id)}.kind`), subject: `${tx(a.payer)}, ${money(a.amount)} RSD`, by: t("auditUser"),
      change: changeText(e.before, e.after, lang), badge: e.bulk ? q(lang, "bulk") : undefined,
    };
  });

  // ---- Step 3: AI suggestions + review ----
  const aiStep = ({ go }: StepNav) => {
    const A = (k: string) => t(`ai.${k}`);
    const pct = (n: number) => formatPct((n / AI_TEST.cases) * 100, locale, 1);
    const labels = { approve: t("common:actions.approve"), reject: t("common:template.reject"), undo: t("common:template.undo"), approved: t("common:status.approved"), rejected: t("common:status.rejected") };
    const history = auditRows();
    const addSample = () => Q.addSample((id, n) => ({ id, conf: 88, payer: "Papir Plus d.o.o.", amount: 18600, target: `2026-09${n}1 (18.600,00)` }));
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<><RoleSelect role={role} /><CsvExportButton variant="default" className={pageAction(false)} filename="ai-suggestions-214.csv" columns={aiCols} data={() => items} /></>} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <details className="card panel q-panel" open={FIRST_VISIT}>
          <summary>{A("title")}</summary>
          <div>
            <h3 className="sh">{A("promptLabel")}</h3>
            <blockquote className="prompt">{A("prompt")}</blockquote>
            <div className="testcard">
              <span className="tag">{A("testBadge")}</span><h3 className="sh">{A("testTitle")}</h3><p className="muted small">{A("testNote")}</p>
              <KpiTiles items={[
                { label: A("kCases"), value: AI_TEST.cases }, { label: A("kAcc"), value: pct(AI_TEST.correct), tone: "good" }, { label: A("kCorrect"), value: AI_TEST.correct, tone: "good" },
                { label: A("kFp"), value: AI_TEST.falsePos, tone: "warn" }, { label: A("kFn"), value: AI_TEST.falseNeg, tone: "warn" },
              ]} />
              <p className="muted small">{AI_TEST.correct} + {AI_TEST.falsePos} + {AI_TEST.falseNeg} = {AI_TEST.cases}</p>
              <p className="muted small">{A("fpNote")}<br />{A("fnNote")}</p>
              <p className="thr">{A("thr").replace("{t}", String(AI_LOW))}</p>
            </div>
          </div>
        </details>
        {c.pending === 0 && <AllClear n={items.length} approved={c.approved} rejected={c.rejected} at={Q.clearAt} nextLabel={arr("steps")[4]} onNext={() => go(4)} onSample={addSample} />}
        <BulkBar
          noun={Q_NOUN} total={`${money(Q.highPending.reduce((s, a) => s + a.amount, 0))} RSD`} held={Q.heldBack} onConfirm={Q.bulkApprove} onRefuse={Q.refuseBulk}
          blocked={Q.canAny ? "" : reasonText("role")} note={Q.canAny && Q.over ? `${Q.over} · ${reasonText("limit")}` : ""}
          items={Q.highPending.map((a) => ({ id: a.id, label: tx(a.payer), amount: `${money(a.amount)} RSD` }))}
        />
        <BalanceStrip label={t("bal.label")} items={balanceItems()} />
        <MatchTabs label={t("tabs.label")} view={view} onChange={setView} tabs={(["toMatch", "confirmed", "rules", "manual"] as const).map((k) => ({ key: k, label: t(`tabs.${k}`), count: tabCount[k] }))} />
        <div className="mr-list" data-view={view} data-tour="bank-match">
          {view === "rules" ? (
            <>
              {AUTO.slice(0, 10).map((r, i) => (
                <MatchRow key={i} id={`rule-${i}`} rule={<span className="tag approved">{t("common:match.rule", { n: r.rule })}</span>}
                  bank={{ party: tx(r.payer), ref: r.ref, amount: rsd(r.amount) }} ledger={{ party: tx(r.payer), doc: r.doc, ref: r.invoice, amount: rsd(r.amount) }} state="approved" />
              ))}
              <p className="muted small">{t("shownOf", { a: 10, b: AUTO.length })}</p>
            </>
          ) : (
            <>
              {items.filter((a) => (view === "toMatch" ? !decisions[a.id] : decisions[a.id] === (view === "confirmed" ? "approved" : "rejected"))).map((a) => {
                const d = decisions[a.id];
                const lines = POSTING[a.id] ?? [];
                const open = openPost.has(a.id);
                const k = `data.ai.${textKey(a.id)}`;
                const st = d ?? "pending";
                const full = withSeed(AI, a), led = full.ledger, seeded = AI.some((x) => x.id === a.id);
                return (
                  <MatchRow key={a.id} id={a.id} kind={t(`${k}.kind`)} state={d ?? ""} flag={a.flag} confidence={a.conf} why={t(`${k}.reason`)}
                    bank={{ party: tx(a.payer), ref: full.ref, date: full.date ? day(full.date) : undefined, amount: rsd(a.amount) }}
                    ledger={led ? { party: tx(led.party), doc: led.doc, ref: led.invoice, amount: rsd(led.amount), note: led.note } : seeded ? null : { party: tx(a.payer), ref: a.target, amount: rsd(a.amount) }}
                    actions={<>
                      <DecisionButtons decision={d} role={role} amount={a.amount} labels={labels} suggested={a.flag || a.conf < AI_LOW ? "none" : "accept"}
                        onApprove={() => decideRow(a.id, "approved")} onReject={() => decideRow(a.id, "rejected")} onUndo={() => decideRow(a.id, "undone")} />
                      <button type="button" className="link" aria-expanded={open} onClick={() => togglePost(a.id)}>{t(open ? "postHide" : "postShow")}</button>
                    </>}>
                    {a.open !== undefined && <ValidationIssue tone="warn" issue="paid_vs_open" field={t("cmpPaid")}
                      compare={{ a: { source: "bank", value: money(a.amount) }, b: { source: "ledger", value: money(a.open) }, diff: money(a.amount - a.open) }} />}
                    {open && (
                      <div className="ai-post">
                        <p className="muted small">{t("postTitle")} <span className={`tag ${d ?? ""}`}>{t(`postStatus.${st}`)}</span></p>
                        {lines.length ? (
                          <table className="q-post">
                            <thead><tr><th>{t("acct")}</th><th></th><th className="num">{t("debit")}</th><th className="num">{t("credit")}</th></tr></thead>
                            <tbody>
                              {lines.map(([ac, dr, cr]) => (
                                <tr key={ac}>
                                  <td className="mono" data-label={t("acct")}>{ac}</td><td className="pname">{t(`data.acct.${ac}`)}</td>
                                  <td className="num" data-label={t("debit")}>{dr ? money(dr) : ""}</td><td className="num" data-label={t("credit")}>{cr ? money(cr) : ""}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : <p>{t("postNone")}</p>}
                      </div>
                    )}
                    <RecordHistory rows={history} id={a.id} />
                  </MatchRow>
                );
              })}
              {view === "manual" && MANUAL.map((m, i) => (
                <MatchRow key={`m${i}`} id={`manual-${i}`} kind={t(`data.manual.${i}.reason`)} bank={{ party: tx(m.payer), ref: tx(m.ref), amount: rsd(m.amount) }} ledger={null}
                  actions={<span className="tag">{t("manualOwner")}: {t(`data.manual.${i}.owner`)}</span>} />
              ))}
              {tabCount[view] === 0 && <p className="muted small mr-empty">{t("common:template.nothingHere")}</p>}
            </>
          )}
        </div>
        <Actions back={2} next={4} filled={c.pending > 0 && Q.highPending.length === 0} />
      </>
    );
  };

  // ---- Step 4: manual ----
  const manualStep = () => (
    <>
      <StepHeading title={t("s4Title")} lead={t("s4Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename="manual-lines-214.csv" columns={manualCols} data={MANUAL.map((m, i) => ({ ...m, i }))} />} />
      <BalanceStrip label={t("bal.label")} items={balanceItems()} />
      <div className="card">
        <StackTable
          search searchLabel={t("findLabel")} defaultSort={{ col: 1, dir: "desc" }}
          columns={[{ label: t("cols.payer"), role: "party", sortable: "text" }, { label: t("cols.amount"), role: "amount", className: "num", sortable: "number" }, { label: t("cols.ref"), sortable: "text" }, { label: t("cols.reason"), sortable: "text" }, { label: t("cols.owner"), role: "status", sortable: "text" }]}
          rows={MANUAL.map((m, i) => ({ key: String(i), values: [tx(m.payer), m.amount, tx(m.ref), t(`data.manual.${i}.reason`), t(`data.manual.${i}.owner`)], cells: [tx(m.payer), money(m.amount), tx(m.ref), t(`data.manual.${i}.reason`), <span className="tag">{t(`data.manual.${i}.owner`)}</span>] }))}
        />
      </div>
      <Actions back={3} next={5} filled />
    </>
  );

  // ---- Step 5: results ----
  const result = () => {
    const { manualMin, autoMin, savedPct } = timeSaved(STATEMENT_TX, items.length, MANUAL.length);
    const S = (k: string) => t(`sol.${k}`);
    const I = (k: string) => t(`impact.${k}`);
    const months = arr("impact.months");
    const rows = t("sol.rows", { returnObjects: true }) as { c: string; k: string; f: string; cur: string; tol: string }[];
    const reasons = t("impact.reasons", { returnObjects: true }) as { r: string; p: string; f: string }[];
    const metric = (key: keyof typeof IMPACT, fmt: (x: number) => string, cls: string) => {
      const v = IMPACT[key], max = Math.max(...v);
      return (
        <div className="imp" key={key}>
          <h4>{I(`m.${key}`)}</h4>
          <ol className="imp-cols">
            {v.map((x, i) => <li key={i}><span className={`imp-bar ${cls}`} style={{ "--h": `${Math.max(6, Math.round((x / max) * 100)) * 0.55}px` } as CSSProperties} /><b>{fmt(x)}</b><small>{months[i]}</small></li>)}
          </ol>
        </div>
      );
    };
    const rowsLog = auditRows();
    return (
      <>
        <StepHeading title={t("s5Title")} lead={t("s5Lead")} actions={<>{exportBtn()}{exportLogBtn()}</>} />
        <KpiTiles items={[
          { label: t("kTx"), value: STATEMENT_TX }, { label: t("kAuto"), value: `${AUTO.length} (${formatPct((AUTO.length / STATEMENT_TX) * 100, locale)})`, state: { done: AUTO.length, total: AUTO.length } },
          { label: t("kApproved"), value: `${c.approved} / ${items.length}`, state: { done: c.approved + c.rejected, total: items.length } }, { label: t("kManual"), value: MANUAL.length + c.rejected, state: { done: 0, total: MANUAL.length + c.rejected, attention: MANUAL.length + c.rejected } },
          { label: t("common:kpi.timeSaved"), value: formatPct(savedPct, locale) },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{formatDuration(manualMin, locale)}</b></div>
              <div className="bar"><label>{t("common:time.auto")}</label><div><span className="b-auto" style={{ "--w": `${(autoMin / manualMin) * 100}%` } as CSSProperties} /></div><b>{formatDuration(autoMin, locale)}</b></div>
              <p className="per-month">{t("perMonth", { h: Math.round(((manualMin - autoMin) * 22) / 60) })}</p>
            </div>
            <p className="muted small">{t("timeNote")}</p>
          </div>
          <div className="card">
            <h3>{t("caughtTitle")}</h3>
            <ul className="caught">{items.filter((a) => a.flag).map((a) => <li key={a.id}><strong>{t(`data.ai.${textKey(a.id)}.kind`)}</strong> — {tx(a.payer)}, {money(a.amount)} RSD</li>)}</ul>
          </div>
        </div>
        <div className="grid2">
          <div className="card"><h3>{t("common:flow.title")}</h3><ol className="flow">{arr("data.flow").map((s) => <li key={s}>{s}</li>)}</ol></div>
          <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{arr("data.rai").map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
        <Privacy fields={["name", "iban", "pib"]} />
        <div className="card q-panel">
          <h3>{S("title")}</h3><p className="sol-name">{S("name")}</p>
          <dl className="sol">
            <dt>{S("ownerLabel")}</dt><dd>{S("owner")}</dd><dt>{S("processLabel")}</dt><dd>{S("process")}</dd><dt>{S("partsLabel")}</dt><dd>{S("parts")}</dd>
            <dt>{S("versionLabel")}</dt><dd>{S("version")}</dd><dt>{S("usedLabel")}</dt><dd>{S("used")}</dd>
          </dl>
          <table className="q-stack">
            <thead><tr>{["client", "country", "format", "cur", "tol"].map((k) => <th key={k}>{S(`cols.${k}`)}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.c}>
                  <td data-label={S("cols.client")}><strong>{r.c}</strong></td><td data-label={S("cols.country")}>{r.k}</td><td data-label={S("cols.format")}>{r.f}</td>
                  <td data-label={S("cols.cur")}>{r.cur}</td><td data-label={S("cols.tol")}>{r.tol}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ResponsibleAiNote>{S("msg")}</ResponsibleAiNote>
        </div>
        <div className="card q-panel br-impact">
          <h3>{I("title")}</h3><p className="muted small">{I("period")}</p>
          <div className="imp-grid">{metric("hours", (x) => formatDuration(x * 60, locale), "b-auto")}{metric("err", (x) => formatPct(x, locale, 1), "b-manual")}{metric("auto", (x) => formatPct(x, locale), "b-auto")}{metric("ovr", (x) => formatPct(x, locale), "b-ai")}</div>
          <h4>{I("reasonsTitle")}</h4>
          <table className="q-stack">
            <thead><tr><th>{I("rc.reason")}</th><th className="num">{I("rc.share")}</th><th>{I("rc.fix")}</th></tr></thead>
            <tbody>
              {reasons.map((r) => <tr key={r.r}><td data-label={I("rc.reason")}>{r.r}</td><td className="num" data-label={I("rc.share")}>{formatPct(Number(r.p), locale)}</td><td data-label={I("rc.fix")}>{r.f}</td></tr>)}
            </tbody>
          </table>
        </div>
        <AuditLog rows={rowsLog} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <Actions back={4} />
      </>
    );
  };

  // CSV (#131): headers and words in the active language, numbers with its decimal mark, ISO dates.
  const user = t("auditUser");
  const clientCols = (openOf: (x: StatementRow) => number): CsvColumn<StatementRow>[] => [
    { header: t("cCols.client"), value: (x) => tx(clientById(x.client).name) }, { header: t("cCols.bank"), value: (x) => tx(x.bank) },
    { header: t("cCols.stmt"), value: (x) => x.stmt }, { header: t("cCols.tx"), value: (x) => x.tx, type: "number", decimals: 0 },
    { header: t("cCols.status"), value: (x) => t(`st.${x.status}`) }, { header: t("cCols.open"), value: (x) => (x.tx ? openOf(x) : ""), type: "number", decimals: 0 },
    { header: t("cCols.due"), value: (x) => dueOf(x), type: "date" },
  ];
  const bankCols: CsvColumn<(typeof BANK_PREVIEW)[number]>[] = [
    { header: t("cols.date"), value: (r) => isoDay(r.date), type: "date" }, { header: t("cols.payer"), value: (r) => tx(r.payer) },
    { header: t("cols.ref"), value: (r) => r.ref }, { header: t("cols.amount"), value: (r) => r.amount, type: "number" },
  ];
  const erpCols: CsvColumn<(typeof ERP_PREVIEW)[number]>[] = [
    { header: t("cols.doc"), value: (r) => r.doc }, { header: t("cols.customer"), value: (r) => tx(r.customer) }, { header: t("cols.invoice"), value: (r) => r.invoice },
    { header: t("cols.amount"), value: (r) => r.amount, type: "number" }, { header: t("cols.due"), value: (r) => isoDay(r.due), type: "date" },
  ];
  const autoCols: CsvColumn<AutoMatch>[] = [
    { header: t("cols.payer"), value: (r) => tx(r.payer) }, { header: t("cols.ref"), value: (r) => r.ref }, { header: t("cols.invoice"), value: (r) => r.invoice },
    { header: t("cols.doc"), value: (r) => r.doc }, { header: t("cols.amount"), value: (r) => r.amount, type: "number" }, { header: t("cols.rule"), value: (r) => r.rule, type: "text" },
  ];
  const aiCols: CsvColumn<AiItem>[] = [
    { header: t("cols.payer"), value: (a) => tx(a.payer) }, { header: t("cols.ref"), value: (a) => withSeed(AI, a).ref ?? "" },
    { header: t("cols.amount"), value: (a) => a.amount, type: "number" }, { header: t("csv.matchedTo"), value: (a) => a.target },
    { header: t("common:kpi.confidence"), value: (a) => a.conf, type: "number", decimals: 0 }, { header: t("cols.status"), value: (a) => t(`postStatus.${decisions[a.id] ?? "pending"}`) },
  ];
  const manualCols: CsvColumn<Manual & { i: number }>[] = [
    { header: t("cols.payer"), value: (m) => tx(m.payer) }, { header: t("cols.amount"), value: (m) => m.amount, type: "number" }, { header: t("cols.ref"), value: (m) => tx(m.ref) },
    { header: t("cols.reason"), value: (m) => t(`data.manual.${m.i}.reason`) }, { header: t("cols.owner"), value: (m) => t(`data.manual.${m.i}.owner`) },
  ];
  type Line = { source: string; payer: string; amount: number; matchedTo: string; status: string };
  const allLines = (): Line[] => [
    ...AUTO.map((r) => ({ source: t("csv.srcRule"), payer: tx(r.payer), amount: r.amount, matchedTo: r.invoice, status: t("csv.auto") })),
    ...items.map((a) => ({ source: t("csv.srcAi"), payer: tx(a.payer), amount: a.amount, matchedTo: a.target, status: t(`postStatus.${decisions[a.id] ?? "pending"}`) })),
    ...MANUAL.map((m) => ({ source: t("csv.srcManual"), payer: tx(m.payer), amount: m.amount, matchedTo: "", status: t("csv.open") })),
  ];
  const lineCols: CsvColumn<Line>[] = [
    { header: t("csv.source"), value: (r) => r.source }, { header: t("cols.payer"), value: (r) => r.payer }, { header: t("cols.amount"), value: (r) => r.amount, type: "number" },
    { header: t("csv.matchedTo"), value: (r) => r.matchedTo }, { header: t("cols.status"), value: (r) => r.status },
  ];
  type LogE = (typeof log)[number];
  const decided = (e: LogE) => (e.kind === "decision" ? items.find((x) => x.id === e.id) : undefined);
  const logCols: CsvColumn<LogE>[] = [
    { header: t("csv.time"), value: (e) => e.at, type: "datetime" },
    { header: t("csv.action"), value: (e) => (e.kind === "decision" ? t(`auditAct.${e.action}`) : sysText(e, lang)) },
    { header: t("cols.payer"), value: (e) => tx(decided(e)?.payer ?? "") },
    { header: t("cols.amount"), value: (e) => decided(e)?.amount, type: "number" },
    { header: t("csv.change"), value: (e) => (e.kind === "decision" ? `${changeText(e.before, e.after, lang)}${e.bulk ? ` (${q(lang, "bulk")})` : ""}` : "") },
    { header: t("csv.decidedBy"), value: () => user },
  ];
  const exportBtn = () => <CsvExportButton variant="default" className={pageAction(false)} filename="bank-reconciliation-214.csv" columns={lineCols} data={allLines} />;
  const exportLogBtn = () => <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="bank-reconciliation-214-log.csv" columns={logCols} data={() => log.slice().reverse()} />;

  const labels = arr("steps");
  const steps = [overview, importStep, autoStep, aiStep, manualStep, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="br"><ModulePage title={t("appName")} helpTo="/bank-reconciliation/help/" steps={steps} /></div>;
}

/** Back / Next buttons. Next is the page's one filled button (`filled`) only when the page has no bulk confirm (#135). */
function Actions({ back, next, nextLabel, filled }: { back?: number; next?: number; nextLabel?: string; filled?: boolean }) {
  const { t } = useTranslation("bank-reconciliation");
  const { go } = useStepNav();
  return (
    <div className="actions">
      {back !== undefined && <Button onClick={() => go(back)}>{t("common:actions.backArrow")}</Button>}
      {next !== undefined && <Button className={pageAction(!!filled)} onClick={() => go(next)}>{nextLabel ?? t("common:actions.nextArrow")}</Button>}
    </div>
  );
}

export default function BankReconciliation() {
  return moduleRoutes("bank-reconciliation", <ApiScreen load={api.bankReconciliation.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
