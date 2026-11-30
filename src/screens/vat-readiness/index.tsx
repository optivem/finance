import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { StackTable } from "@/module-template/StackTable";
import { useDecisions } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import type { VatDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Diff, Pair } from "./data";
import { bindData, autoMin, avgReady, calc, diffsOf, effectOf, ledN, manualMin, openOf, ready, sefN, totalN } from "./logic";
import { Help } from "./Help";
import { Privacy } from "./Privacy";
import "./style.css";

const NS = "vat-readiness";
function Readiness({ dto }: { dto: VatDto }) {
  bindData(dto.data);
  const { DIFFS, FIELDS, METRICS, REASON_COUNTS, TEST, THRESHOLD, USER, VAT_CLIENTS } = dto.data;
  const lvl = (c: number) => (c >= 90 ? "high" : c >= THRESHOLD ? "mid" : "low");
  const { t } = useTranslation("vat-readiness");
  const { tx, locale } = useTx();
  const [sel, setSel] = useState<ClientId>("c1");
  const { decisions: dec, log, decide } = useDecisions({ saved: dto.state, save: api.vatReadiness.save });

  const money = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const nm = (id: ClientId) => tx(clientById(id).name);
  const types = (ty: string) => t(`types.${ty}`);
  const readyTag = (p: number) => <strong className={p === 100 ? "vr-ok" : ""}>{p}%</strong>;
  const amt = (p: Pair | null) => (p ? `${money(p[0])} / ${money(p[1])}` : <span className="muted">{t("missing")}</span>);
  const doc = (d: Diff) => <>{tx(d.party)}<small className="vr-sub mono">{d.doc}{d.eur ? ` · ${d.eur} EUR` : ""}</small></>;

  const open = DIFFS.filter((d) => dec[d.id]?.action !== "confirmed").length;
  const counts = () => {
    const approved = DIFFS.filter((d) => dec[d.id]?.action === "confirmed").length;
    const rejected = DIFFS.filter((d) => dec[d.id]?.action === "rejected").length;
    return { approved, rejected, pending: DIFFS.length - approved - rejected };
  };

  // ---- Step 1: clients ----
  const needPanel = () => {
    const N = t("need", { returnObjects: true }) as { need: string; stories: { s: string; g: string; w: string; t: string }[]; inputs: string[]; outputs: string[]; replaces: string };
    return (
      <details className="card panel">
        <summary>{t("needTitle")}</summary>
        <div className="panel-body">
          <h3 className="sh">{t("needNeed")}</h3><p>{N.need}</p>
          <h3 className="sh">{t("needStories")}</h3>
          <ol className="vr-stories">
            {N.stories.map((s) => (
              <li key={s.s}><b>{s.s}</b>
                <dl className="vr-gwt"><dt>{t("gGiven")}</dt><dd>{s.g}</dd><dt>{t("gWhen")}</dt><dd>{s.w}</dd><dt>{t("gThen")}</dt><dd>{s.t}</dd></dl>
              </li>
            ))}
          </ol>
          <div className="grid2 vr-io">
            <div><h3 className="sh">{t("needIn")}</h3><ul>{N.inputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><h3 className="sh">{t("needOut")}</h3><ul>{N.outputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <h3 className="sh">{t("needLayout")}</h3>
          <div className="vr-tblwrap" tabIndex={0}>
            <table className="vr-fields">
              <thead><tr><th>{t("fldName")}</th><th>{t("fldType")}</th><th>{t("fldEx")}</th></tr></thead>
              <tbody>{FIELDS.map(([n, ty, ex]) => <tr key={n}><td className="mono">{n}</td><td className="mono">{ty}</td><td className="mono">{ex}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="vr-replaces"><b>{t("needReplaces")}:</b> {N.replaces}</p>
        </div>
      </details>
    );
  };

  const overview = ({ go }: StepNav) => {
    const avg = avgReady(dec);
    const miss = DIFFS.filter((d) => d.type === "ml").length;
    const hit = VAT_CLIENTS.filter((c) => diffsOf(c.id).length).length;
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        {needPanel()}
        <KpiTiles items={[
          { label: t("kClients"), value: VAT_CLIENTS.length }, { label: t("kDiffs"), value: DIFFS.length, tone: "warn" },
          { label: t("kReady"), value: `${avg}%`, tone: "good" }, { label: t("kDeadline"), value: t("deadlineVal") },
        ]} />
        <InsightLines items={[
          { id: "diffs", label: t("ins.diffsLabel"), text: t("ins.diffsText", { all: DIFFS.length, hit, open, miss }),
            basis: [[t("ins.bAll"), DIFFS.length], [t("ins.bOpen"), open], [t("ins.bMiss"), miss], [t("ins.bHit"), `${hit} / ${VAT_CLIENTS.length}`]] },
          { id: "ready", label: t("ins.readyLabel"), text: t("ins.readyText", { avg }),
            basis: [...VAT_CLIENTS.map((c): [string, string] => [nm(c.id), `${ready(c, dec)}%`]).slice(0, 4), [t("ins.bAvg"), `${avg}%`] as [string, string]] },
        ]} />
        <div className="card">
          <h3>{t("overviewTitle")}</h3>
          <StackTable
            className="vr-overview"
            columns={[
              { label: t("cols.client"), role: "party" }, { label: t("cols.period") }, { label: t("cols.deadline"), role: "date" },
              { label: t("cols.ledger"), className: "num" }, { label: t("cols.sef"), className: "num" }, { label: t("cols.diffs"), className: "num" }, { label: t("cols.ready"), role: "status", className: "num" },
            ]}
            rows={VAT_CLIENTS.map((c) => ({
              key: c.id,
              cells: [<><strong>{nm(c.id)}</strong><small className="vr-sub">{tx(t(`sectors.${c.id}`))}</small></>, t("period"), t("deadlineVal"), ledN(c), sefN(c), openOf(c.id, dec).length, readyTag(ready(c, dec))],
            }))}
          />
        </div>
        <div className="actions"><Button variant="primary" onClick={() => go(1)}>{t("runBtn")}</Button></div>
      </>
    );
  };

  // ---- Step 2: SEF vs ledger ----
  const matching = () => (
    <>
      <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
      <div className="grid2">
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules">{[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`rule${n}`)}</li>)}</ol>
        </div>
        <div className="card">
          <h3>{t("matchTitle")}</h3>
          <div className="vr-bars vr-match">
            {VAT_CLIENTS.map((c) => (
              <div className="vr-bar" key={c.id}><label>{nm(c.id)}</label><div><span className="vr-auto" style={{ width: `${(c.matched / totalN(c)) * 100}%` }} /></div><b>{c.matched} / {totalN(c)}</b></div>
            ))}
          </div>
        </div>
      </div>
      <div className="card">
        <h3>{t("diffTitle")}</h3>
        <StackTable
          className="vr-diffs"
          columns={[
            { label: t("cols.client") }, { label: t("cols.doc"), role: "party" }, { label: t("cols.sefAmt"), role: "amount", className: "num" },
            { label: t("cols.ledAmt"), className: "num" }, { label: t("cols.type"), role: "status" },
          ]}
          rows={DIFFS.map((d) => ({ key: d.id, cells: [nm(d.client), doc(d), amt(d.sef), amt(d.led), <span className={`tag ${d.type === "rc" ? "info" : ""}`}>{types(d.type)}</span>] }))}
        />
      </div>
      <StepActions />
    </>
  );

  // ---- Step 3: AI suggestions ----
  const effect = (d: Diff) => {
    const { inp, out } = effectOf(d);
    const parts: string[] = [];
    if (out) parts.push(`${t("effOut")} ${signed(out)} RSD`);
    if (inp) parts.push(`${t("effIn")} ${signed(inp)} RSD`);
    return parts.length ? parts.join(` ${t("and")} `) : t("effNone");
  };

  const aiSetup = () => {
    const pct = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format((n / TEST.cases) * 100) + "%";
    const row = (label: string, n: number, cls: string) => (
      <div className="vr-bar"><label>{label}</label><div><span className={cls} style={{ width: `${(n / TEST.cases) * 100}%` }} /></div><b>{n} · {pct(n)}</b></div>
    );
    return (
      <details className="card panel">
        <summary>{t("aiSetTitle")}</summary>
        <div className="panel-body">
          <h3 className="sh">{t("promptTitle")}</h3>
          <blockquote className="vr-prompt">{t("prompt")}</blockquote>
          <div className="vr-testcard">
            <span className="tag info">{t("testTitle")}</span>
            <p className="muted small">{t("testNote")}</p>
            <KpiTiles items={[{ label: t("tCases"), value: TEST.cases }, { label: t("tAcc"), value: pct(TEST.correct), tone: "good" }]} />
            <div className="vr-bars vr-testbars">{row(t("tCorrect"), TEST.correct, "vr-auto")}{row(t("tFP"), TEST.fp, "vr-manual")}{row(t("tFN"), TEST.fn, "vr-bad")}</div>
            <p className="vr-thr"><b>{t("tThr", { n: THRESHOLD })}</b></p>
          </div>
        </div>
      </details>
    );
  };

  const suggestions = () => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      <div className="guard">{t("guard")}</div>
      {aiSetup()}
      <div className="ai-list">
        {DIFFS.map((a) => {
          const d = dec[a.id];
          const level = lvl(a.conf);
          return (
            <article key={a.id} className={`ai ${d ? (d.action === "confirmed" ? "approved" : "rejected") : ""} ${level === "low" ? "flag" : ""}`}>
              <div className="ai-row">
                <div className="ai-main">
                  <div className="ai-kind">{types(a.type)}{level === "low" && <> <span className="tag warn">⚠ {t("check")}</span></>}</div>
                  <div className="ai-line"><strong>{nm(a.client)}</strong> · {tx(a.party)} · <span className="mono">{a.doc}</span>{a.eur ? ` · ${a.eur} EUR` : ""}</div>
                  <p className="vr-sug"><b>{t("suggestion")}:</b> {t(`diffs.${a.id}.suggestion`)}</p>
                  <p>{t(`diffs.${a.id}.reason`)}</p>
                  <p className="vr-eff"><b>{t("effect")}:</b> {effect(a)}</p>
                  {level === "low" && <p className="vr-low">{t("lowWarn")}</p>}
                </div>
                <div className="ai-side">
                  <div className={`conf ${level}`}><span style={{ width: `${a.conf}%` }} /></div>
                  <small>{t("confidence")} {a.conf}%</small>
                  <div className="ai-btns">
                    {d ? (
                      <>
                        <span className={`tag ${d.action === "confirmed" ? "approved" : "rejected"}`}>{t(d.action === "confirmed" ? "approved" : "rejected")}</span>
                        <Button variant="link" onClick={() => decide(a.id, "undone", undefined)}>{t("undo")}</Button>
                      </>
                    ) : (
                      <>
                        <Button variant="ok" onClick={() => decide(a.id, "confirmed", undefined)}>{t("approve")}</Button>
                        <Button variant="no" onClick={() => decide(a.id, "rejected", undefined)}>{t("reject")}</Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <StepActions />
    </>
  );

  // ---- Step 4: draft return ----
  const draft = () => {
    const cur = calc(sel, true, dec), raw = calc(sel, false, dec);
    const o = openOf(sel, dec).length, n = diffsOf(sel).length;
    const row = (label: string, a: number, b: number, strong = false) => (
      <tr className={strong ? "total" : ""} key={label}><td>{label}</td><td className="num">{signed(a).replace("+", "")}</td><td className="num">{signed(b).replace("+", "")}</td></tr>
    );
    const keys: [string, string][] = [["3.2", "b32"], ["3.4", "b34"], ["3.6", "b36"], ["3a", "b3a"], ["8a", "b8a"], ["8g", "b8g"], ["8e", "b8e"], ["9", "b9"]];
    return (
      <>
        <StepHeading title={t("s4Title")} lead={t("s4Lead")} />
        <div className="vr-banner" role="note">{t("draftBanner")}</div>
        <div className="tabs" role="group">
          {VAT_CLIENTS.map((c) => <button type="button" key={c.id} className={c.id === sel ? "on" : ""} aria-pressed={c.id === sel} onClick={() => setSel(c.id)}>{nm(c.id)}</button>)}
        </div>
        <p className="muted small">{o ? t("openNote", { o, n }) : t("openNoteNone")}</p>
        <div className="grid2">
          <div className="card">
            <h3>{t("pppdv")}</h3>
            <table className="vr-pppdv">
              <thead><tr><th></th><th className="num">{t("asBooked")}</th><th className="num">{t("draft")}</th></tr></thead>
              <tbody>{row(t("rowOut"), raw.out, cur.out)}{row(t("rowIn"), raw.inp, cur.inp)}{row(t("rowNet"), raw.net, cur.net, true)}</tbody>
            </table>
          </div>
          <div className="card">
            <h3>{t("popdv")}</h3>
            <StackTable
              columns={[{ label: t("box") }, { label: t("descr"), role: "party" }, { label: t("base"), className: "num" }, { label: t("vat"), role: "amount", className: "num" }]}
              rows={keys.map(([k, b]) => ({ key: b, cells: [<strong className="mono">{k}</strong>, t(b), money(cur.b[b][0]), money(cur.b[b][1])] }))}
            />
          </div>
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 5: result ----
  const logRows = (): AuditRow[] => log.map((e, n) => {
    const a = DIFFS.find((x) => x.id === e.id)!;
    return {
      key: `${n}-${e.id}`,
      time: e.at.toLocaleTimeString(locale, { hour12: false }),
      action: e.action,
      actionLabel: t(e.action === "undone" ? "undone" : e.action === "confirmed" ? "approved" : "rejected"),
      title: nm(a.client),
      subject: `${a.doc} · ${types(a.type)}`,
      by: tx(USER),
    };
  });

  const result = () => {
    const c = counts();
    const mTot = VAT_CLIENTS.reduce((s, x) => s + manualMin(x), 0);
    const aTot = VAT_CLIENTS.reduce((s, x) => s + autoMin(x), 0);
    const savedPct = Math.round((1 - aTot / mTot) * 100);
    const fmt = (m: number) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
    const fl = (x: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(x);
    const caught = DIFFS.filter((d) => d.conf < THRESHOLD || d.type === "rc" || d.type === "ms");
    const reasons = t("impact.reasons", { returnObjects: true }) as { reason: string; fix: string }[];
    const months = t("impact.months", { returnObjects: true }) as string[];
    const u = (unit: string, v: number) => (unit === "h" ? `${fl(v)} h` : `${fl(v)}%`);
    return (
      <>
        <StepHeading title={t("s5Title")} lead={t("s5Lead")} />
        <KpiTiles items={[
          { label: t("kDiffsAll"), value: DIFFS.length }, { label: t("kApproved"), value: `${c.approved} / ${DIFFS.length}`, tone: "ai" },
          { label: t("kOpen"), value: c.rejected + c.pending, tone: "warn" }, { label: t("kCheck"), value: DIFFS.filter((d) => d.conf < THRESHOLD).length, tone: "warn" },
          { label: t("kSaved"), value: `${savedPct}%`, tone: "good" },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="vr-bars vr-time">
              {VAT_CLIENTS.map((x) => (
                <div className="vr-bar" key={x.id}><label>{nm(x.id)}</label><div><span className="vr-auto" style={{ width: `${(autoMin(x) / manualMin(x)) * 100}%` }} /></div><b>{fmt(manualMin(x))} → {fmt(autoMin(x))}</b></div>
              ))}
              <p className="vr-permonth">{t("perMonth", { h: fl((mTot - aTot) / 60), avg: fl((mTot - aTot) / 60 / VAT_CLIENTS.length) })}</p>
            </div>
            <p className="muted small">{t("timeNote")}</p>
          </div>
          <div className="card">
            <h3>{t("readyTitle")}</h3>
            <div className="vr-bars vr-ready">
              {VAT_CLIENTS.map((cl) => {
                const o = openOf(cl.id, dec).length, pct = ready(cl, dec);
                return <div className="vr-bar" key={cl.id}><label>{nm(cl.id)}</label><div><span className={o ? "vr-ai" : "vr-auto"} style={{ width: `${pct}%` }} /></div><b>{pct}%{o ? ` · ${o}` : " ✓"}</b></div>;
              })}
            </div>
          </div>
        </div>
        <div className="card">
          <h3>{t("caughtTitle")}</h3>
          <ul className="vr-caught">
            {caught.map((d) => <li key={d.id}><strong>{types(d.type)}</strong> · {nm(d.client)}, {tx(d.party)}{d.conf < THRESHOLD && <> <span className="tag warn">⚠ {t("check")}</span></>}</li>)}
          </ul>
        </div>
        <div className="card">
          <h3>{t("impactTitle")}</h3>
          <p className="muted small">{t("impactNote")}</p>
          <div className="vr-impact">
            {METRICS.map((m) => {
              const first = m.vals[0], last = m.vals[m.vals.length - 1];
              const max = Math.max(...m.vals), w = 18, g = 6;
              return (
                <div className="vr-imp" key={m.id}>
                  <span className="vr-imp-l">{tx(t(`impact.metrics.${m.id}`))}</span>
                  <span className="vr-imp-g">
                    <svg viewBox={`0 0 ${m.vals.length * (w + g) - g} 32`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
                      {m.vals.map((v, i) => <rect key={i} x={i * (w + g)} y={32 - (v / max) * 30} width={w} height={(v / max) * 30} rx={2} className={i === m.vals.length - 1 ? "last" : undefined} />)}
                    </svg>
                  </span>
                  <b className="vr-imp-v">{u(m.unit, first)} → {u(m.unit, last)}</b>
                  <small className="vr-imp-m">{months[0]}–{months[months.length - 1]}: {m.vals.map((v) => fl(v)).join(" · ")}</small>
                </div>
              );
            })}
          </div>
          <h4>{t("impReasons")}</h4>
          <StackTable
            columns={[{ label: t("impReason"), role: "party" }, { label: t("impCount"), role: "amount", className: "num" }, { label: t("impFix") }]}
            rows={reasons.map((r, i) => ({ key: String(i), cells: [r.reason, REASON_COUNTS[i], r.fix] }))}
          />
        </div>
        <AuditLog rows={logRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <div className="grid2">
          <div className="card"><h3>{t("flowTitle")}</h3><ol className="vr-flow">{(t("flow", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ol></div>
          <div className="card"><h3>{t("raiTitle")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
        <Privacy fields={["name", "pib"]} />
        <StepActions extra={<CsvExportButton label={t("export")} filename="vat-readiness-2026-11.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const rows: (string | number)[][] = [["client", "document", "party", "type", "side", "confidence", "suggestion", "status"]];
    DIFFS.forEach((d) => rows.push([clientById(d.client).name, d.doc, d.party, en(`types.${d.type}`), d.side === "p" ? "purchase" : "sales", d.conf + "%", en(`diffs.${d.id}.suggestion`),
      dec[d.id] ? (dec[d.id].action === "confirmed" ? "approved" : "rejected") : "pending"]));
    rows.push([]);
    rows.push(["client", "readiness", "output_vat", "input_vat", "payable_or_refund", "status"]);
    VAT_CLIENTS.forEach((c) => { const r = calc(c.id, true, dec); rows.push([clientById(c.id).name, ready(c, dec) + "%", r.out.toFixed(2), r.inp.toFixed(2), r.net.toFixed(2), "DRAFT for review, never filed"]); });
    rows.push([]);
    rows.push(["client", "document", "", "", "", "action", "user", "timestamp"]);
    log.slice().reverse().forEach((e) => {
      const a = DIFFS.find((x) => x.id === e.id)!;
      const stamp = e.at.toISOString().replace("T", " ").slice(0, 19);
      rows.push([clientById(a.client).name, a.doc, "", "", "", e.action === "undone" ? en("undone") : e.action === "confirmed" ? en("approved") : en("rejected"), USER, stamp]);
    });
    return rows;
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, matching, suggestions, draft, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/vat-readiness/help/" steps={steps} />;
}

export default function VatReadiness() {
  return (
    <Routes>
      <Route index element={<ApiScreen load={api.vatReadiness.get}>{(dto) => <Readiness dto={dto} />}</ApiScreen>} />
      <Route path="help" element={<Help />} />
    </Routes>
  );
}
