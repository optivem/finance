import type { CSSProperties, ReactNode } from "react";
import { FIRST_VISIT } from "@/lib/demoVisit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById, CLIENTS } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ModuleLink } from "@/shell/ModuleLink";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { useQueueDecisions } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { DataAsOf } from "@/module-template/DataAsOf";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { QueueTabs, inView, type QueueView } from "@/module-template/QueueTabs";
import { useFormat } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { pageAction } from "@/module-template/DecisionButtons";
import { ExceptionCard, FailChips } from "@/module-template/Checks";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { InvoiceDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { AiItem, Checked } from "./data";
import { checks, EUR_RSD, pibCheckDigit, type Mark } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { AllClear, BulkBar, changeText, DecisionButtons, Privacy, RoleSelect, sysRow, sysText } from "./queue/parts";
import { reason as reasonOf, useRole } from "./queue/roles";
import { q } from "./queue/text";
import { queueRules, type Decision } from "./queue/entries";
import "./style.css";

const CHECK_KEYS = ["pib", "vat", "dup", "sef", "po"] as const;
/** One row of the CSV exports (#131): a queue item, a manual item or a checked invoice. */
interface CsvRow { client: string; supplier: string; invoice: string; net?: number; vat?: number; amount: number; cur: string; issue: string; suggestion: string; conf?: number; status: string }
const cur = (r: { cur?: string }) => r.cur || "RSD";
const total = (c: { sef: number; email: number; scan: number }) => c.sef + c.email + c.scan;
const rsd = (a: AiItem) => (a.cur === "EUR" ? a.amount * EUR_RSD : a.amount);
const textKey = (id: string) => (id.startsWith("s") ? "sample" : id);
/** Amounts quoted inside the AI texts, formatted like every other amount on the line (#79). */
const textNums = (fmt: (n: number) => string) => ({ n1: fmt(96000), n2: fmt(24000), v1: fmt(19200), v2: fmt(2400), v: fmt(21600) });

function Tracker({ dto }: { dto: InvoiceDto }) {
  const { AI, AISETUP, CHECKED, ERP_LAYOUT, IMPACT_SERIES, INBOX, LOW_CONF, MANUAL, POSTING, SAMPLES, USER } = dto.data;
  const ALL = INBOX.reduce((s, c) => s + total(c), 0);
  const EXC = AI.length + MANUAL.length; // exceptions at load; invented sample items do not change the intake figures
  const AUTO = ALL - EXC;
  const { t } = useTranslation("supplier-invoices");
  const { lang, tx } = useTx();
  const [sample, setSample] = useState(2);
  const [view, setView] = useState<QueueView>("all");
  const role = useRole();
  const Q = useQueueDecisions(
    { saved: dto.state, save: api.supplierInvoices.save }, AI,
    queueRules<AiItem>({ rsd, label: (a) => `${clientById(a.client).name} · ${a.invoice}` }),
  );
  const { items, decisions, log, counts: c } = Q;

  const fmt = useFormat();
  const money = (n: number) => fmt.money(n);
  const int = (n: number) => fmt.int(n);
  const nums = textNums(money);
  const cname = (id: AiItem["client"]) => tx(clientById(id).name);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];

  // ---- Step 0: intake across clients ----
  const intake = ({ go }: StepNav) => {
    const sum = (k: "sef" | "email" | "scan") => INBOX.reduce((s, x) => s + x[k], 0);
    const N = (k: string) => t(`need.${k}`);
    const stories = t("need.stories", { returnObjects: true }) as { who: string; given: string; when: string; then: string }[];
    const gwt = arr("need.gwt");
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <DataAsOf sources={["erp", "sef"]} />
        <details className="panel q-panel" open={FIRST_VISIT}>
          <summary>{N("title")}</summary>
          <div className="panel-body">
            <p className="need">{N("need")}</p>
            <h3 className="sh">{N("storiesTitle")}</h3>
            <ol className="stories">
              {stories.map((x, i) => (
                <li key={i}><strong>{x.who}</strong>
                  <dl className="gwt"><dt>{gwt[0]}</dt><dd>{x.given}</dd><dt>{gwt[1]}</dt><dd>{x.when}</dd><dt>{gwt[2]}</dt><dd>{x.then}</dd></dl>
                </li>
              ))}
            </ol>
            <h3 className="sh">{N("ioTitle")}</h3>
            <ul className="plain"><li>{N("inputs")}</li><li>{N("outputs")}</li></ul>
            <h3 className="sh">{N("layoutTitle")}</h3>
            <div className="tscroll" tabIndex={0}>
              <table className="layout">
                <thead><tr><th>{N("hField")}</th><th>{N("hType")}</th><th>{N("hExample")}</th></tr></thead>
                <tbody>{ERP_LAYOUT.map(([f, ty, ex]) => <tr key={f}><td className="mono">{f}</td><td className="mono">{ty}</td><td className="mono">{ex}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="muted small">{N("excel")}</p>
          </div>
        </details>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: INBOX.length }, { label: t("kInvoices"), value: ALL },
          { label: t("kSef"), value: sum("sef") }, { label: t("kEmail"), value: sum("email") }, { label: t("kScan"), value: sum("scan") },
        ]} />
        <div className="card">
          <h3>{t("inboxTitle")}</h3>
          <StackTable
            columns={[
              { label: t("cols.client"), role: "party" }, { label: t("cols.industry") },
              { label: t("cols.sef"), className: "num" }, { label: t("cols.email"), className: "num" }, { label: t("cols.scan"), className: "num" },
              { label: t("cols.invoices"), role: "amount", className: "num" },
            ]}
            rows={INBOX.map((x) => ({
              key: x.client,
              cells: [<strong>{cname(x.client)}</strong>, t(`clients.${x.client}.sector`, { ns: "common" }), x.sef, x.email, x.scan, <strong>{total(x)}</strong>],
            }))}
          />
        </div>
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("runBtn")}</Button></div>
      </>
    );
  };

  // ---- Step 1: AI reading ----
  const reading = () => {
    const S = SAMPLES[sample];
    const f = (k: string) => t(`f.${k}`);
    const tot = S.net + S.vat;
    const vals: Record<string, string> = { supplier: tx(S.supplier), pib: S.pib, invoice: S.invoice, date: S.date, due: S.due, net: money(S.net), vat: money(S.vat), total: money(tot), ref: tx(S.ref) };
    const A = (k: string) => t(`aisetup.${k}`);
    const acc = (AISETUP.correct / AISETUP.cases) * 100;
    const anyLow = Object.values(S.conf).some((x) => x < LOW_CONF);
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <details className="panel q-panel" open={FIRST_VISIT}>
          <summary>{A("title")}</summary>
          <div className="panel-body">
            <h3 className="sh">{A("promptTitle")}</h3>
            <blockquote className="prompt">{A("prompt")}</blockquote>
            <div className="card testset">
              <h3 className="sh">{A("testTitle")} <span className="tag">{A("testTag")}</span></h3>
              <p className="muted small">{A("testNote")}</p>
              <KpiTiles items={[
                { label: A("kCases"), value: int(AISETUP.cases) },
                { label: A("kAcc"), value: fmt.pct(acc, 1), tone: "good" },
                { label: A("kFp"), value: AISETUP.fp, tone: "warn" }, { label: A("kFn"), value: AISETUP.fn, tone: "warn" },
              ]} />
              <p className="small">{t("aisetup.sum", { correct: AISETUP.correct, fp: AISETUP.fp, fn: AISETUP.fn, cases: AISETUP.cases })}</p>
              <p className="muted small">{A("fpNote")} {A("fnNote")}</p>
              <ResponsibleAiNote small>{t("aisetup.thr", { p: AISETUP.threshold })}</ResponsibleAiNote>
            </div>
          </div>
        </details>
        <div className="tabs" role="group">
          {SAMPLES.map((x, i) => <button key={x.key} type="button" className={i === sample ? "on" : ""} aria-pressed={i === sample} onClick={() => setSample(i)}>{t(x.key)}</button>)}
        </div>
        <div className="grid2">
          <div className="card">
            <div className={`doc ${S.channel}`}>
              <div className="doc-head">
                <div><strong>{tx(S.supplier)}</strong><small>{f("pib")} {S.pib}</small></div>
                <div className="doc-no">{S.invoice}<small>{S.date}</small></div>
              </div>
              <p className="doc-buyer"><small>{t("buyer")}</small>{cname(S.client)}</p>
              <table className="doc-lines">
                <thead><tr><th>{t("item")}</th><th className="num">{t("qty")}</th><th className="num">{t("price")}</th><th className="num">{t("sum")}</th></tr></thead>
                <tbody>{S.lines.map(([d, n, p], i) => <tr key={i}><td>{tx(d)}</td><td className="num">{n}</td><td className="num">{money(p)}</td><td className="num">{money(n * p)}</td></tr>)}</tbody>
              </table>
              <dl className="doc-tot"><dt>{f("net")}</dt><dd>{money(S.net)}</dd><dt>{f("vat")} 20%</dt><dd>{money(S.vat)}</dd><dt><b>{f("total")}</b></dt><dd><b>{money(tot)}</b></dd></dl>
            </div>
          </div>
          <div className="card">
            <h3>{t("fieldsTitle")}</h3>
            <p className="muted small">{t(S.channel === "sef" ? "srcSef" : "srcAi")}</p>
            <div className="fields">
              {Object.keys(vals).map((k) => {
                const cf = S.conf[k as keyof typeof S.conf];
                const level = cf >= 90 ? "high" : cf >= LOW_CONF ? "mid" : "low";
                return (
                  <div className={`field ${level}`} key={k}>
                    <span>{f(k)}</span><b className={k === "pib" || k === "invoice" ? "mono" : ""}>{vals[k]}</b>
                    <div className={`conf ${level}`}><span style={{ "--w": `${cf}%` } as CSSProperties} /></div><small>{cf}%</small>
                  </div>
                );
              })}
            </div>
            {anyLow && <ResponsibleAiNote small className="lownote">{t("lowNote")}</ResponsibleAiNote>}
          </div>
        </div>
        <Actions back={0} next={2} />
      </>
    );
  };

  // ---- The failed checks of one invoice: the value seen and what was expected (#108) ----
  const failIssues = (r: Checked) => {
    const k = checks(r), f = r.facts, inv = r.invoice, out: ReactNode[] = [];
    if (!f) return out;
    if (k.pib === "fail" && r.pib) {
      const d = pibCheckDigit(r.pib);
      out.push(<ValidationIssue key={`${r.id}-pib`} issue="pib_check" source={f.src} field={t("fail.pib.field", { inv })} seen={r.pib}
        expected={t("fail.pib.exp", { d })} reason={t("fail.pib.why", { got: r.pib[8], d })} fix={f.master ? { text: t("fail.pib.fix", { pib: f.master }) } : undefined} />);
    }
    if (k.vat === "fail") out.push(<ValidationIssue key={`${r.id}-vat`} issue="vat_rate" source={f.src} field={t("fail.vat.field", { inv })} seen={`${money(r.vat)} ${cur(r)}`}
      expected={t("fail.vat.exp", { v20: `${money(r.net * 0.2)} ${cur(r)}`, v10: `${money(r.net * 0.1)} ${cur(r)}`, net: `${money(r.net)} ${cur(r)}` })} reason={t("fail.vat.why")} />);
    if (k.dup === "fail" && f.dupOf) out.push(<ValidationIssue key={`${r.id}-dup`} issue="duplicate" field={t("fail.dup.field", { inv })}
      compare={{ a: { source: f.src, value: inv }, b: { source: "ledger", value: f.dupOf.invoice }, diff: t("fail.dup.diff") }} reason={t("fail.dup.why", { earlier: f.dupOf.invoice, date: f.dupOf.date })} />);
    if (k.sef === "fail") out.push(<ValidationIssue key={`${r.id}-sef`} issue="sef_missing" source="sef" mono={false} field={t("fail.sef.field", { inv })} seen={t("fail.sef.seen")}
      expected={t("fail.sef.exp", { inv })} reason={t("fail.sef.why")} />);
    if (k.po === "fail" && f.qty) {
      const q = f.qty;
      out.push(<ValidationIssue key={`${r.id}-po`} issue="po_qty" field={t("fail.po.field", { inv })}
        compare={{ a: { source: f.src, value: `${q.inv} ${q.unit}` }, b: { source: "po", value: `${q.po} ${q.unit}` }, diff: t("fail.po.diff", { n: q.inv - q.po, unit: q.unit }) }}
        reason={t("fail.po.why", { ref: q.ref, po: q.po, inv: q.inv, unit: q.unit })} />);
    }
    return out;
  };

  // ---- Step 2: checks ----
  // #136: a passed check is a muted tick, only a failure is coloured; the word is there for screen readers.
  const mark = (v: Mark) => <span className={`chk ${v}`}><span aria-hidden="true">{t(`chk.${v}`)}</span><span className="sr-only">{t(`csv.${v}`)}</span></span>;
  const checkLabel = (k: (typeof CHECK_KEYS)[number]) => t(k === "vat" ? "cols.vatRate" : `cols.${k}`);
  const checksCsv = (): CsvColumn<Checked>[] => [
    { header: t("cols.client"), value: (r) => cname(r.client) }, { header: t("cols.supplier"), value: (r) => tx(r.supplier) },
    { header: t("cols.invoice"), value: (r) => r.invoice }, { header: t("cols.net"), value: (r) => r.net, type: "number" },
    { header: t("cols.vat"), value: (r) => r.vat, type: "number" }, { header: t("cols.gross"), value: (r) => r.net + r.vat, type: "number" },
    { header: t("csv.cur"), value: (r) => cur(r) },
    ...CHECK_KEYS.map((k): CsvColumn<Checked> => ({ header: checkLabel(k), value: (r) => t(`csv.${checks(r)[k]}`) })),
  ];
  const checksStep = () => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")}
        actions={<CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.export")} filename="supplier-invoices-checks-2026-11.csv" columns={checksCsv()} data={CHECKED} />} />
      <div className="card">
        <h3>{t("rulesTitle")}</h3>
        <ol className="rules"><li>{t("rule1")}</li><li>{t("rule2")}</li><li>{t("rule3")}</li><li>{t("rule4")}</li><li>{t("rule5")}</li></ol>
      </div>
      <div className="card si-scroll">
        <StackTable
          className="si-checks"
          search
          columns={[
            { label: t("cols.client"), sortable: "text" }, { label: t("cols.supplier"), role: "party", sortable: "text" }, { label: t("cols.invoice") },
            { label: t("cols.net"), className: "num", sortable: "number" }, { label: t("cols.vat"), className: "num", sortable: "number" },
            { label: t("cols.gross"), role: "amount", className: "num", sortable: "number" },
            ...CHECK_KEYS.map((k) => ({ label: checkLabel(k), className: "chk-col" })),
          ]}
          rows={CHECKED.map((r) => {
            const k = checks(r), failed = CHECK_KEYS.filter((x) => k[x] === "fail");
            return {
              key: r.id,
              values: [cname(r.client), tx(r.supplier), r.invoice, r.net, r.vat, r.net + r.vat],
              search: `${r.invoice} ${r.pib ?? ""}`,
              cells: [
                cname(r.client), <span className="si-party"><span>{tx(r.supplier)}</span><FailChips labels={failed.map((x) => t(`cols.${x}`))} /></span>,
                <span className="mono">{r.invoice}</span>, money(r.net), money(r.vat), `${money(r.net + r.vat)} ${cur(r)}`,
                ...CHECK_KEYS.map((x) => mark(k[x])),
              ],
            };
          })}
        />
        <p className="muted small">{t("passAll", { a: AUTO, b: ALL })}</p>
      </div>
      <div data-failed-checks data-tour="supplier-validation">
        <ExceptionCard title={t("fail.title")}>
          <p className="small muted">{t("fail.lead")}</p>
          {CHECKED.flatMap((r) => failIssues(r))}
        </ExceptionCard>
      </div>
      <Actions back={1} next={3} />
    </>
  );

  // ---- Step 3: exceptions ----
  const exceptions = ({ go }: StepNav) => {
    const money2 = (a: AiItem) => `${money(a.amount)} ${cur(a)}`;
    const totalText = (list: AiItem[]) => {
      const by: Record<string, number> = {};
      list.forEach((a) => { by[cur(a)] = (by[cur(a)] || 0) + a.amount; });
      return Object.keys(by).map((k) => `${money(by[k])} ${k}`).join(" + ");
    };
    const labels = { approve: t("common:actions.approve"), reject: t("common:template.reject"), undo: t("common:template.undo"), approved: t("common:status.approved"), rejected: t("common:status.rejected") };
    const ch = { sef: t("cols.sef"), email: t("cols.email"), scan: t("cols.scan") };
    const history = auditRows();
    return (
      <>
        <StepHeading title={t("s4Title")} lead={t("s4Lead")} actions={<>{exportBtn("exceptions", queueCsv)}<RoleSelect role={role} /></>} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {c.pending === 0 && (
          <AllClear n={items.length} approved={c.approved} rejected={c.rejected} at={Q.clearAt} nextLabel={arr("steps")[4]}
            onNext={() => go(4)} onSample={() => Q.addSample((id, n) => ({ id, client: "c2", supplier: "Papir Plus d.o.o.", invoice: `PP-26-${100 + n}`, amount: 18600, conf: 88, flag: false }))} />
        )}
        <BulkBar
          noun={["suggestion", "suggestions", "predloga"]} total={totalText(Q.highPending)} held={Q.heldBack} onConfirm={Q.bulkApprove} onRefuse={Q.refuseBulk}
          blocked={Q.canAny ? "" : reasonText("role")} note={Q.canAny && Q.over ? `${Q.over} · ${reasonText("limit")}` : ""}
          items={Q.highPending.map((a) => ({ id: a.id, label: `${cname(a.client)} · ${a.invoice}`, amount: money2(a) }))}
        />
        <QueueTabs view={view} counts={{ open: c.pending, done: items.length - c.pending, all: items.length }} onChange={setView} />
        <div className="ai-list">
          {items.filter((a) => inView(view, !!decisions[a.id])).map((a) => {
            const d = decisions[a.id];
            const level = a.conf >= 90 ? "high" : a.conf >= LOW_CONF ? "mid" : "low";
            const k = `data.ai.${textKey(a.id)}`;
            return (
              <article key={a.id} className={`ai ${d ?? ""} ${level === "low" ? "flag" : ""}`}>
                <div className="ai-row">
                  <div className="ai-main">
                    <div className="ai-kind">{t(`${k}.kind`)}</div>
                    <div className="ai-line"><strong>{cname(a.client)}</strong> · {tx(a.supplier)} · <span className="mono">{a.invoice}</span> · {money2(a)}</div>
                    <p className="ai-sug"><b>{t("suggestion")}:</b> {t(`${k}.suggestion`, nums)}</p>
                    <p>{t(`${k}.reason`, nums)}</p>
                    <RecordHistory rows={history} id={a.id} />
                  </div>
                  <div className="ai-side">
                    <ConfidenceChip value={a.conf} />
                    <ConfidenceMeter value={a.conf} label={t("common:kpi.confidence")} />
                    <DecisionButtons decision={d} role={role} amount={rsd(a)} labels={labels} suggested={level === "low" ? "none" : "accept"}
                      onApprove={() => Q.decide(a.id, "approved")} onReject={() => Q.decide(a.id, "rejected")} onUndo={() => Q.decide(a.id, "undone")} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <h3 className="sub">{t("manualTitle")}</h3>
        <p className="lead">{t("manualLead")}</p>
        <div className="card">
          <StackTable
            columns={[
              { label: t("cols.client") }, { label: t("cols.supplier"), role: "party" }, { label: t("cols.total"), role: "amount", className: "num" },
              { label: t("cols.channel"), role: "status" }, { label: t("cols.reason") }, { label: t("cols.owner") },
            ]}
            rows={MANUAL.map((m, i) => ({
              key: String(i),
              cells: [cname(m.client), tx(m.supplier), `${money(m.amount)} RSD`, <span className="tag">{ch[m.channel]}</span>, t(`data.manual.${i}.reason`), <span className="tag">{t(`data.manual.${i}.owner`)}</span>],
            }))}
          />
        </div>
        <Actions back={2} next={4} quiet={Q.highPending.length > 0} />
      </>
    );
  };
  const reasonText = (why: "role" | "limit") => reasonOf(role, why, lang);

  // Audit rows (#133: `recordId` feeds each queue row's History disclosure).
  const auditRows = () => log.map((e, n): AuditRow => {
    if (e.kind !== "decision") return sysRow(e, lang, String(n));
    const a = items.find((x) => x.id === e.id)!;
    return {
      key: String(n), recordId: e.id, time: fmt.date(e.at, { year: false, time: true }), action: e.action, actionLabel: t(e.action),
      tone: e.action === "undone" ? "" : e.action === "approved" ? "approved" : "rejected",
      title: cname(a.client), subject: a.invoice, by: tx(USER), change: changeText(e.before, e.after, lang), badge: e.bulk ? q(lang, "bulk") : undefined,
    };
  });

  // ---- Step 4: result ----
  const result = () => {
    const manualMin = ALL * 6;
    const autoMin = Math.round(AUTO * 0.5 + items.length * 3 + MANUAL.length * 8);
    const savedPct = Math.round((1 - autoMin / manualMin) * 100);
    const savedH = (manualMin - autoMin) / 60;
    const st = (decisions.a1 ?? "pending") as Decision | "pending";
    const I = (k: string) => t(`impact.${k}`);
    const months = arr("impact.months");
    const reasons = t("impact.reasons", { returnObjects: true }) as { r: string; n: string; fix: string }[];
    /** A value of the impact series: hours as a duration, the rest are percentages. */
    const num = (v: number, unit: string, d: number) => (unit === "%" ? fmt.pct(v, d) : fmt.duration(v * 60));
    const caught = items.filter((a) => a.flag);
    const rows = auditRows();
    return (
      <>
        <StepHeading title={t("s5Title")} lead={t("s5Lead")} actions={<>
          {exportBtn("result", queueCsv)}
          <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="supplier-invoices-log-2026-11.csv" columns={logCols} data={logRows} />
        </>} />
        <KpiTiles items={[
          { label: t("kInvoices"), value: ALL },
          { label: t("kAuto"), value: `${AUTO} (${Math.round((AUTO / ALL) * 100)}%)`, tone: "good" },
          { label: t("kApproved"), value: `${c.approved} / ${items.length}`, state: { done: items.length - c.pending, total: items.length } },
          { label: t("kManual"), value: MANUAL.length + c.rejected + c.pending, state: { done: 0, total: 0, attention: MANUAL.length + c.rejected + c.pending } },
          { label: t("common:kpi.timeSaved"), value: `${savedPct}%`, tone: "good" },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{fmt.duration(manualMin)}</b></div>
              <div className="bar"><label>{t("common:time.auto")}</label><div><span className="b-auto" style={{ "--w": `${(autoMin / manualMin) * 100}%` } as CSSProperties} /></div><b>{fmt.duration(autoMin)}</b></div>
              <p className="per-month">{t("perMonth", { h: int(Math.round(savedH)), c: int(Math.round(savedH / CLIENTS.length)) })}</p>
            </div>
            <p className="muted small">{t("timeNote")}</p>
          </div>
          <div className="card">
            <h3>{t("readyTitle")}</h3>
            <div className="bars ready">
              {CLIENTS.map((cl) => {
                const inb = INBOX.find((x) => x.client === cl.id)!;
                const ex = items.filter((a) => a.client === cl.id);
                const open = MANUAL.filter((m) => m.client === cl.id).length + ex.filter((a) => decisions[a.id] !== "approved").length;
                const pct = Math.floor(((total(inb) - open) / total(inb)) * 100);
                return <div className="bar" key={cl.id}><label>{tx(cl.name)}</label><div><span className={open ? "b-neutral" : "b-auto"} style={{ "--w": `${pct}%` } as CSSProperties} /></div><b>{pct}%{open ? ` · ${open}` : " ✓"}</b></div>;
              })}
            </div>
          </div>
        </div>
        <div className="grid2">
          <div className="card">
            <h3>{t("postTitle")}</h3>
            <p className="muted small"><span>{t("postLead")}</span> <span className={`tag ${st === "pending" ? "" : st}`}>{t(`postStatus.${st}`)}</span></p>
            <table className="q-post">
              <thead><tr><th>{t("acct")}</th><th></th><th className="num">{t("debit")}</th><th className="num">{t("credit")}</th></tr></thead>
              <tbody>
                {POSTING.map((p, i) => (
                  <tr key={p.acct}>
                    <td className="mono" data-label={t("acct")}>{p.acct}</td><td className="pname">{t(`data.posting.${i}`)}</td>
                    <td className="num" data-label={t("debit")}>{p.d ? money(p.d) : ""}</td><td className="num" data-label={t("credit")}>{p.c ? money(p.c) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card">
            <h3>{t("caughtTitle")}</h3>
            <ul className="caught">{caught.map((a) => <li key={a.id}><strong>{t(`data.ai.${textKey(a.id)}.kind`)}</strong> · {cname(a.client)}, {money(a.amount)} {cur(a)}</li>)}</ul>
          </div>
        </div>
        <AuditLog rows={rows} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <div className="card si-impact">
          <h3>{I("title")}</h3>
          <p className="muted small">{I("lead")}</p>
          {IMPACT_SERIES.map((s) => {
            const max = Math.max(...s.v);
            return (
              <div className="imp" key={s.key}>
                <h4>{I(`labels.${s.key}`)}</h4>
                <div className="imp-cols">
                  {s.v.map((v, i) => (
                    <div className="imp-col" key={i}>
                      <div className="imp-bar"><span className={`imp-${s.key}`} style={{ "--h": `${Math.max(6, (v / max) * 100)}%` } as CSSProperties} /></div>
                      <b>{num(v, s.unit, s.dec)}</b><small>{months[i]}</small>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <h4>{I("reasonsTitle")}</h4>
          <ol className="reasons">
            {reasons.map((x) => <li key={x.r}><strong>{x.r}</strong> <span className="tag">{x.n}</span><br /><span className="muted small">{I("improveTitle")}: {x.fix}</span></li>)}
          </ol>
        </div>
        <div className="grid2">
          <div className="card"><h3>{t("common:flow.title")}</h3><ol className="flow">{arr("data.flow").map((s) => <li key={s}>{s}</li>)}</ol></div>
          <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{arr("data.rai").map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
        <Privacy fields={["name", "iban", "pib", "email"]} />
        <Actions back={3} />
        <p className="next"><ModuleLink slug="vat-readiness">{t("nextLink")}</ModuleLink></p>
      </>
    );
  };

  // ---- CSV exports (#131): translated headers, the language's decimal mark, ISO dates ----
  const statusOf = (d?: Decision) => (d === "approved" ? t("common:status.approved") : d === "rejected" ? t("common:status.rejected") : t("csv.open"));
  const queueCsv = (): CsvRow[] => [
    ...items.map((a): CsvRow => ({ client: cname(a.client), supplier: tx(a.supplier), invoice: a.invoice, amount: a.amount, cur: cur(a), issue: t(`data.ai.${textKey(a.id)}.kind`),
      suggestion: t(`data.ai.${textKey(a.id)}.suggestion`, nums), conf: a.conf, status: statusOf(decisions[a.id] as Decision | undefined) })),
    ...MANUAL.map((m, i): CsvRow => ({ client: cname(m.client), supplier: tx(m.supplier), invoice: "", amount: m.amount, cur: "RSD", issue: t(`data.manual.${i}.reason`), suggestion: "", status: t("csv.open") })),
  ];
  const queueCols: CsvColumn<CsvRow>[] = [
    { header: t("cols.client"), value: (r) => r.client }, { header: t("cols.supplier"), value: (r) => r.supplier }, { header: t("cols.invoice"), value: (r) => r.invoice },
    { header: t("cols.total"), value: (r) => r.amount, type: "number" }, { header: t("csv.cur"), value: (r) => r.cur }, { header: t("csv.issue"), value: (r) => r.issue },
    { header: t("suggestion"), value: (r) => r.suggestion }, { header: t("common:kpi.confidence"), value: (r) => r.conf, type: "number", decimals: 0 }, { header: t("csv.status"), value: (r) => r.status },
  ];
  const exportBtn = (name: string, data: () => CsvRow[]) => (
    <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.export")} filename={`supplier-invoices-${name}-2026-11.csv`} columns={queueCols} data={data} />
  );
  type LogCsv = { at: Date; client: string; invoice: string; action: string; change: string; by: string };
  const logRows = (): LogCsv[] => log.map((e): LogCsv => {
    if (e.kind !== "decision") return { at: new Date(e.at), client: "", invoice: "", action: sysRow(e, lang, "").actionLabel, change: sysText(e, lang), by: tx(USER) };
    const a = items.find((x) => x.id === e.id)!;
    return { at: new Date(e.at), client: cname(a.client), invoice: a.invoice, action: t(e.action) + (e.bulk ? ` (${q(lang, "bulk")})` : ""), change: changeText(e.before, e.after, lang), by: tx(USER) };
  });
  const logCols: CsvColumn<LogCsv>[] = [
    { header: t("csv.time"), value: (r) => r.at, type: "datetime" }, { header: t("cols.client"), value: (r) => r.client }, { header: t("cols.invoice"), value: (r) => r.invoice },
    { header: t("csv.action"), value: (r) => r.action }, { header: t("csv.change"), value: (r) => r.change }, { header: t("csv.by"), value: (r) => r.by },
  ];

  const labels = arr("steps");
  const steps = [intake, reading, checksStep, exceptions, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="si"><ModulePage title={t("appName")} helpTo="/supplier-invoices/help/" steps={steps} /></div>;
}

/** Back / Next buttons; `extra` replaces Next. `quiet`: the page has its own filled action (the bulk approval), so Next is outlined (#135). */
function Actions({ back, next, extra, quiet }: { back?: number; next?: number; extra?: React.ReactNode; quiet?: boolean }) {
  const { t } = useTranslation("supplier-invoices");
  const { go } = useStepNav();
  return (
    <div className="actions">
      {back !== undefined && <Button onClick={() => go(back)}>{t("common:actions.backArrow")}</Button>}
      {extra ?? (next !== undefined && <Button className={pageAction(!quiet)} onClick={() => go(next)}>{t("common:actions.nextArrow")}</Button>)}
    </div>
  );
}

export default function SupplierInvoices() {
  return moduleRoutes("supplier-invoices", <ApiScreen load={api.supplierInvoices.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
