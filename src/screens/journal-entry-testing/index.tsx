import type { CSSProperties } from "react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useClient } from "@/lib/clientChoice";
import i18n from "@/i18n";
import { novDate } from "@/i18n";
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
import { CardTop, ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { StackTable } from "@/module-template/StackTable";
import { ConfidenceChip } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { JournalDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Entry, Flag } from "./data";
import { D, bindData, autoMin, manualMin, samplePct, stats, stOf, type Dec, type Kind, type LogRow, type State } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "journal-entry-testing";
const SHOWN = 10; // entries shown before "Show all entries"

/** Formatting helpers that follow the display language. */
function useFmt() {
  const { lang, locale, tx } = useTx();
  return {
    lang, locale, tx,
    money: (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n),
    int: (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n),
    dateStr: (d: number) => novDate(d, lang),
  };
}

/** One flag of an entry: the reason, then the buttons, the decision form or the decision made. */
function FlagItem({ f, d, form, onOpen, onCancel, onSave, onUndo }: {
  f: Flag; d?: Dec; form: Kind | null;
  onOpen: (kind: Kind) => void; onCancel: () => void; onSave: (kind: Kind, note: string) => void; onUndo: () => void;
}) {
  const { t } = useTranslation("journal-entry-testing");
  const { tx, money, dateStr } = useFmt();
  const e = f.entry;
  const detail = () => {
    if (f.rule === "wk") {
      if (f.kind === "holiday") return t("dHoliday", { date: dateStr(e.d) });
      const days = t("days", { returnObjects: true }) as string[];
      return t("dWeekend", { day: days[new Date(2026, 10, e.d).getDay()], date: dateStr(e.d) });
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
        <div className="fl-btns">
          <Button variant="no" data-open={f.id} onClick={() => onOpen("finding")}>{t("btnFinding")}</Button>
          <Button variant="ok" data-open={f.id} onClick={() => onOpen("clear")}>{t("btnClear")}</Button>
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
  const { lang, locale, tx, money, int, dateStr } = useFmt();
  const [cur, setCur] = useClient("c1"); // client being reviewed: the shared client choice (#128)
  const [showAll, setShowAll] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [openForm, setOpenForm] = useState<{ id: string; kind: Kind } | null>(null);
  const { decisions: decs, log, decide, undo } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.journalEntryTesting.save });
  const focus = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());
  const stName = (k: State) => t({ open: "tOpen", finding: "tFinding", clear: "tClear" }[k]);
  const pick = (c: ClientId) => { setCur(c); setOpenForm(null); };

  const doSave = (id: string, kind: Kind, note: string) => { setOpenForm(null); decide(id, { kind, note }, (prev) => ({ at: new Date(), id, action: kind, before: prev?.kind ?? "open", after: kind, note })); focus(`[data-undo="${id}"]`); };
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
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        <ResponsibleAiNote>{t("frame")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: CLIENTS.length },
          { label: t("kEntries"), value: all.entries, tone: "good" },
          { label: t("kFlags"), value: all.flags, tone: "warn" },
          { label: t("kDecided"), value: `${all.decided} / ${all.flags}`, tone: "ai" },
        ]} />
        <NeedsAttention />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button variant="primary" onClick={() => { pick("c1"); go(1); }}>{t("openBtn")}</Button>} />
          <StackTable
            columns={[
              { label: t(k + "client"), role: "party" }, { label: t(k + "entries"), className: "num" }, { label: t(k + "flagged"), role: "amount", className: "num" },
              { label: t(k + "decided"), role: "status" }, { label: t(k + "coverage"), role: "date", className: "num" }, { label: t(k + "findings"), className: "num" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENTS.map((c) => {
              const s = stats(decs, c.id);
              return {
                key: c.id,
                cells: [
                  <strong>{tx(c.name)}</strong>, s.entries, s.flags,
                  <span className={`tag ${s.open === 0 ? "approved" : ""}`}>{s.decided} / {s.flags}</span>, "100%", s.findings,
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
    const es = D.ENTRIES.filter((e) => e.client === cur), shown = showAll ? es : es.slice(0, SHOWN);
    const k = "cols.";
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <ClientPicker value={cur} onChange={pick} />
        <KpiTiles items={[
          { label: t("kEntriesC"), value: s.entries }, { label: t("kValue"), value: int(s.value), tone: "good" },
          { label: t("kFlaggedE"), value: s.flagged, tone: "warn" }, { label: t("kFlagsC"), value: s.flags, tone: "warn" },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules-list">
            {D.RULES.map((r) => (
              <li key={r}>
                <div className="rl-head"><strong>{t(`rule.${r}`)}</strong><span className="tag warn">{t("ruleCount", { n: mine.filter((f) => f.rule === r).length })}</span></div>
                <p className="muted small">{t(`ruleDesc.${r}`)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>{t("popTitle")}</h3>
          <StackTable
            columns={[
              { label: t(k + "doc") }, { label: t(k + "text"), role: "party" }, { label: t(k + "date"), role: "date" }, { label: t(k + "amount"), role: "amount", className: "num" },
              { label: t(k + "accts") }, { label: t(k + "user") }, { label: t(k + "flags"), role: "status" },
            ]}
            rows={shown.map((e) => ({
              key: e.id,
              cells: [
                <span className="mono">{e.doc}</span>, tx(e[lang]), dateStr(e.d), money(e.amount), <span className="mono">{e.dr} / {e.cr}</span>,
                <>{tx(e.user)} <small className="muted">{e.manual ? t("manual") : t("auto")}</small></>, flagTags(e),
              ],
            }))}
          />
          <p className="muted small">{t("shownOf", { a: shown.length, b: es.length })}</p>
          <div className="actions inline"><Button id="allBtn" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? t("showFirst") : t("showAll")}</Button></div>
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: review the flags ----
  const review = ({ go }: StepNav) => {
    const es = D.ENTRIES.filter((e) => e.client === cur && e.flags.length).sort((a, b) => b.score - a.score);
    const open = D.FLAGS.filter((f) => f.entry.client === cur && stOf(decs, f) === "open").length;
    const list = hideDone ? es.filter((e) => e.flags.some((f) => stOf(decs, f) === "open")) : es;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <div className="clientbar">
          <ClientPicker value={cur} onChange={pick} />
          <Button id="hideBtn" aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}>{hideDone ? t("showDone") : t("hideDone")}</Button>
        </div>
        {open === 0 && (
          <div className="done-card"><h3><span aria-hidden="true">✓</span> {t("doneTitle")}</h3><p>{t("doneText")}</p><Button variant="link" onClick={() => go(3)}>{t("doneGo")} →</Button></div>
        )}
        <div className="je-list">
          {list.map((e) => {
            const low = e.conf < D.AI_LOW, level = e.conf >= 90 ? "high" : low ? "low" : "mid";
            const why = t("riskReason", { list: e.flags.map((f) => t(`why.${f.rule}`)).join(", ") });
            const allDone = e.flags.every((f) => stOf(decs, f) !== "open");
            return (
              <article key={e.id} className={`je ${low ? "lowc" : ""} ${allDone ? "done" : ""}`}>
                <div className="je-head">
                  <div className="je-main">
                    <span className="mono">{e.doc}</span> · {dateStr(e.d)} · {tx(e.user)}
                    <div className="je-line"><strong>{tx(e[lang])}</strong></div>
                    <div className="je-acc">{acctLine(e)}</div>
                  </div>
                  <div className="je-amt">{money(e.amount)} <small>RSD</small></div>
                </div>
                <div className="je-ai">
                  <div className="je-score"><b>{t("risk")} {e.score}/100</b><ConfidenceChip value={e.conf} /></div>
                  <div className={`conf ${level}`}><span style={{ "--w": `${e.score}%` } as CSSProperties} /></div>
                  <p className="muted small">{why} <span className="mono">{t("common:template.confidence")} {e.conf}%</span></p>
                  {low && <p className="lowwarn small">{t("lowConf")}</p>}
                </div>
                <ul className="flags">
                  {e.flags.map((f) => (
                    <FlagItem
                      key={f.id} f={f} d={decs[f.id]} form={openForm?.id === f.id ? openForm.kind : null}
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
        <StepActions />
      </>
    );
  };

  // ---- Step 3: result ----
  const result = () => {
    const s = stats(decs, null), saved = Math.round((1 - autoMin / manualMin) * 100);
    const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
    const rc = "rCols.", sample = `${D.MANUAL_SAMPLE} / ${tx({ en: "client", de: "Mandant", fr: "client", sr: "klijent" }[lang])} = ${samplePct}%`;
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kTested"), value: s.entries }, { label: t("kTestedV"), value: int(s.value), tone: "good" },
          { label: t("kFlagsR"), value: s.flags, tone: "warn" }, { label: t("kDecidedR"), value: `${s.decided} / ${s.flags}`, tone: "ai" },
          { label: t("kFindings"), value: s.findings, tone: "warn" }, { label: t("kFindingsV"), value: int(s.findingsValue), tone: "warn" },
          { label: t("kOpenR"), value: s.open, tone: s.open ? "warn" : "good" }, { label: t("common:kpi.timeSaved"), value: `${saved}%`, tone: "good" },
        ]} />
        <InsightLines items={[
          { id: "coverage", label: t("insLabel.coverage"), text: t("ins.coverage", { n: s.entries, v: int(s.value), p: samplePct }),
            basis: [[t("insBasis.entries"), s.entries], [t("insBasis.value"), int(s.value)], [t("insBasis.sample"), sample]] },
          { id: "flags", label: t("insLabel.flags"), text: t("ins.flags", { f: s.flags, e: s.flagged, d: s.decided, o: s.open }),
            basis: [[t("insBasis.flags"), s.flags], [t("insBasis.ent"), s.flagged], [t("insBasis.dec"), s.decided], [t("insBasis.open"), s.open]] },
          { id: "findings", label: t("insLabel.findings"), text: s.findings ? t("ins.findings", { k: s.findings, v: int(s.findingsValue) }) : t("ins.findingsNone"),
            basis: [[t("insBasis.find"), s.findings], [t("insBasis.fv"), int(s.findingsValue)]] },
        ]} />
        <div className="grid2">
          <div className="card">
            <h3>{t("covTitle")}</h3>
            <div className="bars">
              <div className="bar"><label>{t("covThis")}</label><div><span className="b-auto" /></div><b>100%</b></div>
              <div className="bar"><label>{t("covManual")}</label><div><span className="b-manual" style={{ "--w": `${samplePct}%` } as CSSProperties} /></div><b>{samplePct}%</b></div>
            </div>
            <p className="muted small">{t("covNote", { n: s.entries, p: samplePct })}</p>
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
              { label: t(rc + "rule"), role: "party" }, { label: t(rc + "flagged"), role: "amount", className: "num" }, { label: t(rc + "findings"), className: "num" },
              { label: t(rc + "cleared"), className: "num" }, { label: t(rc + "open"), role: "status", className: "num" },
            ]}
            rows={D.RULES.map((ru) => {
              const fl = D.FLAGS.filter((f) => f.rule === ru);
              const fi = fl.filter((f) => stOf(decs, f) === "finding").length, cl = fl.filter((f) => stOf(decs, f) === "clear").length, op = fl.length - fi - cl;
              return { key: ru, cells: [<strong>{t(`rule.${ru}`)}</strong>, fl.length, fi, cl, <span className={`tag ${op ? "" : "approved"}`}>{op}</span>] };
            })}
          />
        </div>
        <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>
        <AuditLog rows={log.map((e, n): AuditRow => {
          const f = D.FLAGS.find((x) => x.id === e.id)!, en = f.entry;
          return {
            key: `${n}-${e.id}`, time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
            action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : e.action,
            title: en.doc, subject: `${t(`rule.${f.rule}`)} · ${tx(clientById(en.client).name)}, ${money(en.amount)} RSD`, by: t("auditUser"),
            change: `${stName(e.before)} → ${stName(e.after)}`, reason: e.note || undefined,
          };
        })} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <StepActions extra={<CsvExportButton label={t("common:actions.exportLog")} filename="testiranje-knjizenja-2026-11.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language: one row per flag, then one row per audit-log entry.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const rows: (string | number)[][] = [["source", "client", "entry", "date", "debit", "credit", "amount_rsd", "rule", "ai_risk", "ai_confidence", "status", "note", "decided_at", "decided_by"]];
    const stamp = (d: Date) => d.toISOString().replace("T", " ").slice(0, 19);
    const iso = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;
    const last: Record<string, (typeof log)[number]> = {};
    log.slice().reverse().forEach((x) => { last[x.id] = x; });
    D.FLAGS.forEach((f) => {
      const e = f.entry, d = decs[f.id], a = last[f.id];
      rows.push(["flag", clientById(e.client).name, e.doc, iso(e.d), e.dr, e.cr, e.amount.toFixed(2), en(`rule.${f.rule}`), e.score, e.conf, d ? d.kind : "open", d ? d.note : "", d && a ? stamp(a.at) : "", d ? D.USER : ""]);
    });
    log.slice().reverse().forEach((x) => {
      const f = D.FLAGS.find((y) => y.id === x.id)!, e = f.entry;
      rows.push(["audit_log", clientById(e.client).name, e.doc, iso(e.d), e.dr, e.cr, e.amount.toFixed(2), en(`rule.${f.rule}`), e.score, e.conf, `${x.action} (${x.before} -> ${x.after})`, x.note, stamp(x.at), D.USER]);
    });
    return rows;
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, rules, review, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/journal-entry-testing/help/" steps={steps} />;
}

export default function JournalEntryTesting() {
  return moduleRoutes("journal-entry-testing", <ApiScreen load={api.journalEntryTesting.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
