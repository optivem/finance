import type { CSSProperties } from "react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import i18n from "@/i18n";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, clientById, type ClientId } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { ClientPicker } from "@/module-template/ClientPicker";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { InsightLines } from "@/module-template/InsightLines";
import { KpiTiles } from "@/module-template/KpiTiles";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { CardTop, ModulePage, StepActions, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip, RiskMeter } from "@/module-template/confidence";
import { actionClass, pageAction, type Suggested } from "@/module-template/DecisionButtons";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { formatDate, formatDuration, formatInt, formatMoney, formatPct, formatTime, formatWeekday } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { JournalDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Entry, Flag } from "./data";
import { D, HIGH_RISK, WARN_RISK, bindData, autoMin, manualMin, samplePct, stats, stOf, isoDay, pickable, type Dec, type Kind, type LogRow, type State } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "journal-entry-testing";
const BULK_REASON = 4; // "Checked against the source by the accountant": the reason a bulk "Mark explained" records

/** Formatting helpers that follow the display language. */
function useFmt() {
  const { lang, locale, tx } = useTx();
  return {
    lang, locale, tx,
    money: (n: number) => formatMoney(n, locale),
    int: (n: number) => formatInt(n, locale),
    /** KPI tiles round money to whole units (#130). */
    whole: (n: number) => formatMoney(n, locale, undefined, { whole: true }),
    pct: (p: number) => formatPct(p, locale),
    dateStr: (d: number) => formatDate(isoDay(d), locale),
  };
}

/** One flag of an entry: the reason, then the buttons, the decision form or the decision made. */
function FlagItem({ f, d, form, suggested, onOpen, onCancel, onSave, onUndo }: {
  f: Flag; d?: Dec; form: Kind | null; suggested: Suggested;
  onOpen: (kind: Kind) => void; onCancel: () => void; onSave: (kind: Kind, note: string) => void; onUndo: () => void;
}) {
  const { t } = useTranslation("journal-entry-testing");
  const { tx, money, dateStr, locale } = useFmt();
  const e = f.entry;
  const detail = () => {
    if (f.rule === "wk") {
      if (f.kind === "holiday") return t("dHoliday", { date: dateStr(e.d) });
      return t("dWeekend", { day: formatWeekday(isoDay(e.d), locale, true), date: dateStr(e.d) });
    }
    if (f.rule === "rd") return t("dRound", { a: money(e.amount) });
    if (f.rule === "pr") return t("dPair", { d: e.dr, c: e.cr });
    if (f.rule === "rp") return t("dRare", { u: tx(e.user), count: f.n });
    return t("dClose", { date: dateStr(e.d) });
  };
  return (
    <li className={`fl ${d ? d.kind : ""}`}>
      <div className="fl-top"><span className="tag warn">{t(`rule.${f.rule}`)}</span> <span className="fl-detail">{detail()}</span></div>
      {d ? (
        <div className="fl-res">
          <span className={`tag ${d.kind}`}>{d.kind === "finding" ? t("tFinding") : t("tClear")}</span><span className="fl-note">{d.note}</span>
          <Button variant="link" data-undo={f.id} onClick={onUndo}>{t("common:template.undo")}</Button>
        </div>
      ) : form ? (
        <FlagForm kind={form} onCancel={onCancel} onSave={onSave} />
      ) : (
        <div className="ai-btns fl-acts">
          <Button className={actionClass("other", suggested)} data-open={f.id} onClick={() => onOpen("finding")}>{t("btnFinding")}</Button>
          <Button variant="ok" className={actionClass("accept", suggested)} data-open={f.id} onClick={() => onOpen("clear")}>{t("btnClear")}</Button>
        </div>
      )}
    </li>
  );
}

