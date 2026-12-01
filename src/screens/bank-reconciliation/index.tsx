import type { CSSProperties } from "react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { BalanceStrip, MatchRow, MatchTabs } from "@/module-template/MatchRow";
import { useQueueDecisions } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { DataAsOf } from "@/module-template/DataAsOf";
import { KpiTiles } from "@/module-template/KpiTiles";
import { CardTop, ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { AllClear, BulkBar, changeText, DecisionButtons, Privacy, RoleBar, sysRow, sysText } from "@/screens/supplier-invoices/queue/parts";
import { reason as reasonOf, useRole } from "@/screens/supplier-invoices/queue/roles";
import { q } from "@/screens/supplier-invoices/queue/text";
import { queueRules } from "@/screens/supplier-invoices/queue/entries";
import { api } from "@/lib/api";
import type { BankDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { AiItem } from "./data";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "bank-reconciliation";
const Q_NOUN: [string, string, string] = ["match", "matches", "uparivanja"];

function Tracker({ dto }: { dto: BankDto }) {
  const { AI, AI_LOW, AI_TEST, AUTO, BANK_PREVIEW, CLIENT_ROWS, ERP_PREVIEW, IMPACT, MANUAL, MON, OPENING, POSTING, POST_FIELDS, SHEET, STATEMENT_TX } = dto.data;
  const { t } = useTranslation("bank-reconciliation");
  const { lang, locale, tx } = useTx();
  const [openPost, setOpenPost] = useState<Set<string>>(new Set());
  const [beforeOpen, setBeforeOpen] = useState(false);
  const [view, setView] = useState<"toMatch" | "confirmed" | "rules" | "manual">("toMatch");
  const role = useRole();
  const Q = useQueueDecisions({ saved: dto.state, save: api.bankReconciliation.save }, AI, queueRules<AiItem>({ rsd: (a) => a.amount, label: (a) => a.payer }));
  const { items, decisions, log, counts: c } = Q;

  const money = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];
  const textKey = (id: string) => (id.startsWith("s") ? "sample" : id);
  const reasonText = (why: "role" | "limit") => reasonOf(role, why, lang);
  const rsd = (n: number) => `${money(n)} RSD`;
  // Saved state from before the match rows (#117) has items without ref / date / ledger: take those from the seed.
  const withSeed = (a: AiItem): AiItem => ({ ...AI.find((x) => x.id === a.id), ...a });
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
    const sum = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);
    const stmt = OPENING + sum(AUTO) + sum(items) + sum(MANUAL);
    const books = OPENING + sum(AUTO) + sum(items.filter((a) => decisions[a.id] === "approved"));
    const diff = stmt - books, n = c.pending + c.rejected + MANUAL.length;
    return [
      { key: "stmt", label: t("bal.stmt"), value: rsd(stmt) },
      { key: "books", label: t("bal.books"), value: rsd(books) },
      { key: "diff", label: t("bal.diff"), value: rsd(diff), note: diff ? t("bal.open", { n }) : t("bal.zero"), tone: diff ? "warn" as const : "ok" as const },
    ];
  };
  const togglePost = (id: string) => setOpenPost((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ---- Step 0: clients ----
  const overview = ({ go }: StepNav) => {
    const N = (k: string) => t(`need.${k}`);
    const stories = t("need.stories", { returnObjects: true }) as { s: string; g: string; w: string; t: string }[];
    const openActive = c.pending + c.rejected + MANUAL.length;
    const openOf = (x: (typeof CLIENT_ROWS)[number]) => (x.active ? openActive : x.open ?? 0);
    const fmtD = (x: { d: number; m: number }) => (lang === "en" ? `${x.d} ${MON[x.m]}` : lang === "fr" ? `${x.d}/${String(x.m).padStart(2, "0")}` : `${x.d}.${x.m}.`);
    const k = (h: string) => t(`cCols.${h}`);
    const shCols = arr("shCols");
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        <details className="card panel q-panel">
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
          { label: t("kOpen"), value: CLIENT_ROWS.reduce((n, x) => n + openOf(x), 0), tone: "warn" }, { label: t("kDue"), value: fmtD(CLIENT_ROWS[0]), tone: "ai" },
        ]} />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button variant="primary" onClick={() => go(1)}>{t("openBtn")}</Button>} />
          <StackTable
            columns={[
              { label: k("client"), role: "party" }, { label: k("bank") }, { label: k("stmt") }, { label: k("tx"), className: "num" }, { label: k("status"), role: "status" },
              { label: k("open"), className: "num" }, { label: k("due"), role: "date" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENT_ROWS.map((x) => {
              const cls = x.status === "done" ? "approved" : x.status === "waiting" ? "rejected" : "";
              return {
                key: x.client,
                cells: [
                  <strong>{tx(clientById(x.client).name)}</strong>, tx(x.bank), <span className="mono">{x.stmt}</span>, x.tx || "—", <span className={`tag ${cls}`}>{t(`st.${x.status}`)}</span>,
                  x.tx ? openOf(x) : "—", fmtD(x), x.active ? <Button variant="mini" onClick={() => go(1)}>{t("common:actions.open")}</Button> : null,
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
                      <th>{i + 2}</th><td>{r.date}</td><td>{tx(r.payer)}</td><td className="num">{money(r.amount)}</td><td>{r.inv}</td><td className="tick">{r.tick ? "✓" : ""}</td><td className="note">{r.note ? t(`data.sheet.${i}`) : ""}</td>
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
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
      <DataAsOf sources={["bank"]} />
      <div className="grid2">
        <div className="card">
          <div className="card-head"><span className="badge">{t("bankBadge")}</span><h3 className="as-h2">{t("bankTitle")}</h3><p className="muted">{t("bankMeta")}</p></div>
          <StackTable
            columns={[{ label: t("cols.date"), role: "date" }, { label: t("cols.payer"), role: "party" }, { label: t("cols.ref") }, { label: t("cols.amount"), role: "amount", className: "num" }]}
            rows={BANK_PREVIEW.map((r, i) => ({ key: String(i), cells: [r.date, tx(r.payer), r.ref, money(r.amount)] }))}
          />
        </div>
        <div className="card">
          <div className="card-head"><span className="badge erp">{t("erpBadge")}</span><h3 className="as-h2">{t("erpTitle")}</h3><p className="muted">{t("erpMeta")}</p></div>
          <StackTable
            columns={[{ label: t("cols.doc") }, { label: t("cols.customer"), role: "party" }, { label: t("cols.invoice") }, { label: t("cols.amount"), role: "amount", className: "num" }, { label: t("cols.due"), role: "date" }]}
            rows={ERP_PREVIEW.map((r) => ({ key: r.doc, cells: [<span className="mono">{r.doc}</span>, tx(r.customer), r.invoice, money(r.amount), r.due] }))}
          />
        </div>
      </div>
      <Actions back={0} next={2} nextLabel={t("runBtn")} />
    </>
  );

  // ---- Step 2: automatic matches ----
  const autoStep = () => {
    const shown = 10;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <BalanceStrip label={t("bal.label")} items={balanceItems()} />
        <KpiTiles items={[
          { label: t("kTx"), value: STATEMENT_TX }, { label: t("kAuto"), value: AUTO.length, tone: "good" },
          { label: t("kAi"), value: items.length, tone: "ai" }, { label: t("kManual"), value: MANUAL.length, tone: "warn" },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules"><li>{t("rule1")}</li><li>{t("rule2")}</li><li>{t("rule3")}</li></ol>
        </div>
        <div className="card">
          <StackTable
            columns={[{ label: t("cols.payer"), role: "party" }, { label: t("cols.ref") }, { label: t("cols.invoice") }, { label: t("cols.amount"), role: "amount", className: "num" }, { label: t("cols.rule"), role: "status" }]}
            rows={AUTO.slice(0, shown).map((r, i) => ({ key: String(i), cells: [tx(r.payer), <span className="mono">{r.ref}</span>, r.invoice, money(r.amount), <span className="tag approved">#{r.rule}</span>] }))}
          />
          <p className="muted small">{t("shownOf", { a: shown, b: AUTO.length })}</p>
        </div>
        <Actions back={1} next={3} />
      </>
    );
  };

  // ---- Step 3: AI suggestions + review ----
  const aiStep = ({ go }: StepNav) => {
    const A = (k: string) => t(`ai.${k}`);
    const pct = (n: number) => ((n / AI_TEST.cases) * 100).toFixed(1);
    const labels = { approve: t("common:actions.approve"), reject: t("common:template.reject"), undo: t("common:template.undo"), approved: t("common:status.approved"), rejected: t("common:status.rejected") };
    const addSample = () => Q.addSample((id, n) => ({ id, conf: 88, payer: "Papir Plus d.o.o.", amount: 18600, target: `2026-09${n}1 (18.600,00)` }));
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <details className="card panel q-panel">
          <summary>{A("title")}</summary>
          <div>
            <h3 className="sh">{A("promptLabel")}</h3>
            <blockquote className="prompt">{A("prompt")}</blockquote>
            <div className="testcard">
              <span className="tag">{A("testBadge")}</span><h3 className="sh">{A("testTitle")}</h3><p className="muted small">{A("testNote")}</p>
              <KpiTiles items={[
                { label: A("kCases"), value: AI_TEST.cases }, { label: A("kAcc"), value: `${pct(AI_TEST.correct)}%`, tone: "good" }, { label: A("kCorrect"), value: AI_TEST.correct, tone: "good" },
                { label: A("kFp"), value: AI_TEST.falsePos, tone: "warn" }, { label: A("kFn"), value: AI_TEST.falseNeg, tone: "warn" },
              ]} />
              <p className="muted small">{AI_TEST.correct} + {AI_TEST.falsePos} + {AI_TEST.falseNeg} = {AI_TEST.cases}</p>
              <p className="muted small">{A("fpNote")}<br />{A("fnNote")}</p>
              <p className="thr">{A("thr").replace("{t}", String(AI_LOW))}</p>
            </div>
          </div>
        </details>
        <RoleBar role={role} />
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
                const full = withSeed(a), led = full.ledger, seeded = AI.some((x) => x.id === a.id);
                return (
                  <MatchRow key={a.id} id={a.id} kind={t(`${k}.kind`)} state={d ?? ""} flag={a.flag} confidence={a.conf} why={t(`${k}.reason`)}
                    bank={{ party: tx(a.payer), ref: full.ref, date: full.date, amount: rsd(a.amount) }}
                    ledger={led ? { party: tx(led.party), doc: led.doc, ref: led.invoice, amount: rsd(led.amount), note: led.note } : seeded ? null : { party: tx(a.payer), ref: a.target, amount: rsd(a.amount) }}
                    actions={<>
                      <DecisionButtons decision={d} role={role} amount={a.amount} labels={labels}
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
        <Actions back={2} next={4} />
      </>
    );
  };

  // ---- Step 4: manual ----
  const manualStep = () => (
    <>
      <StepHeading title={t("s4Title")} lead={t("s4Lead")} />
      <BalanceStrip label={t("bal.label")} items={balanceItems()} />
      <div className="card">
        <StackTable
          columns={[{ label: t("cols.payer"), role: "party" }, { label: t("cols.amount"), role: "amount", className: "num" }, { label: t("cols.ref") }, { label: t("cols.reason") }, { label: t("cols.owner"), role: "status" }]}
          rows={MANUAL.map((m, i) => ({ key: String(i), cells: [tx(m.payer), money(m.amount), tx(m.ref), t(`data.manual.${i}.reason`), <span className="tag">{t(`data.manual.${i}.owner`)}</span>] }))}
        />
      </div>
      <Actions back={3} next={5} />
    </>
  );

  // ---- Step 5: results ----
  const result = () => {
    const manualMin = STATEMENT_TX * 4;
    const autoMin = items.length * 2 + MANUAL.length * 4 + 2;
    const savedPct = Math.round((1 - autoMin / manualMin) * 100);
    const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
    const nf = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
    const S = (k: string) => t(`sol.${k}`);
    const I = (k: string) => t(`impact.${k}`);
    const months = arr("impact.months");
    const rows = t("sol.rows", { returnObjects: true }) as { c: string; k: string; f: string; cur: string; tol: string }[];
    const reasons = t("impact.reasons", { returnObjects: true }) as { r: string; p: string; f: string }[];
    const metric = (key: keyof typeof IMPACT, unit: string, cls: string) => {
      const v = IMPACT[key], max = Math.max(...v);
      return (
        <div className="imp" key={key}>
          <h4>{I(`m.${key}`)}</h4>
          <ol className="imp-cols">
            {v.map((x, i) => <li key={i}><span className={`imp-bar ${cls}`} style={{ "--h": `${Math.max(6, Math.round((x / max) * 100)) * 0.55}px` } as CSSProperties} /><b>{nf(x)}{unit}</b><small>{months[i]}</small></li>)}
          </ol>
        </div>
      );
    };
    const rowsLog = log.map((e, n): AuditRow => {
      if (e.kind !== "decision") return sysRow(e, lang, String(n));
      const a = items.find((x) => x.id === e.id)!;
      return {
        key: String(n), time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
        action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : e.action === "approved" ? "approved" : "rejected",
        title: t(`data.ai.${textKey(a.id)}.kind`), subject: `${tx(a.payer)}, ${money(a.amount)} RSD`, by: t("auditUser"),
        change: changeText(e.before, e.after, lang), badge: e.bulk ? q(lang, "bulk") : undefined,
      };
    });
    return (
      <>
        <StepHeading title={t("s5Title")} lead={t("s5Lead")} />
        <KpiTiles items={[
          { label: t("kTx"), value: STATEMENT_TX }, { label: t("kAuto"), value: `${AUTO.length} (${Math.round((AUTO.length / STATEMENT_TX) * 100)}%)`, tone: "good" },
          { label: t("kApproved"), value: `${c.approved} / ${items.length}`, tone: "ai" }, { label: t("kManual"), value: MANUAL.length + c.rejected, tone: "warn" },
          { label: t("common:kpi.timeSaved"), value: `${savedPct}%`, tone: "good" },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{fmt(manualMin)}</b></div>
              <div className="bar"><label>{t("common:time.auto")}</label><div><span className="b-auto" style={{ "--w": `${(autoMin / manualMin) * 100}%` } as CSSProperties} /></div><b>{fmt(autoMin)}</b></div>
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
          <div className="imp-grid">{metric("hours", " h", "b-auto")}{metric("err", "%", "b-manual")}{metric("auto", "%", "b-auto")}{metric("ovr", "%", "b-ai")}</div>
          <h4>{I("reasonsTitle")}</h4>
          <table className="q-stack">
            <thead><tr><th>{I("rc.reason")}</th><th className="num">{I("rc.share")}</th><th>{I("rc.fix")}</th></tr></thead>
            <tbody>
              {reasons.map((r) => <tr key={r.r}><td data-label={I("rc.reason")}>{r.r}</td><td className="num" data-label={I("rc.share")}>{r.p}%</td><td data-label={I("rc.fix")}>{r.f}</td></tr>)}
            </tbody>
          </table>
        </div>
        <AuditLog rows={rowsLog} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <Actions back={4} extra={<CsvExportButton label={t("common:actions.export")} filename="uskladjivanje-izvod-214.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const stamp = (d: Date) => d.toISOString().replace("T", " ").slice(0, 19);
    const user = en("auditUser");
    const rows: (string | number)[][] = [["source", "payer", "amount_rsd", "matched_to", "status", "decided_at", "decided_by"]];
    AUTO.forEach((r) => rows.push(["rule", r.payer, r.amount.toFixed(2), r.invoice, "auto", "", ""]));
    items.forEach((a) => rows.push(["ai", a.payer, a.amount.toFixed(2), a.target, decisions[a.id] || "pending", "", ""]));
    MANUAL.forEach((m) => rows.push(["manual", m.payer, m.amount.toFixed(2), "", "open", "", ""]));
    log.slice().reverse().forEach((e) => {
      if (e.kind !== "decision") { rows.push(["audit_log", "", "", "", sysText(e, "en"), stamp(e.at), user]); return; }
      const a = items.find((x) => x.id === e.id)!;
      rows.push(["audit_log", a.payer, a.amount.toFixed(2), a.target, `${e.action} (${changeText(e.before, e.after, "en").replace("→", "->")}${e.bulk ? ", bulk" : ""})`, stamp(e.at), user]);
    });
    return rows;
  };

  const labels = arr("steps");
  const steps = [overview, importStep, autoStep, aiStep, manualStep, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="br"><ModulePage title={t("appName")} helpTo="/bank-reconciliation/help/" steps={steps} /></div>;
}

/** Back / Next buttons; `extra` replaces Next (the CSV export on the last step). */
function Actions({ back, next, nextLabel, extra }: { back?: number; next?: number; nextLabel?: string; extra?: ReactNode }) {
  const { t } = useTranslation("bank-reconciliation");
  const { go } = useStepNav();
  return (
    <div className="actions">
      {back !== undefined && <Button onClick={() => go(back)}>{t("common:actions.backArrow")}</Button>}
      {extra ?? (next !== undefined && <Button variant="primary" onClick={() => go(next)}>{nextLabel ?? t("common:actions.nextArrow")}</Button>)}
    </div>
  );
}

export default function BankReconciliation() {
  return moduleRoutes("bank-reconciliation", <ApiScreen load={api.bankReconciliation.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
