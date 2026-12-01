import type { CSSProperties } from "react";
import { FIRST_VISIT } from "@/lib/demoVisit";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ConfidenceMeter } from "@/module-template/confidence";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import { useTx } from "@/i18n/useTx";
import { clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { DecisionButtons, pageAction } from "@/module-template/DecisionButtons";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { PrintButton, PrintHeader } from "@/module-template/PrintButton";
import { formatDate, formatDuration, formatNumber, formatMoney, formatMonth, formatPct, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { useDecisionStore, type Decision, type LogAction } from "@/module-template/useDecisions";
import { HOME_COUNTRY, countryRules, filingDeadline, interestPct, isCountry, ratePct, type AppliedRules, type CountryCode } from "@/lib/country-rules";
import { CountrySwitch } from "@/lib/country-rules/CountrySwitch";
import { api } from "@/lib/api";
import type { VatDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Diff, Pair } from "./data";
import { Diff as DiffMark, ValidationIssue } from "@/module-template/ValidationIssue";
import { BOX_ORDER, SLOT, bindData, autoMin, avgReady, boxPct, calc, diffsOf, docGap, effectOf, ledN, manualMin, needsRecord, netAll, openOf, ready, recAmount, recBox, recDone, recSummary, recordsOf, rulesOf, sefN, sumKey, totalN, type VatExtra, type VatLog } from "./logic";
import { Privacy } from "./Privacy";
import { SourceTrail } from "@/module-template/SourceTrail";
import { overridesOf } from "@/screens/client-setup/logic";
import { missingOf, resolve, useMappingBook } from "@/lib/mapping";
import { MappingUsed } from "@/module-template/MappingUsed";
import "./style.css";

function Readiness({ dto }: { dto: VatDto }) {
  bindData(dto.data);
  const { DIFFS, FIELDS, METRICS, OVERRIDES, PERIOD_END, REASON_COUNTS, TEST, THRESHOLD, USER, VAT_CLIENTS } = dto.data;
  const lvl = (c: number) => (c >= 90 ? "high" : c >= THRESHOLD ? "mid" : "low");
  const { t } = useTranslation("vat-readiness");
  const { tx, locale } = useTx();
  const [sel, setSel] = useClient("c1", VAT_CLIENTS.map((c) => c.id)); // the shared client choice (#128)
  // #109: our VAT codes are translated to the POPDV boxes with the code mapping hub (Serbian return only).
  const book = useMappingBook();
  const popdvFields = () => (book ? ["OV20", "OV10", "RC20", "PV20", "PV10"].map((v) => resolve(book, sel, "popdv", "vat", v)) : []);
  const store = useDecisionStore<Decision, VatLog, VatExtra>({ saved: dto.state, save: api.vatReadiness.save }, { country: HOME_COUNTRY, rec: {} });
  const { decisions: dec, log, update } = store;
  const decide = (id: string, action: LogAction) => {
    const entry = (): VatLog => ({ at: new Date(), id, action });
    if (action === "undone") store.undo(id, entry); else store.decide(id, { action }, entry);
  };
  // The country whose pack the screen calculates with; every switch is logged.
  const country: CountryCode = isCountry(store.state.country) ? store.state.country : HOME_COUNTRY;
  const setCountry = (to: CountryCode) => update((s) => ({ ...s, country: to, log: [{ at: new Date(), id: "country", action: "country", meta: { from: s.country ?? HOME_COUNTRY, to } }, ...s.log] }));
  const rec = store.state.rec ?? {};
  const setRec = (key: string, on: boolean) => update((s) => ({ ...s, rec: { ...s.rec, [key]: on }, log: [{ at: new Date(), id: key, action: on ? "recSubmit" : "recWithdraw" }, ...s.log] }));
  /** The VAT records step exists for Serbia only (evidencija PDV on SEF). */
  const isRS = country === "RS";
  const pack = countryRules(country);
  const cur = pack.currency;

  let regions: Intl.DisplayNames | null = null;
  try { regions = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* codes only */ }
  const countryName = (c: CountryCode) => regions?.of(c) ?? c;
  const num = (n: number, max = 2) => formatNumber(Number(n.toFixed(max)) || 0, locale, 0, max);
  const pctF = (n: number) => num(n, 2);
  const dateF = (iso: string) => formatDate(iso, locale);
  /** Names from a pack (form names, legal basis) are shown as-is; Serbian ones follow the display script. */
  const native = (s: string) => (pack.code === "RS" ? tx(s) : <span lang={pack.code.toLowerCase()}>{s}</span>);
  const deadline = dateF(filingDeadline(pack, PERIOD_END));
  const periodLabel = pack.filing.period === "monthly" ? t("period") : t("periodQ");
  const switcher = () => <CountrySwitch value={country} onChange={setCountry} label={t("cr.switchLabel")} locale={locale} />;
  const money = (n: number) => formatMoney(n, locale);
  const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const nm = (id: ClientId) => tx(clientById(id).name);
  const types = (ty: string) => t(`types.${ty}`);
  const readyTag = (p: number) => <strong className={p === 100 ? "vr-ok" : ""}>{formatPct(p, locale)}</strong>;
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
      <details className="card panel" open={FIRST_VISIT}>
        <summary>{t("needTitle")}</summary>
        <div className="panel-body">
          <h3 className="sh">{t("needNeed")}</h3><p>{N.need}</p>
          <h3 className="sh">{t("needStories")}</h3>
          <ol className="stories">
            {N.stories.map((s) => (
              <li key={s.s}><b>{s.s}</b>
                <dl className="gwt"><dt>{t("gGiven")}</dt><dd>{s.g}</dd><dt>{t("gWhen")}</dt><dd>{s.w}</dd><dt>{t("gThen")}</dt><dd>{s.t}</dd></dl>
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
              <tbody>{FIELDS.map(([n, ty, ex]) => <tr key={n}><td className="mono">{n}</td><td>{ty}</td><td>{ex}</td></tr>)}</tbody>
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
        {switcher()}
        <div className="vr-kpis"><KpiTiles items={[
          { label: t("common:kpi.clients"), value: VAT_CLIENTS.length }, { label: t("kDiffs"), value: DIFFS.length, state: { done: DIFFS.length - open, total: DIFFS.length, attention: open } },
          { label: t("kReady"), value: formatPct(avg, locale), state: { done: VAT_CLIENTS.filter((c) => ready(c, dec) === 100).length, total: VAT_CLIENTS.length } }, { label: t("kDeadline"), value: deadline },
          { label: t("kNet"), value: `${signed(netAll(dec, country)).replace("+", "")} ${cur}` },
        ]} /></div>
        <InsightLines items={[
          { id: "diffs", label: t("ins.diffsLabel"), text: t("ins.diffsText", { all: DIFFS.length, hit, open, miss }),
            basis: [[t("ins.bAll"), DIFFS.length], [t("ins.bOpen"), open], [t("ins.bMiss"), miss], [t("ins.bHit"), `${hit} / ${VAT_CLIENTS.length}`]] },
          { id: "ready", label: t("ins.readyLabel"), text: t("ins.readyText", { avg }),
            basis: [...VAT_CLIENTS.map((c): [string, string] => [nm(c.id), formatPct(ready(c, dec), locale)]).slice(0, 4), [t("ins.bAvg"), formatPct(avg, locale)] as [string, string]] },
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
              cells: [<><strong>{nm(c.id)}</strong><small className="vr-sub">{tx(t(`sectors.${c.id}`))}</small></>, periodLabel, deadline, ledN(c), sefN(c), openOf(c.id, dec).length, readyTag(ready(c, dec))],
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
          <div className="bars vr-match">
            {VAT_CLIENTS.map((c) => {
              const all = totalN(c), un = all - c.matched;
              return (
                <div className="bar" key={c.id} data-unmatched={un}>
                  <label>{nm(c.id)}</label>
                  <div role="img" aria-label={t("matchAlt", { matched: c.matched, all, open: un })}>
                    <span className="b-auto" style={{ "--w": `${(c.matched / all) * 100}%` } as CSSProperties} />
                    {un > 0 && <span className="vr-b-warn" style={{ "--w": `${(un / all) * 100}%` } as CSSProperties} />}
                  </div>
                  <b>{c.matched} / {all}</b>
                </div>
              );
            })}
          </div>
          <p className="muted small vr-legend"><span><i className="b-auto" />{t("cols.matched")}</span><span><i className="vr-b-warn" />{t("matchOpen")}</span></p>
        </div>
      </div>
      <div className="card">
        <h3>{t("diffTitle")}</h3>
        <StackTable
          className="vr-diffs"
          columns={[
            { label: t("cols.client") }, { label: t("cols.doc"), role: "party" },
            { label: t("cols.sefNet"), className: "num" }, { label: t("cols.sefVat"), className: "num" },
            { label: t("cols.ledNet"), className: "num" }, { label: t("cols.ledVat"), className: "num" },
            { label: t("cols.diffAmt"), role: "amount", className: "num vr-dcol" }, { label: t("cols.type"), role: "status" },
          ]}
          rows={DIFFS.map((d) => {
            const one = (p: Pair | null, i: 0 | 1) => (p ? money(p[i]) : <span className="muted">{t("missing")}</span>);
            const dNet = (d.led?.[0] ?? 0) - (d.sef?.[0] ?? 0), dVat = (d.led?.[1] ?? 0) - (d.sef?.[1] ?? 0);
            return {
              key: d.id,
              cells: [nm(d.client), doc(d), one(d.sef, 0), one(d.sef, 1), one(d.led, 0), one(d.led, 1),
                <><strong>{signed(dVat)}</strong><small className="vr-sub">{t("diffNet", { v: signed(dNet) })}</small></>,
                <span className={`tag ${d.type === "rc" ? "info" : ""}`}>{types(d.type)}</span>],
            };
          })}
        />
      </div>
      <StepActions />
    </>
  );

  // ---- Step 3: AI suggestions ----
  const effect = (d: Diff) => {
    const { inp, out } = effectOf(d, rulesOf(d.client, country));
    const parts: string[] = [];
    if (out) parts.push(`${t("effOut")} ${signed(out)} ${cur}`);
    if (inp) parts.push(`${t("effIn")} ${signed(inp)} ${cur}`);
    return parts.length ? parts.join(` ${t("and")} `) : t("effNone");
  };

  const aiSetup = () => {
    const pct = (n: number) => formatPct((n / TEST.cases) * 100, locale, 1);
    const row = (label: string, n: number, cls: string) => (
      <div className="bar"><label>{label}</label><div><span className={cls} style={{ "--w": `${(n / TEST.cases) * 100}%` } as CSSProperties} /></div><b>{n} · {pct(n)}</b></div>
    );
    return (
      <details className="card panel" open={FIRST_VISIT}>
        <summary>{t("aiSetTitle")}</summary>
        <div className="panel-body">
          <h3 className="sh">{t("promptTitle")}</h3>
          <blockquote className="prompt">{t("prompt")}</blockquote>
          <div className="testcard">
            <span className="tag info">{t("testTitle")}</span>
            <p className="muted small">{t("testNote")}</p>
            <KpiTiles items={[{ label: t("tCases"), value: TEST.cases }, { label: t("tAcc"), value: pct(TEST.correct) }]} />
            <div className="bars testbars">{row(t("tCorrect"), TEST.correct, "b-auto")}{row(t("tFP"), TEST.fp, "b-manual")}{row(t("tFN"), TEST.fn, "b-bad")}</div>
            <p className="thr"><b>{t("tThr", { n: THRESHOLD })}</b></p>
          </div>
        </div>
      </details>
    );
  };

  // SEF against the ledger, side by side with the difference marked (#108); a missing side shows as missing.
  const cmpIssue = (a: Diff) => {
    if (a.type === "rc" || a.type === "wp") return null;
    const side = (p: Pair | null, o: Pair | null) => (p ? <><DiffMark value={money(p[0])} other={o ? money(o[0]) : ""} /> / <DiffMark value={money(p[1])} other={o ? money(o[1]) : ""} /></> : <span className="muted">{t("missing")}</span>);
    const net = (a.led?.[0] ?? 0) - (a.sef?.[0] ?? 0), vat = (a.led?.[1] ?? 0) - (a.sef?.[1] ?? 0);
    return <ValidationIssue tone="warn" issue={`cmp_${a.type}`} field={t("cmp")}
      compare={{ a: { source: "sef", value: side(a.sef, a.led) }, b: { source: "ledger", value: side(a.led, a.sef) }, diff: `${money(net)} / ${money(vat)}` }} />;
  };

  const suggestions = () => (
    <>
      <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
      <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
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
                  {cmpIssue(a)}
                  <p className="vr-sug"><b>{t("suggestion")}:</b> {t(`diffs.${a.id}.suggestion`)}</p>
                  <p>{t(`diffs.${a.id}.reason`)}</p>
                  <p className="vr-eff"><b>{t("effect")}:</b> {effect(a)}</p>
                  {level === "low" && <p className="vr-low">{t("lowWarn")}</p>}
                </div>
                <div className="ai-side">
                  <ConfidenceMeter value={a.conf} label={t("common:kpi.confidence")} />
                  <DecisionButtons decision={d ? (d.action === "confirmed" ? "accepted" : "rejected") : null}
                    labels={{ accept: t("common:actions.approve"), reject: t("common:template.reject"), undo: t("common:template.undo"), accepted: t("common:status.approved"), rejected: t("common:status.rejected") }}
                    onAccept={() => decide(a.id, "confirmed")} onReject={() => decide(a.id, "rejected")} onUndo={() => decide(a.id, "undone")} />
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
    const rules = rulesOf(sel, country);
    const now = calc(sel, true, dec, rules), raw = calc(sel, false, dec, rules);
    const o = openOf(sel, dec).length, n = diffsOf(sel).length;
    const row = (label: string, a: number, b: number, strong = false) => (
      <tr className={strong ? "total" : ""} key={label}><td>{label}</td><td className="num">{signed(a).replace("+", "")}</td><td className="num">{signed(b).replace("+", "")}</td></tr>
    );
    return (
      <>
        <StepHeading title={t("s4Title")} lead={t("s4Lead")} actions={<PrintButton variant="default" className={pageAction(false)} />} />
        <PrintHeader title={`${pack.code === "RS" ? tx(pack.vatReturn.name) : pack.vatReturn.name} · ${pack.code === "RS" ? tx(pack.vatReturn.detail) : pack.vatReturn.detail} · ${t("draft")}`} client={nm(sel)}
          period={pack.filing.period === "monthly" ? formatMonth(`${PERIOD_END}-15`, locale, { long: true }) : periodLabel} asOf={formatDate(`${PERIOD_END}-30`, locale)} />
        <div className="vr-banner" role="note">{t("draftBanner")}</div>
        <div className="tabs noprint" role="group">
          {VAT_CLIENTS.map((c) => <button type="button" key={c.id} className={c.id === sel ? "on" : ""} aria-pressed={c.id === sel} onClick={() => setSel(c.id)}>{nm(c.id)}</button>)}
        </div>
        <p className="muted small">{o ? t("openNote", { o, n }) : t("openNoteNone")}</p>
        <div className="noprint">{switcher()}</div>
        <div className="vr-withrules">
        <div className="vr-results">
          <div className="card">
            <h3>{native(pack.vatReturn.name)} · {t("pppdv")} <small className="muted">{cur}</small></h3>
            <table className="vr-pppdv">
              <thead><tr><th></th><th className="num">{t("asBooked")}</th><th className="num">{t("draft")}</th></tr></thead>
              <tbody>{row(t("rowOut"), raw.out, now.out)}{row(t("rowIn"), raw.inp, now.inp)}{row(t("rowNet"), raw.net, now.net, true)}</tbody>
            </table>
          </div>
          <div className="card">
            <h3>{native(pack.vatReturn.detail)} · {t("popdv")}</h3>
            {country === "RS" && book && <MappingUsed fields={popdvFields()} target={pack.vatReturn.detail} client={tx(clientById(sel).name)} />}
            {country === "RS" && missingOf(popdvFields()).length > 0 ? null : <StackTable
              className="vr-boxes"
              columns={[{ label: `${t("box")} · ${t("descr")}`, role: "party" }, { label: t("base"), className: "num" }, { label: t("vat"), role: "amount", className: "num" }]}
              rows={BOX_ORDER.map((b) => {
                const bx = pack.vatReturn.boxes[SLOT[b].slot];
                return { key: b, cells: [<><strong className="mono vr-code">{bx.code}</strong> {t(b, { r: pctF(boxPct(rules, b)) })}<small className="vr-sub">{native(bx.label)}</small></>, money(now.b[b][0]), <>{money(now.b[b][1])}<SourceTrail figure={`vat:${b}`} amount={now.b[b][1]} label={`${bx.code} · ${t(b, { r: pctF(boxPct(rules, b)) })}`} client={sel} currency={cur} /></>] };
              })}
            />}
          </div>
        </div>
        {rulesPanel(rules)}
        </div>
        <StepActions />
      </>
    );
  };

  // "Rules in use": what the draft above is calculated with, so the viewer sees the switch is real.
  const rulesPanel = (rules: AppliedRules) => {
    const I = rules.interest;
    const ovr = OVERRIDES?.[sel];
    return (
      <aside className="card vr-rules" aria-labelledby="vr-rules-h">
        <h3 id="vr-rules-h">{t("cr.title")}</h3>
        <p className="muted small">{t("cr.lead", { country: countryName(country) })}</p>
        <dl className="vr-rules-dl">
          <dt>{t("cr.rates")}</dt>
          <dd><ul>{rules.vat.rates.map((r) => {
            const changed = rules.base.vat.rates.find((x) => x.category === r.category)!.pct !== r.pct;
            return <li key={r.category}>{t(`cr.cat.${r.category}`)}: <b>{pctF(r.pct)}%</b>{changed && <> <span className="tag prog">{t("cr.overrideTag")}</span></>}</li>;
          })}</ul></dd>
          <dt>{t("cr.rounding")}</dt>
          <dd>{t(rules.rounding.mode === "invoice" ? "cr.roundInvoice" : "cr.roundLine", { d: rules.rounding.decimals })}</dd>
          <dt>{t("cr.interest")}</dt>
          <dd>{native(I.refName)} · {t("cr.interestText", { refPct: pctF(I.refPct), margin: pctF(I.marginPp), rate: pctF(interestPct(rules)) })} <small className="muted">({native(I.basis)})</small>
            {I.flatFeeEur > 0 && <> {t("cr.fee", { fee: `${I.flatFeeEur} EUR` })}</>}
            <br /><span className="tag warn">{t("cr.demo")}</span></dd>
          <dt>{t("cr.filing")}</dt>
          <dd>{t("cr.filingText", { period: t(`cr.${rules.filing.period}`), date: deadline })}</dd>
          <dt>{t("cr.vatReturn")}</dt>
          <dd>{native(rules.vatReturn.name)} · {native(rules.vatReturn.detail)}</dd>
          <dt>{t("cr.currency")}</dt>
          <dd className="mono">{rules.currency}</dd>
          {ovr?.rates && <>
            <dt>{t("cr.override")}</dt>
            <dd>{Object.entries(ovr.rates).map(([cat, pct]) => (
              <span key={cat}>{t("cr.overrideText", { client: nm(sel), cat: t(`cr.cat.${cat}`), pct: pctF(pct!), base: pctF(ratePct(rules.base, cat as "reduced")) })}</span>
            ))}</dd>
          </>}
        </dl>
        <p className="muted small">{t("cr.demoNote")}</p>
      </aside>
    );
  };

  // ---- Step: VAT records on SEF (Serbia only) ----
  const records = () => {
    const withRec = D_CLIENTS_WITH();
    const indiv = DIFFS.filter(needsRecord);
    const rulesFor1 = (d: Diff) => rulesOf(d.client, country);
    const amtOf = (d: Diff) => recAmount(d, rulesFor1(d));
    const doneN = indiv.filter((d) => recDone(rec, d.id)).length;
    const sumDone = withRec.filter((c) => recDone(rec, sumKey(c.id))).length;
    const gaps = DIFFS.filter((d) => docGap(d, dec, rec)).length;
    const vatTot = indiv.reduce((s, d) => s + amtOf(d)[1], 0);
    const tag = (on: boolean) => <span className={`tag ${on ? "approved" : "info"}`}>{on ? t("rec.submitted") : t("rec.prepared")}</span>;
    const act = (key: string, on: boolean, blocked?: string) => (
      <>
        <Button variant={on ? "default" : "primary"} disabled={!on && !!blocked} onClick={() => setRec(key, !on)}>{on ? t("rec.withdraw") : t("rec.submit")}</Button>
        {!on && blocked && <small className="vr-sub">{blocked}</small>}
      </>
    );
    const fix = (d: Diff) => (needsRecord(d) ? t(d.type === "rc" ? "rec.fixRc" : "rec.fixMs") : t(`diffs.${d.id}.suggestion`));
    const state = (d: Diff) => {
      const g = docGap(d, dec, rec);
      return g ? <span className="tag warn">{t(g === "record" ? "rec.gapRecord" : "rec.gapDiff")}</span> : <span className="tag approved">{t("rec.noGap")}</span>;
    };
    const recCell = (d: Diff) => (needsRecord(d) ? <>{money(amtOf(d)[0])} / {money(amtOf(d)[1])}<small className="vr-sub">{recDone(rec, d.id) ? t("rec.submitted") : t("rec.prepared")}</small></> : <span className="muted">{t("rec.viaEinvoice")}</span>);
    return (
      <>
        <StepHeading title={t("rec.title")} lead={t("rec.lead")} />
        <ResponsibleAiNote>{t("rec.note")}</ResponsibleAiNote>
        <div className="vr-banner" role="note">{t("rec.banner")}</div>
        <div className="vr-kpis"><KpiTiles items={[
          { label: t("rec.kIndiv"), value: indiv.length }, { label: t("rec.kSum"), value: withRec.length },
          { label: t("rec.kDone"), value: `${doneN + sumDone} / ${indiv.length + withRec.length}`, state: { done: doneN + sumDone, total: indiv.length + withRec.length } },
          { label: t("rec.kGaps"), value: gaps, state: { done: 0, total: 0, attention: gaps } }, { label: `${t("rec.kVat")} (${cur})`, value: money(vatTot) },
        ]} /></div>
        <div className="card vr-rec">
          <h3>{t("rec.indivTitle")}</h3>
          <p className="muted small">{t("rec.indivLead")}</p>
          <StackTable
            className="vr-rec"
            columns={[{ label: t("cols.client") }, { label: t("cols.doc"), role: "party" }, { label: t("rec.colType") }, { label: t("box") },
              { label: `${t("base")} / ${t("vat")}`, role: "amount", className: "num" }, { label: t("rec.colStatus"), role: "status" }, { label: "", role: "act" }]}
            rows={indiv.map((d) => {
              const bx = pack.vatReturn.boxes[SLOT[recBox(d)].slot];
              const on = recDone(rec, d.id);
              return { key: d.id, cells: [nm(d.client), doc(d), t(`rec.kind.${d.type}`), <span className="mono">{bx.code}</span>, `${money(amtOf(d)[0])} / ${money(amtOf(d)[1])}`, tag(on), act(d.id, on)] };
            })}
          />
          <div className="vr-rec-act">
            <Button variant="primary" disabled={doneN === indiv.length} onClick={() => update((s) => ({
              ...s, rec: { ...s.rec, ...Object.fromEntries(indiv.map((d) => [d.id, true])) },
              log: [...indiv.filter((d) => !recDone(s.rec, d.id)).map((d): VatLog => ({ at: new Date(), id: d.id, action: "recSubmit" })).reverse(), ...s.log],
            }))}>{t("rec.submitAll")}</Button>
          </div>
        </div>
        <div className="card vr-rec">
          <h3>{t("rec.sumTitle")}</h3>
          <p className="muted small">{t("rec.sumLead")}</p>
          <StackTable
            className="vr-rec"
            columns={[{ label: t("cols.client"), role: "party" }, { label: t("rec.colN") }, { label: `${t("base")} / ${t("vat")}`, role: "amount", className: "num" }, { label: t("rec.colStatus"), role: "status" }, { label: "", role: "act" }]}
            rows={withRec.map((c) => {
              const [b, v] = recSummary(c.id, rulesOf(c.id, country));
              const items = recordsOf(c.id), n = items.filter((d) => recDone(rec, d.id)).length;
              const on = recDone(rec, sumKey(c.id));
              return { key: c.id, cells: [nm(c.id), items.length, `${money(b)} / ${money(v)}`, tag(on), act(sumKey(c.id), on, n < items.length ? t("rec.sumBlocked", { n, all: items.length }) : undefined)] };
            })}
          />
          {VAT_CLIENTS.length > withRec.length && <p className="muted small">{t("rec.noneFor", { names: VAT_CLIENTS.filter((c) => !withRec.includes(c)).map((c) => nm(c.id)).join(", ") })}</p>}
        </div>
        <div className="card">
          <h3>{t("rec.cmpTitle")}</h3>
          <p className="muted small">{t("rec.cmpLead")}</p>
          <StackTable
            className="vr-rec vr-diffs"
            columns={[{ label: t("cols.client") }, { label: t("cols.doc"), role: "party" }, { label: t("cols.ledAmt"), className: "num" }, { label: t("cols.sefAmt"), className: "num" },
              { label: t("rec.colRec"), role: "amount", className: "num" }, { label: t("rec.colStatus"), role: "status" }]}
            rows={DIFFS.map((d) => ({ key: d.id, cells: [nm(d.client), <>{doc(d)}<small className="vr-sub vr-fix">{t("rec.fix")}: {fix(d)}</small></>, amt(d.led), amt(d.sef), recCell(d), state(d)] }))}
          />
        </div>
        <StepActions />
      </>
    );
  };
  const D_CLIENTS_WITH = () => VAT_CLIENTS.filter((c) => recordsOf(c.id).length > 0);

  // ---- Step 5: result ----
  const countryFlow = (e: VatLog) => `${e.meta?.from ?? HOME_COUNTRY} → ${e.meta?.to ?? country}`;
  const logRows = (): AuditRow[] => log.map((e, n) => {
    if (e.action === "country") {
      return {
        key: `${n}-${e.id}`, time: formatTime(e.at, locale, true), action: e.action, actionLabel: t("countryLog"), tone: "info",
        title: t("countryTitle"), change: `${countryName(e.meta?.from ?? HOME_COUNTRY)} → ${countryName(e.meta?.to ?? country)}`, by: tx(USER),
      };
    }
    if (e.action === "recSubmit" || e.action === "recWithdraw") {
      const sum = e.id.startsWith("sum:"), a = sum ? null : DIFFS.find((x) => x.id === e.id)!;
      return {
        key: `${n}-${e.id}`, time: formatTime(e.at, locale, true), action: e.action, actionLabel: t(e.action === "recSubmit" ? "rec.logSubmit" : "rec.logWithdraw"), tone: e.action === "recSubmit" ? "approved" : "info",
        title: nm((sum ? e.id.slice(4) : a!.client) as ClientId), subject: sum ? t("rec.sumTitle") : `${a!.doc} · ${t("rec.indivShort")}`, by: tx(USER),
      };
    }
    const a = DIFFS.find((x) => x.id === e.id)!;
    return {
      key: `${n}-${e.id}`,
      time: formatTime(e.at, locale, true),
      action: e.action,
      actionLabel: t(e.action === "undone" ? "undone" : e.action === "confirmed" ? "approved" : "rejected"),
      title: nm(a.client),
      subject: `${a.doc} · ${types(a.type)}`,
      by: tx(USER),
    };
  });

  const recTotal = () => DIFFS.filter(needsRecord).length + D_CLIENTS_WITH().length;
  const recCount = () => DIFFS.filter((d) => needsRecord(d) && recDone(rec, d.id)).length + D_CLIENTS_WITH().filter((c) => recDone(rec, sumKey(c.id))).length;

  const result = () => {
    const c = counts();
    const mTot = VAT_CLIENTS.reduce((s, x) => s + manualMin(x), 0);
    const aTot = VAT_CLIENTS.reduce((s, x) => s + autoMin(x), 0);
    const savedPct = Math.round((1 - aTot / mTot) * 100);
    const fmt = (m: number) => formatDuration(m, locale);
    const fl = (x: number) => num(x, 1);
    const caught = DIFFS.filter((d) => d.conf < THRESHOLD || d.type === "rc" || d.type === "ms");
    const reasons = t("impact.reasons", { returnObjects: true }) as { reason: string; fix: string }[];
    const months = t("impact.months", { returnObjects: true }) as string[];
    const u = (unit: string, v: number) => (unit === "h" ? formatDuration(v * 60, locale) : formatPct(v, locale, Number.isInteger(v) ? 0 : 1));
    return (
      <>
        <StepHeading title={t("s5Title")} lead={t("s5Lead")} actions={
          <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.export")} filename="vat-readiness-2026-11.csv" columns={csvCols} data={csvData} />} />
        <div className="vr-kpis"><KpiTiles items={[
          { label: t("kDiffsAll"), value: DIFFS.length }, { label: t("kApproved"), value: `${c.approved} / ${DIFFS.length}`, state: { done: c.approved, total: DIFFS.length } },
          { label: t("kOpen"), value: c.rejected + c.pending, state: { done: 0, total: 0, attention: c.rejected + c.pending } },
          { label: t("kCheck"), value: DIFFS.filter((d) => d.conf < THRESHOLD).length, state: { done: 0, total: 0, attention: DIFFS.filter((d) => d.conf < THRESHOLD && !dec[d.id]).length } },
          { label: t("common:kpi.timeSaved"), value: formatPct(savedPct, locale) },
          { label: t("kNet"), value: `${signed(netAll(dec, country)).replace("+", "")} ${cur}` },
          ...(isRS ? [{ label: t("rec.kDoneShort"), value: `${recCount()} / ${recTotal()}`, state: { done: recCount(), total: recTotal() } }] : []),
        ]} /></div>
        <div className="grid2">
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars vr-time">
              {VAT_CLIENTS.map((x) => (
                <div className="bar" key={x.id}><label>{nm(x.id)}</label><div><span className="b-ai" style={{ "--w": `${(autoMin(x) / manualMin(x)) * 100}%` } as CSSProperties} /></div><b>{fmt(manualMin(x))} → {fmt(autoMin(x))}</b></div>
              ))}
              <p className="per-month">{t("perMonth", { h: fl((mTot - aTot) / 60), avg: fl((mTot - aTot) / 60 / VAT_CLIENTS.length) })}</p>
            </div>
            <p className="muted small">{t("timeNote")}</p>
          </div>
          <div className="card">
            <h3>{t("readyTitle")}</h3>
            <div className="bars vr-ready">
              {VAT_CLIENTS.map((cl) => {
                const o = openOf(cl.id, dec).length, pct = ready(cl, dec);
                return <div className="bar" key={cl.id}><label>{nm(cl.id)}</label><div><span className={o ? "vr-b-warn" : "b-auto"} style={{ "--w": `${pct}%` } as CSSProperties} /></div><b>{formatPct(pct, locale)}{o ? ` · ${o}` : " ✓"}</b></div>;
              })}
            </div>
          </div>
        </div>
        <div className="card">
          <h3>{t("caughtTitle")}</h3>
          <ul className="caught">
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
        <AuditLog rows={logRows()} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />
        <div className="grid2">
          <div className="card"><h3>{t("common:flow.title")}</h3><ol className="flow">{(t("flow", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ol></div>
          <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
        <Privacy fields={["name", "pib"]} />
        <StepActions />
      </>
    );
  };

  // CSV (#131): one table in the active language. A line is a difference, a client's draft return, a VAT record or a log entry;
  // the columns a line does not use stay empty.
  interface CsvLine { section: string; client?: string; doc?: string; party?: string; type?: string; box?: string; net?: number; vat?: number; payable?: number; readiness?: number; conf?: number; status?: string; note?: string; user?: string; at?: Date }
  const csvCols: CsvColumn<CsvLine>[] = [
    { header: t("csv.section"), value: (r) => r.section }, { header: t("cols.client"), value: (r) => r.client }, { header: t("cols.doc"), value: (r) => r.doc },
    { header: t("csv.party"), value: (r) => r.party }, { header: t("cols.type"), value: (r) => r.type }, { header: t("box"), value: (r) => r.box },
    { header: t("csv.net"), value: (r) => r.net, type: "number" }, { header: t("csv.vat"), value: (r) => r.vat, type: "number" },
    { header: t("csv.payable"), value: (r) => r.payable, type: "number" }, { header: t("cols.ready"), value: (r) => r.readiness, type: "number", decimals: 0 },
    { header: t("common:kpi.confidence"), value: (r) => r.conf, type: "number", decimals: 0 }, { header: t("csv.status"), value: (r) => r.status },
    { header: t("csv.note"), value: (r) => r.note }, { header: t("csv.user"), value: (r) => r.user }, { header: t("csv.at"), value: (r) => r.at, type: "datetime" },
  ];
  const csvData = (): CsvLine[] => {
    const out: CsvLine[] = [];
    const status = (id: string) => (dec[id] ? (dec[id].action === "confirmed" ? t("common:status.approved") : t("common:status.rejected")) : t("csv.pending"));
    DIFFS.forEach((d) => out.push({ section: t("csv.diff"), client: nm(d.client), doc: d.doc, party: tx(d.party), type: types(d.type), conf: d.conf, status: status(d.id), note: t(`diffs.${d.id}.suggestion`),
      net: (d.led?.[0] ?? 0) - (d.sef?.[0] ?? 0), vat: (d.led?.[1] ?? 0) - (d.sef?.[1] ?? 0) }));
    VAT_CLIENTS.forEach((c) => {
      const rules = rulesOf(c.id, country), r = calc(c.id, true, dec, rules);
      out.push({ section: t("csv.return"), client: nm(c.id), readiness: ready(c, dec), net: r.out, vat: r.inp, payable: r.net, status: t("csv.draftStatus"),
        note: `${country} · ${rules.currency}${rules.overridden.length ? ` · ${rules.overridden.join(", ")}` : ""}` });
    });
    if (isRS) {
      DIFFS.filter(needsRecord).forEach((d) => {
        const [b, v] = recAmount(d, rulesOf(d.client, country));
        out.push({ section: t("csv.record"), client: nm(d.client), doc: d.doc, box: pack.vatReturn.boxes[SLOT[recBox(d)].slot].code, net: b, vat: v, status: recDone(rec, d.id) ? t("rec.submitted") : t("rec.prepared") });
      });
      D_CLIENTS_WITH().forEach((c) => {
        const [b, v] = recSummary(c.id, rulesOf(c.id, country));
        out.push({ section: t("csv.record"), client: nm(c.id), doc: t("rec.sumTitle"), net: b, vat: v, status: recDone(rec, sumKey(c.id)) ? t("rec.submitted") : t("rec.prepared") });
      });
    }
    log.slice().reverse().forEach((e) => {
      const base = { section: t("csv.log"), user: tx(USER), at: e.at };
      if (e.action === "country") { out.push({ ...base, status: t("countryLog"), note: countryFlow(e) }); return; }
      if (e.action === "recSubmit" || e.action === "recWithdraw") {
        const sum = e.id.startsWith("sum:"), a = sum ? null : DIFFS.find((x) => x.id === e.id)!;
        out.push({ ...base, client: nm((sum ? e.id.slice(4) : a!.client) as ClientId), doc: a?.doc ?? t("rec.sumTitle"), status: t(e.action === "recSubmit" ? "rec.logSubmit" : "rec.logWithdraw") });
        return;
      }
      const a = DIFFS.find((x) => x.id === e.id)!;
      out.push({ ...base, client: nm(a.client), doc: a.doc, status: t(e.action === "undone" ? "undone" : e.action === "confirmed" ? "approved" : "rejected") });
    });
    return out;
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [
    { label: labels[0], render: overview }, { label: labels[1], render: matching }, { label: labels[2], render: suggestions }, { label: labels[3], render: draft },
    ...(isRS ? [{ label: t("rec.step"), render: records }] : []),
    { label: labels[4], render: result },
  ];
  return <ModulePage title={t("appName")} helpTo="/vat-readiness/help/" steps={steps} />;
}

// Client overrides come from the client setup (#84): an override saved there changes this client's figures here.
const load = () => Promise.all([api.vatReadiness.get(), api.clientSetup.get()])
  .then(([dto, setup]): VatDto => ({ ...dto, data: { ...dto.data, OVERRIDES: overridesOf(setup) } }));

export default function VatReadiness() {
  return moduleRoutes("vat-readiness", <ApiScreen load={load}>{(dto) => <Readiness dto={dto} />}</ApiScreen>);
}