/** The decision form of one flag: a finding needs a note, clearing needs a reason. */
function FlagForm({ kind, onCancel, onSave }: { kind: Kind; onCancel: () => void; onSave: (kind: Kind, note: string) => void }) {
  const { t } = useTranslation("journal-entry-testing");
  const id = useId();
  const [text, setText] = useState("");
  const [sel, setSel] = useState("0");
  const [bad, setBad] = useState(false);
  const reasons = t("clearReasons", { returnObjects: true }) as string[];
  const enReasons = i18n.getFixedT("en", NS)("clearReasons", { returnObjects: true }) as string[];
  useEffect(() => { document.getElementById(id)?.focus(); }, [id]);

  const save = () => {
    if (kind === "finding") {
      const v = text.trim();
      if (!v) { setBad(true); document.getElementById(id)?.focus(); return; }
      onSave("finding", v);
    } else onSave("clear", enReasons[+sel]);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); save(); }
    else if (e.key === "Escape") onCancel();
  };
  return (
    <div className="fl-form" onKeyDown={key}>
      {kind === "finding" ? (
        <>
          <label htmlFor={id}>{t("noteLabel")}</label>
          <input id={id} type="text" maxLength={160} placeholder={t("notePh")} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={bad || undefined} />
          {bad && <ValidationIssue alert issue="note" source="user" field={t("noteErr")} seen={text.trim()} expected={t("noteExp")} />}
        </>
      ) : (
        <>
          <label htmlFor={id}>{t("reasonLabel")}</label>
          <select id={id} value={sel} onChange={(e) => setSel(e.target.value)}>{reasons.map((r, i) => <option key={i} value={i}>{r}</option>)}</select>
        </>
      )}
      <div className="fl-btns">
        <Button variant="ok" onClick={save}>{t("save")}</Button>
        <Button onClick={onCancel}>{t("common:template.cancel")}</Button>
      </div>
    </div>
  );
}

