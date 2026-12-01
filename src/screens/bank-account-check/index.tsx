import { useState } from "react";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { csvDate, csvNumber } from "@/lib/csv";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { RecordHistory } from "@/module-template/RecordHistory";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ValidationIssue, type IssueSource } from "@/module-template/ValidationIssue";
import { api } from "@/lib/api";
import type { BankAccountDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import { BLOCK_REASONS, type BlockReason } from "./data";
import {
  bindData, callbackProblems, fmtAmount, kpis, parseAccount, rows as buildRows, showAccount, showRaw, D,
  type AccountProblem, type Dec, type LogRow, type Problem, type Row,
} from "./logic";
import "./style.css";

const RISK_TONE = { high: "rejected", medium: "warn", low: "approved" } as const;
const RISK_RANK = { high: 0, medium: 1, low: 2 } as const;
const STATUS_TONE = { held: "warn", released: "approved", blocked: "rejected" } as const;
interface Form { id: string; by: string; spokenTo: string; number: string; readBack: string; reason: BlockReason; problems: Problem[] | null }

function Tracker({ dto }: { dto: BankAccountDto }) {
  bindData(dto.data);
  const { t, i18n } = useTranslation("bank-account-check");
  const { locale, tx } = useTx();
  const lang = langOf(i18n.language);
  const store = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.bankAccountCheck.save });
  const { decisions, log, update } = store;
  const list = buildRows(decisions);
  const K = kpis(list);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [probe, setProbe] = useState("");

  const date = (iso: string) => formatDate(iso, locale);
  const rsd = (n: number) => formatMoney(n, locale, "RSD", { whole: true });
  const cname = (c: ClientId) => tx(clientById(c).name);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];

  // ---- Decisions: every change goes to the decision log ----
  const now = () => new Date();
  const decide = (r: Row, dec: Dec, text: string) => update((s) => ({
    ...s, decisions: { ...s.decisions, [r.c.id]: dec }, log: [{ at: now(), id: r.c.id, action: dec.status, by: dec.by, text }, ...s.log],
  }));
  const undo = (r: Row) => update((s) => {
    const decisions = { ...s.decisions };
    delete decisions[r.c.id];
    return { ...s, decisions, log: [{ at: now(), id: r.c.id, action: "undone", by: D.USER, text: r.status }, ...s.log] };
  });
  const toggle = (r: Row) => {
    if (openId === r.c.id) { setOpenId(null); setForm(null); return; }
    setOpenId(r.c.id);
    setForm({ id: r.c.id, by: D.USER, spokenTo: "", number: "", readBack: "", reason: "denied", problems: null });
  };
  const release = (r: Row) => {
    if (!form) return;
    const problems = callbackProblems(r, form);
    if (problems.length) { setForm({ ...form, problems }); return; }
    const a = parseAccount(form.readBack);
    decide(r, { status: "released", by: form.by, spokenTo: form.spokenTo.trim(), number: form.number.trim(), readBack: a.ok ? showAccount(a.iban) : form.readBack, at: now() }, `${form.spokenTo.trim()} · ${form.number.trim()}`);
    setOpenId(null); setForm(null);
  };
  const block = (r: Row) => {
    if (!form) return;
    decide(r, { status: "blocked", by: form.by, reason: form.reason, spokenTo: form.spokenTo.trim() || undefined, number: form.number.trim() || undefined, at: now() }, form.reason);
    setOpenId(null); setForm(null);
  };

  // ---- Messages: the value seen and what was expected (#108) ----
  const accMsg = (a: AccountProblem, seen: string, id: string, source: IssueSource) => {
    const p = { seen, n: "n" in a ? a.n : 0, exp: "exp" in a ? a.exp : "", bad: "bad" in a ? a.bad : "", cc: "cc" in a ? a.cc : "", got: "seen" in a ? a.seen : "" };
    return <ValidationIssue id={id} alert issue={`acc_${a.code}`} field={t(`acc.${a.code}`, p)} seen={seen} expected={t(`accExp.${a.code}`, p)} source={source} />;
  };
  const problemBox = (r: Row, f: Form) => f.problems && (
    <div className="bc-problems" role="alert" id={`err-${r.c.id}`}>
      {f.problems.map((p) => {
        const v = { seen: p.seen, n: p.n ?? 0, exp: p.exp ?? "", bad: p.bad ?? "", acc: showRaw(r.c.neu), got: p.seen.slice(-2), cc: p.seen.slice(0, 2) };
        const key = p.field === "readBack" && p.code !== "empty" && p.code !== "differs" ? `acc.${p.code}` : `p.${p.field}_${p.code}`;
        const ekey = p.field === "readBack" && p.code !== "empty" && p.code !== "differs" ? `accExp.${p.code}` : `e.${p.field}_${p.code}`;
        return (
          <div key={p.field + p.code} data-problem={`${p.field}_${p.code}`}>
            <ValidationIssue issue={`${p.field}_${p.code}`} field={t(key, v)} seen={p.seen} expected={t(ekey, v)} source="user" mono={p.field !== "spokenTo"} />
          </div>
        );
      })}
    </div>
  );

  // ---- One supplier account change ----
  const accountLine = (label: string, raw: string, bad = false) => (
    <><dt>{label}</dt><dd className={`mono ${bad ? "bc-bad" : ""}`}>{showRaw(raw)}{bad && <> <span className="tag rejected">{t("formatBad")}</span></>}</dd></>
  );
  const resultText = (r: Row) => {
    const { check } = r, reg = check.reg;
    const seen = showRaw(r.c.neu);
    if (!check.format.ok) return null;
    if (check.result === "match") return <p>{t("res.match", { name: tx(reg.name), n: reg.accounts.length })}</p>;
    if (check.result === "other") return <p>{t("res.other", { name: tx(reg.name), holder: tx(check.owner!.name), account: seen })}</p>;
    return <p>{t("res.mismatch", { name: tx(reg.name), n: reg.accounts.length, account: seen })}</p>;
  };

  const card = (r: Row, act: boolean) => {
    const { c, check } = r, reg = check.reg;
    const open = act && openId === c.id;
    const f = form && form.id === c.id ? form : null;
    const fid = (s: string) => `${s}-${c.id}`;
    const sourceNote = t(`src.${r.erp.key}`);
    return (
      <article key={c.id} className={`bc-item risk-${check.risk}`} data-id={c.id} data-status={r.status} data-risk={check.risk}>
        <div className="bc-sum">
          <div className="bc-main">
            <strong>{tx(c.supplier)}</strong>
            <p className="small">{cname(c.client)} · {sourceNote}</p>
            <p className="small bc-tags">
              <span className={`tag ${STATUS_TONE[r.status]}`}>{t(`status.${r.status}`)}</span>
              <span className={`tag ${RISK_TONE[check.risk]}`} data-risk-tag>{check.risk === "high" ? "⚠ " : ""}{t(`risk.${check.risk}`)}</span>
              <span className={`tag ${check.result === "match" ? "approved" : "rejected"}`}>{t(`result.${check.result}`)}</span>
            </p>
            <p className="small muted">{t("changedLine", { date: date(c.changedOn), by: c.changedBy, channel: t(`channel.${c.channel}`) })}</p>
          </div>
          {act && <Button variant="ghost" className="bc-open" aria-expanded={open} aria-controls={fid("panel")} onClick={() => toggle(r)}>{open ? t("close") : r.status === "held" ? t("openCall") : t("open")}</Button>}
        </div>
        <dl className="bc-acc">
          {accountLine(t("oldAccount"), c.old)}
          {accountLine(t("newAccount"), c.neu, !check.format.ok)}
        </dl>
        {!check.format.ok && accMsg(check.format, c.neu, fid("fmt"), "erp")}
        {resultText(r)}
        {check.result !== "match" && check.format.ok && (
          <p className="small muted">{t("registered", { name: tx(reg.name) })} <span className="mono">{reg.accounts.map(showAccount).join(" · ")}</span></p>
        )}
        <p className="small"><b>{t("riskWhyLabel")}</b> {t(`why.${check.riskWhy}`, { amount: rsd(D.HIGH_AMOUNT) })}</p>
        <StackTable
          columns={[{ label: t("cols.invoice"), role: "party" }, { label: t("cols.due"), role: "date" }, { label: t("cols.amount"), role: "amount", className: "num" }]}
          rows={c.payments.map((p) => ({ key: p.invoice, cells: [<span className="mono">{p.invoice}</span>, date(p.due), fmtAmount(p, locale)] }))}
        />
        <p className="small muted">{r.status === "held" ? t("heldLine", { count: c.payments.length }) : r.status === "released" ? t("releasedLine", { count: c.payments.length }) : t("blockedLine", { count: c.payments.length })}</p>
        {act && r.dec && (
          <div className="bc-done" data-decision={r.status}>
            <p className="small">{r.status === "released"
              ? t("doneReleased", { by: tx(r.dec.by), who: r.dec.spokenTo, number: r.dec.number, account: r.dec.readBack })
              : t("doneBlocked", { by: tx(r.dec.by), reason: t(`reason.${r.dec.reason}`) })}</p>
            <Button variant="ghost" data-act="undo" onClick={() => undo(r)}>{t("common:template.undo")}</Button>
          </div>
        )}
        {open && f && r.status === "held" && (
          <div className="bc-panel" id={fid("panel")}>
            <div className="bc-reg">
              <p><b>{t("callTitle")}</b></p>
              <p>{t("registerNumber", { name: tx(reg.name), city: tx(reg.city) })} <b className="mono" data-register-number>{reg.phone}</b></p>
              <p className="muted small">{t("letterNumber")} <span className="mono bc-strike">{c.letterPhone}</span> {t("letterWarn")}</p>
            </div>
            <div className="bc-fields">
              <label htmlFor={fid("by")}>{t("calledBy")}
                <select id={fid("by")} value={f.by} data-field="by" onChange={(e) => setForm({ ...f, by: e.target.value })}>
                  {D.CALLERS.map((n) => <option key={n} value={n}>{tx(n)}</option>)}
                </select>
              </label>
              <label htmlFor={fid("who")}>{t("spokenTo")}
                <input id={fid("who")} value={f.spokenTo} data-field="who" autoComplete="off" placeholder={t("spokenToPh")} aria-invalid={!!f.problems?.some((p) => p.field === "spokenTo")}
                  onChange={(e) => setForm({ ...f, spokenTo: e.target.value, problems: null })} />
              </label>
              <label htmlFor={fid("num")}>{t("numberDialled")}
                <input id={fid("num")} value={f.number} data-field="number" autoComplete="off" inputMode="tel" placeholder={reg.phone} aria-invalid={!!f.problems?.some((p) => p.field === "number")}
                  onChange={(e) => setForm({ ...f, number: e.target.value, problems: null })} />
              </label>
              <label htmlFor={fid("rb")}>{t("readBack")}
                <input id={fid("rb")} value={f.readBack} data-field="readback" autoComplete="off" placeholder={showRaw(c.neu)} aria-invalid={!!f.problems?.some((p) => p.field === "readBack")}
                  onChange={(e) => setForm({ ...f, readBack: e.target.value, problems: null })} />
              </label>
            </div>
            {problemBox(r, f)}
            <div className="bc-btns">
              <Button variant="mini" data-act="release" onClick={() => release(r)}>{t("release", { count: c.payments.length })}</Button>
            </div>
            <div className="bc-fields">
              <label htmlFor={fid("why")}>{t("blockReason")}
                <select id={fid("why")} value={f.reason} data-field="reason" onChange={(e) => setForm({ ...f, reason: e.target.value as BlockReason })}>
                  {BLOCK_REASONS.map((b) => <option key={b} value={b}>{t(`reason.${b}`)}</option>)}
                </select>
              </label>
            </div>
            <div className="bc-btns">
              <Button variant="ghost" data-act="block" onClick={() => block(r)}>{t("block")}</Button>
              <Button variant="ghost" onClick={() => toggle(r)}>{t("common:template.cancel")}</Button>
            </div>
            <p className="small muted">{t("simNote")}</p>
          </div>
        )}
        <RecordHistory rows={auditRows()} id={c.id} />
      </article>
    );
  };

  const kpiTiles = () => (
    <KpiTiles items={[
      { label: t("kDetected"), value: <span data-kpi="detected">{K.detected}</span> },
      { label: t("kHeld"), value: <><span data-kpi="held">{K.heldPayments}</span><small className="bc-kpi-sub">{rsd(K.heldRsd)}</small></>, tone: K.held ? "warn" : "good" },
      { label: t("kHigh"), value: <span data-kpi="high">{K.high}</span>, tone: K.high ? "warn" : "good" },
      { label: t("kDone"), value: <span data-kpi="done">{K.released + K.blocked}</span>, tone: "good" },
    ]} />
  );

  const sorted = [...list].sort((a, b) => (a.status === "held" ? 0 : 1) - (b.status === "held" ? 0 : 1) || RISK_RANK[a.check.risk] - RISK_RANK[b.check.risk]);

  // ---- Step 1: changes found ----
  const probeRes = probe.trim() ? parseAccount(probe) : null;
  const probeOwner = probeRes?.ok ? D.REGISTER.find((r) => r.accounts.includes(probeRes.iban)) : undefined;
  const changes = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead", { date: date(D.LAST_IMPORT) })} />
      {kpiTiles()}
      <div className="bc-items" data-list="changes">{sorted.map((r) => card(r, false))}</div>
      <div className="card bc-probe">
        <h3>{t("probeTitle")}</h3>
        <p className="small muted">{t("probeLead")}</p>
        <label htmlFor="bc-probe">{t("probeLabel")}
          <input id="bc-probe" value={probe} autoComplete="off" placeholder="265-1040310000123-77" data-probe onChange={(e) => setProbe(e.target.value)} aria-invalid={!!probeRes && !probeRes.ok} />
        </label>
        {probeRes && !probeRes.ok && accMsg(probeRes, probe.trim(), "probe-err", "user")}
        {probeRes?.ok && (
          <div className="bc-ok" role="status" data-probe-ok>
            <p><b>{t(`probe.${probeRes.kind}`)}</b></p>
            <p className="small">{t("probeIban")} <span className="mono">{probeRes.iban}</span></p>
            <p className="small">{probeOwner ? t("probeOwner", { name: tx(probeOwner.name) }) : t("probeNone")}</p>
          </div>
        )}
      </div>
      <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("toCall")}</Button></div>
    </>
  );

  // ---- Step 2: call-back, release or block ----
  const callback = ({ go }: StepNav) => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead")} actions={<CsvExportButton variant="mini" label={t("common:actions.export")} filename={`bank-account-check-${D.TODAY}.csv`} rows={csvRows} />} />
      {kpiTiles()}
      <div className="bc-items" data-list="callback">{sorted.map((r) => card(r, true))}</div>
      <div className="actions">
        <Button onClick={() => go(0)}>{t("common:actions.backArrow")}</Button>
        <Button variant="primary" onClick={() => go(2)}>{t("common:actions.nextArrow")}</Button>
      </div>
    </>
  );

  // ---- Step 3: log and export ----
  const byId = new Map(list.map((r) => [r.c.id, r]));
  const auditRows = (): AuditRow[] => log.map((e, n) => {
    const r = byId.get(e.id);
    const tone = e.action === "released" ? "approved" : e.action === "blocked" ? "rejected" : "warn";
    const change = e.action === "blocked" ? t(`reason.${e.text}`) : e.action === "undone" ? `${t(`status.${e.text}`)} → ${t("status.held")}` : e.text;
    return {
      key: String(n), recordId: e.id, time: formatTime(e.at, locale, true), action: e.action, actionLabel: t(`audit.${e.action}`), tone,
      title: r ? tx(r.c.supplier) : e.id, subject: r ? cname(r.c.client) : undefined, by: tx(e.by), change,
    };
  });

  const csvRows = () => {
    const c = (k: string) => t(`csv.${k}`);
    const stamp = (d: Date) => csvDate(new Date(d), true);
    const out: (string | number)[][] = [[c("changes")], [c("client"), c("erp"), c("supplier"), c("registerId"), c("oldAccount"), c("newAccount"), c("changedOn"), c("changedBy"), c("channel"), c("registerCheck"), c("risk"), c("held"), c("heldAmount"), c("status"), c("calledBy"), c("spokenTo"), c("number"), c("readBack"), c("reason")]];
    list.forEach((r) => out.push([
      clientById(r.c.client).name, r.erp.system, r.c.supplier, r.c.regId, showRaw(r.c.old), showRaw(r.c.neu), r.c.changedOn, r.c.changedBy, t(`channel.${r.c.channel}`),
      t(`result.${r.check.result}`), t(`risk.${r.check.risk}`), r.c.payments.length, csvNumber(r.total, lang, 0), t(`status.${r.status}`),
      r.dec?.by ?? "", r.dec?.spokenTo ?? "", r.dec?.number ?? "", r.dec?.readBack ?? "", r.dec?.reason ? t(`reason.${r.dec.reason}`) : "",
    ]));
    out.push([]);
    out.push([c("audit")]);
    out.push([c("time"), c("supplier"), c("client"), c("action"), c("by"), c("detail")]);
    log.slice().reverse().forEach((e) => {
      const r = byId.get(e.id);
      out.push([stamp(e.at), r?.c.supplier ?? e.id, r ? clientById(r.c.client).name : "", t(`audit.${e.action}`), e.by, e.action === "blocked" ? t(`reason.${e.text}`) : e.text ?? ""]);
    });
    return out;
  };

  const result = () => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      {kpiTiles()}
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <div className="card"><h3>{t("rulesTitle")}</h3><ul className="rai">{arr("rules").map((s) => <li key={s}>{s}</li>)}</ul></div>
      <Actions extra={<CsvExportButton label={t("common:actions.export")} filename={`bank-account-check-${D.TODAY}.csv`} rows={csvRows} />} />
    </>
  );

  const labels = arr("steps");
  const steps = [changes, callback, result].map((render, n) => ({ label: labels[n], render }));
  return <div className="bc"><ModulePage title={t("appName")} helpTo="/bank-account-check/help/" steps={steps} /></div>;
}

/** Back button; `extra` sits where Next would be. */
function Actions({ extra }: { extra: React.ReactNode }) {
  const { t } = useTranslation("bank-account-check");
  const { go } = useStepNav();
  return <div className="actions"><Button onClick={() => go(1)}>{t("common:actions.backArrow")}</Button>{extra}</div>;
}

export default function BankAccountCheck() {
  return moduleRoutes("bank-account-check", <ApiScreen load={api.bankAccountCheck.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