function Tracker({ dto }: { dto: JournalDto }) {
  bindData(dto.data);
  const { t } = useTranslation("journal-entry-testing");
  const { lang, locale, tx, money, int, whole, pct, dateStr } = useFmt();
  const [cur, setCur] = useClient("c1"); // client being reviewed: the shared client choice (#128)
  const [hideDone, setHideDone] = useState(false);
  const [openForm, setOpenForm] = useState<{ id: string; kind: Kind } | null>(null);
  const { decisions: decs, log, decide, decideMany, undo } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.journalEntryTesting.save });
  const sel = useBulkSelection(pickable(decs, cur));
  const focus = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());
  const stName = (k: State) => t({ open: "tOpen", finding: "tFinding", clear: "tClear" }[k]);
  const pick = (c: ClientId) => { setCur(c); setOpenForm(null); };

  const doSave = (id: string, kind: Kind, note: string) => { setOpenForm(null); decide(id, { kind, note }, (prev) => ({ at: new Date(), id, action: kind, before: prev?.kind ?? "open", after: kind, note })); focus(`[data-undo="${id}"]`); };
  // Bulk "Mark explained" (#129): every open flag of the picked entries is cleared with the standard reason; one audit entry per flag.
  const explainMany = (entryIds: string[]) => {
    const note = (i18n.getFixedT("en", NS)("clearReasons", { returnObjects: true }) as string[])[BULK_REASON];
    const ids = D.FLAGS.filter((f) => entryIds.includes(f.entry.id) && stOf(decs, f) === "open").map((f) => f.id);
    decideMany(ids, () => ({ kind: "clear", note }), (id, prev) => ({ at: new Date(), id, action: "clear", before: prev?.kind ?? "open", after: "clear", note, bulk: true }));
  };
  const doUndo = (id: string) => { undo(id, (prev) => ({ at: new Date(), id, action: "undone", before: prev?.kind ?? "open", after: "open", note: "" })); focus(`[data-open="${id}"]`); };

  const flagTags = (e: Entry) => (e.flags.length ? e.flags.map((f) => <span key={f.id} className="tag warn">{t(`rule.${f.rule}`)}</span>) : <span className="tag">{t("noFlags")}</span>);
  const acctLine = (e: Entry) => (
    <>{t("dr")} <span className="mono">{e.dr}</span> {tx(D.ACCT[e.dr][lang])} · {t("cr")} <span className="mono">{e.cr}</span> {tx(D.ACCT[e.cr][lang])}</>
  );

  // ---- Step 0: clients ----
  const overview = ({ go }: StepNav) => {
    const all = stats(decs, null), k = "cCols.";
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename="journal-entry-testing-clients-2026-11.csv" columns={clientCols} data={[...CLIENTS]} />} />
        <ResponsibleAiNote>{t("frame")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: CLIENTS.length },
          { label: t("kEntries"), value: int(all.entries) },
          { label: t("kFlags"), value: int(all.flags), state: { done: all.decided, total: all.flags, attention: all.open } },
          { label: t("kDecided"), value: `${int(all.decided)} / ${int(all.flags)}`, state: { done: all.decided, total: all.flags } },
        ]} />
        <NeedsAttention />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button className={pageAction(true)} onClick={() => { pick("c1"); go(1); }}>{t("openBtn")}</Button>} />
          <StackTable
            columns={[
              { label: t(k + "client"), role: "party", sortable: "text" }, { label: t(k + "entries"), className: "num", sortable: "number" }, { label: t(k + "flagged"), role: "amount", className: "num", sortable: "number" },
              { label: t(k + "decided"), role: "status", sortable: "number" }, { label: t(k + "coverage"), role: "date", className: "num", sortable: "number" }, { label: t(k + "findings"), className: "num", sortable: "number" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENTS.map((c) => {
              const s = stats(decs, c.id);
              return {
                key: c.id,
                values: [tx(c.name), s.entries, s.flags, s.flags ? s.decided / s.flags : 0, s.coverage, s.findings],
                cells: [
                  <strong>{tx(c.name)}</strong>, int(s.entries), int(s.flags),
                  <span className={`tag ${s.open === 0 ? "approved" : ""}`}>{int(s.decided)} / {int(s.flags)}</span>, pct(s.coverage), int(s.findings),
                  <Button variant="mini" onClick={() => { pick(c.id); go(1); }}>{t("common:actions.open")}</Button>,
                ],
              };
            })}
          />
        </div>
      </>
    );
  };

  // ---- Step 1: rules and journal ----
  const rules = () => {
    const s = stats(decs, cur), mine = D.FLAGS.filter((f) => f.entry.client === cur);
    const es = D.ENTRIES.filter((e) => e.client === cur);
    const k = "cols.";
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename={`journal-${cur}-2026-11.csv`} columns={entryCols} data={es} />} />
        <ClientPicker value={cur} onChange={pick} />
        <KpiTiles items={[
          { label: t("kEntriesC"), value: int(s.entries) }, { label: t("kValue"), value: whole(s.value) },
          { label: t("kFlaggedE"), value: int(s.flagged), state: { done: s.flagged - s.openEntries, total: s.flagged, attention: s.openEntries } },
          { label: t("kFlagsC"), value: int(s.flags), state: { done: s.decided, total: s.flags, attention: s.open } },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules-list">
            {D.RULES.map((r) => (
              <li key={r}>
                <div className="rl-head"><strong>{t(`rule.${r}`)}</strong><span className="tag">{t("ruleCount", { n: mine.filter((f) => f.rule === r).length })}</span></div>
                <p className="muted small">{t(`ruleDesc.${r}`)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>{t("popTitle")}</h3>
          <StackTable
            search defaultSort={{ col: 7, dir: "desc" }}
            columns={[
              { label: t(k + "doc"), sortable: "text" }, { label: t(k + "text"), role: "party", sortable: "text" }, { label: t(k + "date"), role: "date", sortable: "date" }, { label: t(k + "amount"), role: "amount", className: "num", sortable: "number" },
              { label: t(k + "accts"), sortable: "text" }, { label: t(k + "user"), sortable: "text" }, { label: t(k + "flags"), role: "status" }, { label: t(k + "risk"), className: "num", sortable: "number" },
            ]}
            rows={es.map((e) => ({
              key: e.id,
              values: [e.doc, tx(e[lang]), isoDay(e.d), e.amount, `${e.dr} / ${e.cr}`, tx(e.user), undefined, e.flags.length ? e.score : null],
              search: `${e.doc} ${e.dr} ${e.cr} ${e.flags.map((f) => t(`rule.${f.rule}`)).join(" ")}`,
              cells: [
                <span className="mono">{e.doc}</span>, tx(e[lang]), dateStr(e.d), money(e.amount), <span className="mono">{e.dr} / {e.cr}</span>,
                <>{tx(e.user)} <small className="muted">{e.manual ? t("manual") : t("auto")}</small></>, flagTags(e), e.flags.length ? int(e.score) : "—",
              ],
            }))}
          />
        </div>
        <StepActions extra={<NextBtn filled />} />
      </>
    );
  };

  // ---- Step 2: review the flags ----
  const review = ({ go }: StepNav) => {
    const es = D.ENTRIES.filter((e) => e.client === cur && e.flags.length).sort((a, b) => b.score - a.score);
    const open = D.FLAGS.filter((f) => f.entry.client === cur && stOf(decs, f) === "open").length;
    const list = hideDone ? es.filter((e) => e.flags.some((f) => stOf(decs, f) === "open")) : es;
    const openFlags = (e: Entry) => e.flags.filter((f) => stOf(decs, f) === "open");
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename={`journal-flags-${cur}-2026-11.csv`} columns={flagCols} data={() => D.FLAGS.filter((f) => f.entry.client === cur)} />} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <div className="clientbar">
          <ClientPicker value={cur} onChange={pick} />
          <Button id="hideBtn" aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}>{hideDone ? t("showDone") : t("hideDone")}</Button>
        </div>
        {open === 0 && (
          <div className="done-card"><h3><span aria-hidden="true">✓</span> {t("doneTitle")}</h3><p>{t("doneText")}</p><Button variant="link" onClick={() => go(3)}>{t("doneGo")} →</Button></div>
        )}
        <p className="muted small">{t("bulkNote", { r: int(HIGH_RISK) })}</p>
        <SelectAll sel={sel} />
        <div className="ai-list compact je-compact">
          {list.map((e) => {
            const low = e.conf < D.AI_LOW, high = e.score >= HIGH_RISK;
            const why = t("riskReason", { list: e.flags.map((f) => t(`why.${f.rule}`)).join(", ") });
            const allDone = e.flags.every((f) => stOf(decs, f) !== "open");
            return (
              <article key={e.id} className={`ai je-row ${low ? "flag" : ""} ${allDone ? "approved" : ""}`} data-entry={e.id}>
                <div className="ai-row">
                  <RowPick sel={sel} id={e.id} label={`${e.doc} · ${tx(e[lang])}`} />
                  <div className="ai-main">
                    <div className="je-meta"><span className="mono">{e.doc}</span> · {dateStr(e.d)} · {tx(e.user)}</div>
                    <div className="ai-line"><strong>{tx(e[lang])}</strong> <span className="je-amt">{money(e.amount)} <small>RSD</small></span></div>
                    <p className="small">{acctLine(e)}</p>
                    <p className="small">{why}</p>
                    {low && <p className="lowflag small">{t("lowConf")}</p>}
                  </div>
                  <div className="ai-side">
                    <RiskMeter value={e.score} threshold={HIGH_RISK} warnFrom={WARN_RISK} label={`${t("risk")} ${int(e.score)} / 100${high ? ` · ${t("highRisk")}` : ""}`} />
                    <ConfidenceChip value={e.conf} />
                  </div>
                </div>
                <ul className="flags">
                  {e.flags.map((f) => (
                    <FlagItem
                      key={f.id} f={f} d={decs[f.id]} form={openForm?.id === f.id ? openForm.kind : null} suggested={high ? "other" : "none"}
                      onOpen={(kind) => setOpenForm({ id: f.id, kind })}
                      onCancel={() => { setOpenForm(null); focus(`[data-open="${f.id}"]`); }}
                      onSave={(kind, note) => doSave(f.id, kind, note)}
                      onUndo={() => doUndo(f.id)}
                    />
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
        <BulkConfirmBar
          sel={sel}
          items={es.map((e) => ({ id: e.id, label: <><span className="mono">{e.doc}</span> · {tx(e[lang])} · {t("flagCount", { count: openFlags(e).length })}</>, detail: `${money(e.amount)} RSD` }))}
          action={(count) => t("markExplained", { count })}
          note={t("bulkEntryNote", { reason: (t("clearReasons", { returnObjects: true }) as string[])[BULK_REASON] })}
          onConfirm={explainMany}
        />
        <StepActions extra={<NextBtn filled={sel.pickable.length === 0} />} />
      </>
    );
  };

  // ---- Step 3: result ----
  const result = () => {
    const s = stats(decs, null), saved = Math.round((1 - autoMin / manualMin) * 100);
    const fmt = (m: number) => formatDuration(m, locale);
    const rc = "rCols.", sample = `${D.MANUAL_SAMPLE} / ${tx({ en: "client", de: "Mandant", fr: "client", sr: "klijent" }[lang])} = ${pct(samplePct)}`;
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<>{exportFlags()}{exportLog()}</>} />
        <KpiTiles items={[
          { label: t("kTested"), value: int(s.entries) }, { label: t("kTestedV"), value: whole(s.value) },
          { label: t("kFlagsR"), value: int(s.flags), state: { done: s.decided, total: s.flags, attention: s.open } }, { label: t("kDecidedR"), value: `${int(s.decided)} / ${int(s.flags)}`, state: { done: s.decided, total: s.flags } },
          { label: t("kFindings"), value: int(s.findings), state: { done: 0, total: 0, problems: s.findings } }, { label: t("kFindingsV"), value: whole(s.findingsValue), state: { done: 0, total: 0, problems: s.findings } },
          { label: t("kOpenR"), value: int(s.open), state: { done: s.decided, total: s.flags, attention: s.open } }, { label: t("common:kpi.timeSaved"), value: pct(saved) },
        ]} />
        <InsightLines items={[
          { id: "coverage", label: t("insLabel.coverage"), text: t("ins.coverage", { n: int(s.entries), v: money(s.value), p: pct(samplePct) }),
            basis: [[t("insBasis.entries"), int(s.entries)], [t("insBasis.value"), money(s.value)], [t("insBasis.sample"), sample]] },
          { id: "flags", label: t("insLabel.flags"), text: t("ins.flags", { f: s.flags, e: s.flagged, d: s.decided, o: s.open }),
            basis: [[t("insBasis.flags"), s.flags], [t("insBasis.ent"), s.flagged], [t("insBasis.dec"), s.decided], [t("insBasis.open"), s.open]] },
          { id: "findings", label: t("insLabel.findings"), text: s.findings ? t("ins.findings", { k: s.findings, v: money(s.findingsValue) }) : t("ins.findingsNone"),
            basis: [[t("insBasis.find"), s.findings], [t("insBasis.fv"), money(s.findingsValue)]] },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("covTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("covThis")}</label><div><span className="b-auto" style={{ "--w": `${s.coverage}%` } as CSSProperties} /></div><b>{pct(s.coverage)}</b></div>
              <div className="bar"><label>{t("covManual")}</label><div><span className="b-manual" style={{ "--w": `${samplePct}%` } as CSSProperties} /></div><b>{pct(samplePct)}</b></div>
            </div>
            <p className="muted small">{t("covNote", { n: int(s.entries), p: pct(samplePct) })}</p>
          </div>
          <div className="card">
            <h3>{t("timeTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{fmt(manualMin)}</b></div>
              <div className="bar"><label>{t("timeAuto")}</label><div><span className="b-auto" style={{ "--w": `${(autoMin / manualMin) * 100}%` } as CSSProperties} /></div><b>{fmt(autoMin)}</b></div>
              <p className="per-month">{t("perMonth", { h: Math.round((manualMin - autoMin) / 60) })}</p>
            </div>
            <p className="muted small">{t("timeNote")}</p>
          </div>
        </div>
        <div className="card">
          <h3>{t("ruleTitle")}</h3>
          <StackTable
            columns={[
              { label: t(rc + "rule"), role: "party", sortable: "text" }, { label: t(rc + "flagged"), role: "amount", className: "num", sortable: "number" }, { label: t(rc + "findings"), className: "num", sortable: "number" },
              { label: t(rc + "cleared"), className: "num", sortable: "number" }, { label: t(rc + "open"), role: "status", className: "num", sortable: "number" },
            ]}
            rows={D.RULES.map((ru) => {
              const fl = D.FLAGS.filter((f) => f.rule === ru);
              const fi = fl.filter((f) => stOf(decs, f) === "finding").length, cl = fl.filter((f) => stOf(decs, f) === "clear").length, op = fl.length - fi - cl;
              return { key: ru, values: [t(`rule.${ru}`), fl.length, fi, cl, op], cells: [<strong>{t(`rule.${ru}`)}</strong>, int(fl.length), int(fi), int(cl), <span className={`tag ${op ? "" : "approved"}`}>{int(op)}</span>] };
            })}
          />
        </div>
        <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>
        <AuditLog rows={log.map((e, n): AuditRow => {
          const f = D.FLAGS.find((x) => x.id === e.id)!, en = f.entry;
          return {
            key: `${n}-${e.id}`, time: formatTime(e.at, locale, true), badge: e.bulk ? t("bulkBadge") : undefined,
            action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : e.action,
            title: en.doc, subject: `${t(`rule.${f.rule}`)} · ${tx(clientById(en.client).name)}, ${money(en.amount)} RSD`, by: t("auditUser"),
            change: `${stName(e.before)} → ${stName(e.after)}`, reason: e.note || undefined,
          };
        })} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <StepActions />
      </>
    );
  };

  // CSV (#131): headers and words in the active language, numbers with its decimal mark, ISO dates.
  const stateName = (st: State) => stName(st);
  const clientCols: CsvColumn<(typeof CLIENTS)[number]>[] = [
    { header: t("cCols.client"), value: (c) => tx(c.name) },
    { header: t("cCols.entries"), value: (c) => stats(decs, c.id).entries, type: "number", decimals: 0 },
    { header: t("cCols.flagged"), value: (c) => stats(decs, c.id).flags, type: "number", decimals: 0 },
    { header: t("cCols.decided"), value: (c) => stats(decs, c.id).decided, type: "number", decimals: 0 },
    { header: t("cCols.coverage"), value: (c) => stats(decs, c.id).coverage, type: "number", decimals: 0 },
    { header: t("cCols.findings"), value: (c) => stats(decs, c.id).findings, type: "number", decimals: 0 },
  ];
  const entryCols: CsvColumn<Entry>[] = [
    { header: t("cols.doc"), value: (e) => e.doc }, { header: t("cols.text"), value: (e) => tx(e[lang]) }, { header: t("cols.date"), value: (e) => isoDay(e.d), type: "date" },
    { header: t("cols.amount"), value: (e) => e.amount, type: "number" }, { header: t("dr"), value: (e) => e.dr }, { header: t("cr"), value: (e) => e.cr },
    { header: t("cols.user"), value: (e) => tx(e.user) }, { header: t("cols.flags"), value: (e) => e.flags.map((f) => t(`rule.${f.rule}`)).join(", ") },
    { header: t("cols.risk"), value: (e) => (e.flags.length ? e.score : ""), type: "number", decimals: 0 },
  ];
  const flagCols: CsvColumn<Flag>[] = [
    { header: t("cCols.client"), value: (f) => tx(clientById(f.entry.client).name) }, { header: t("cols.doc"), value: (f) => f.entry.doc },
    { header: t("cols.date"), value: (f) => isoDay(f.entry.d), type: "date" }, { header: t("dr"), value: (f) => f.entry.dr }, { header: t("cr"), value: (f) => f.entry.cr },
    { header: t("cols.amount"), value: (f) => f.entry.amount, type: "number" }, { header: t("rCols.rule"), value: (f) => t(`rule.${f.rule}`) },
    { header: t("cols.risk"), value: (f) => f.entry.score, type: "number", decimals: 0 }, { header: t("common:kpi.confidence"), value: (f) => f.entry.conf, type: "number", decimals: 0 },
    { header: t("cols.status"), value: (f) => stateName(stOf(decs, f)) }, { header: t("cols.note"), value: (f) => decs[f.id]?.note ?? "" },
  ];
  const logCols: CsvColumn<LogRow>[] = [
    { header: t("cols.time"), value: (x) => x.at, type: "datetime" }, { header: t("cols.action"), value: (x) => `${t(`auditAct.${x.action}`)}${x.bulk ? ` (${t("bulkBadge")})` : ""}` },
    { header: t("cCols.client"), value: (x) => { const f = D.FLAGS.find((y) => y.id === x.id); return f ? tx(clientById(f.entry.client).name) : ""; } },
    { header: t("cols.doc"), value: (x) => D.FLAGS.find((y) => y.id === x.id)?.entry.doc ?? "" },
    { header: t("rCols.rule"), value: (x) => { const f = D.FLAGS.find((y) => y.id === x.id); return f ? t(`rule.${f.rule}`) : ""; } },
    { header: t("cols.change"), value: (x) => `${stateName(x.before)} → ${stateName(x.after)}` }, { header: t("cols.note"), value: (x) => x.note },
    { header: t("cols.by"), value: () => t("auditUser") },
  ];
  const exportFlags = () => <CsvExportButton variant="default" className={pageAction(false)} filename="journal-entry-testing-flags-2026-11.csv" columns={flagCols} data={D.FLAGS} />;
  const exportLog = () => <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="journal-entry-testing-log-2026-11.csv" columns={logCols} data={() => log.slice().reverse()} />;

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, rules, review, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/journal-entry-testing/help/" steps={steps} />;
}

/** Next as a page button: filled only when the page has no bulk confirm (#135). */
function NextBtn({ filled }: { filled: boolean }) {
  const { t } = useTranslation("journal-entry-testing");
  const { step, count, go } = useStepNav();
  if (step >= count - 1) return null;
  return <Button className={pageAction(filled)} onClick={() => go(step + 1)}>{t("common:template.next")}</Button>;
}

export default function JournalEntryTesting() {
  return moduleRoutes("journal-entry-testing", <ApiScreen load={api.journalEntryTesting.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
