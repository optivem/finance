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
import { CardTop, ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import type { ExpenseDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Flag, Order } from "./data";
import { D, bindData, catOf, stats, stOf, type Dec, type How, type Kind, type LogRow, type State } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "expense-checks";
type FormKind = "return" | "accept" | "confirm" | "other";

/** Formatting helpers that follow the display language. */
function useFmt() {
  const { lang, locale, tx } = useTx();
  const nf = (d: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return {
    lang, locale, tx,
    money: (n: number) => nf(0).format(n),
    dec1: (n: number) => nf(1).format(n),
    dateStr: (d: number) => novDate(d, lang),
    range: (a: number, b: number) => novDate(`${a}–${b}`, lang),
  };
}

/** One flag of a line: the reason, the AI suggestion (AI flags), and the buttons or the decision form or the decision made. */
function FlagItem({ f, d, form, onOpen, onCancel, onSave, onUndo }: {
  f: Flag; d?: Dec; form: FormKind | null;
  onOpen: (kind: FormKind) => void; onCancel: () => void; onSave: (kind: Kind, note: string, how: How) => void; onUndo: () => void;
}) {
  const { t } = useTranslation("expense-checks");
  const { money, dateStr } = useFmt();
  const l = f.line, o = l.order, isAi = f.rule === "ai";
  const stName = (k: State) => t({ open: "tOpen", returned: "tReturned", accepted: "tAccepted", business: "tBusiness", private: "tPrivate", query: "tQuery" }[k]);

  const detail = () => {
    if (f.rule === "da") return t("dr.da", { d: l.days, r: money(l.rate!), limit: money(D.ALLOW_LIMIT) });
    if (f.rule === "km") return t("dr.km", { km: money(l.km!), r: money(l.rate!), limit: money(D.KM_LIMIT) });
    if (f.rule === "od") return t("dr.od", { d: dateStr(l.d), a: dateStr(o.d0), b: dateStr(o.d1) });
    if (f.rule === "mr") return t("dr.mr");
    if (f.rule === "du") return t("dr.du");
    return t("dr.pl", { what: t(f.what!), v: money(f.v!), cap: money(f.cap!) });
  };

  const a = f.ai;
  const low = !!a && a.conf < D.AI_LOW;
  const cls = d && (d.kind === "accepted" || d.kind === "business") ? "clear" : "dec";
  const how = d?.how === "confirmed" ? t("tConfirmed") : d?.how === "changed" ? t("tChanged") : "";

  return (
    <li className={`fl ${d ? "decided" : ""}`}>
      <div className="fl-top"><span className={`tag ${d ? "" : "warn"}`}>{t(`rule.${f.rule}`)}</span> {!isAi && <span className="fl-detail">{detail()}</span>}</div>
      {isAi && !d && a && (
        <div className="je-ai">
          <div className="je-score"><b>{t("aiSays", { s: t(`sugg.${a.sugg}`), r: t(`aiWhy.${a.key}`) })}</b><ConfidenceChip value={a.conf} /></div>
          <ConfidenceMeter value={a.conf} label={t("common:template.confidence")} />
          {low && <p className="lowwarn small">{t("lowConf")}</p>}
        </div>
      )}
      {d ? (
        <div className="fl-res">
          <span className={`tag ${cls}`}>{stName(d.kind)}</span>{how && <span className="tag">{how}</span>}<span className="fl-note">{d.note}</span>
          <Button variant="link" data-undo={f.id} onClick={onUndo}>{t("common:template.undo")}</Button>
        </div>
      ) : form ? (
        <FlagForm f={f} kind={form} onCancel={onCancel} onSave={onSave} />
      ) : isAi ? (
        <div className="fl-btns">
          <Button className="cta" data-open={f.id} onClick={() => onOpen("confirm")}>{t("btnConfirm")}</Button>
          <Button data-open={f.id} onClick={() => onOpen("other")}>{t("btnOther")}</Button>
        </div>
      ) : (
        <div className="fl-btns">
          <Button variant="no" data-open={f.id} onClick={() => onOpen("return")}>{t("btnReturn")}</Button>
          <Button variant="ok" data-open={f.id} onClick={() => onOpen("accept")}>{t("btnAccept")}</Button>
        </div>
      )}
    </li>
  );
}

/** The decision form of one flag. Return needs a note, accept a reason, an AI flag a category (and a note when it differs from the suggestion). */
function FlagForm({ f, kind, onCancel, onSave }: { f: Flag; kind: FormKind; onCancel: () => void; onSave: (kind: Kind, note: string, how: How) => void }) {
  const { t } = useTranslation("expense-checks");
  const id = useId();
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [sel, setSel] = useState(kind === "confirm" && f.ai ? catOf(f.ai.sugg) : kind === "accept" ? "0" : "");
  const [err, setErr] = useState<{ msg: string; exp: string } | null>(null);
  const [bad, setBad] = useState<"main" | "note" | null>(null);
  const reasons = t("acceptReasons", { returnObjects: true }) as string[];
  const enReasons = i18n.getFixedT("en", NS)("acceptReasons", { returnObjects: true }) as string[];

  useEffect(() => { document.getElementById(id)?.focus(); }, [id]);
  const fail = (msg: string, exp: string, which: "main" | "note", focusId: string) => { setErr({ msg, exp }); setBad(which); document.getElementById(focusId)?.focus(); };

  const save = () => {
    if (kind === "return") {
      const v = text.trim();
      if (!v) return fail(t("noteErr"), t("noteExp"), "main", id);
      onSave("returned", v, "");
    } else if (kind === "accept") onSave("accepted", enReasons[+sel], "");
    else {
      if (!sel) return fail(t("catErr"), t("catExp", { list: (["business", "private", "query"] as const).map((c) => t(`cat.${c}`)).join(", ") }), "main", id);
      const same = sel === catOf(f.ai!.sugg), n = note.trim();
      if (!same && !n) return fail(t("noteDiffErr"), t("noteDiffExp"), "note", `${id}-n`);
      onSave(sel as Kind, n, same ? "confirmed" : "changed");
    }
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); save(); }
    else if (e.key === "Escape") onCancel();
  };

  return (
    <div className="fl-form" onKeyDown={key}>
      {kind === "return" && (
        <>
          <label htmlFor={id}>{t("noteLabel")}</label>
          <input id={id} type="text" maxLength={160} placeholder={t("notePh")} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={bad === "main" || undefined} />
          {err && <ValidationIssue alert issue={bad ?? ""} source="user" field={err.msg} seen={bad === "note" ? note.trim() : ""} expected={err.exp} />}
        </>
      )}
      {kind === "accept" && (
        <>
          <label htmlFor={id}>{t("reasonLabel")}</label>
          <select id={id} value={sel} onChange={(e) => setSel(e.target.value)}>{reasons.map((r, i) => <option key={i} value={i}>{r}</option>)}</select>
        </>
      )}
      {(kind === "confirm" || kind === "other") && (
        <>
          <label htmlFor={id}>{t("catLabel")}</label>
          <select id={id} value={sel} onChange={(e) => setSel(e.target.value)} aria-invalid={bad === "main" || undefined}>
            <option value="">{t("catPh")}</option>
            {(["business", "private", "query"] as const).map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
          </select>
          {err && <ValidationIssue alert issue={bad ?? ""} source="user" field={err.msg} seen={bad === "note" ? note.trim() : ""} expected={err.exp} />}
          <label htmlFor={`${id}-n`}>{t("noteDiffLabel")}</label>
          <input id={`${id}-n`} type="text" maxLength={160} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={bad === "note" || undefined} />
        </>
      )}
      <div className="fl-btns">
        <Button variant="ok" onClick={save}>{t("save")}</Button>
        <Button onClick={onCancel}>{t("common:template.cancel")}</Button>
      </div>
    </div>
  );
}

function Tracker({ dto }: { dto: ExpenseDto }) {
  bindData(dto.data);
  const { t } = useTranslation("expense-checks");
  const { lang, locale, tx, money, dec1, dateStr, range } = useFmt();
  const [cur, setCur] = useClient("c1"); // client being reviewed: the shared client choice (#128)
  const [hideDone, setHideDone] = useState(false);
  const [openForm, setOpenForm] = useState<{ id: string; kind: FormKind } | null>(null);
  const { decisions: decs, log, decide, undo } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.expenseChecks.save });
  const focus = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());

  const stName = (k: State) => t({ open: "tOpen", returned: "tReturned", accepted: "tAccepted", business: "tBusiness", private: "tPrivate", query: "tQuery" }[k]);
  const pick = (c: ClientId) => { setCur(c); setOpenForm(null); };

  const doSave = (id: string, kind: Kind, note: string, how: How) => { setOpenForm(null); decide(id, { kind, note, how }, (prev) => ({ at: new Date(), id, action: kind, before: prev?.kind ?? "open", after: kind, note, how })); focus(`[data-undo="${id}"]`); };
  const doUndo = (id: string) => { undo(id, (prev) => ({ at: new Date(), id, action: "undone", before: prev?.kind ?? "open", after: "open", note: "", how: "" })); focus(`[data-open="${id}"]`); };

  const orderTags = (o: Order) => {
    const fl = o.lines.flatMap((l) => l.rflags);
    if (!fl.length) return <span className="tag">{t("noFlags")}</span>;
    return D.RULES.filter((r) => fl.some((f) => f.rule === r)).map((r) => {
      const open = fl.some((f) => f.rule === r && stOf(decs, f) === "open");
      return <span key={r} className={`tag ${open ? "warn" : ""}`}>{t(`rule.${r}`)}</span>;
    });
  };

  // ---- Step 0: clients ----
  const overview = ({ go }: StepNav) => {
    const all = stats(decs, null), k = "cCols.";
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        <ResponsibleAiNote>{t("frame")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: CLIENTS.length },
          { label: t("kOrders"), value: all.orders, tone: "good" },
          { label: t("kFlags"), value: all.flags, tone: "warn" },
          { label: t("kDecided"), value: `${all.decided} / ${all.flags}`, tone: "ai" },
        ]} />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button variant="primary" onClick={() => { pick("c1"); go(1); }}>{t("openBtn")}</Button>} />
          <StackTable
            columns={[
              { label: t(k + "client"), role: "party" }, { label: t(k + "orders"), className: "num" }, { label: t(k + "claimed"), role: "amount", className: "num" },
              { label: t(k + "decided"), role: "status" }, { label: t(k + "saved"), role: "date", className: "num" }, { label: t(k + "flags"), className: "num" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENTS.map((c) => {
              const s = stats(decs, c.id);
              return {
                key: c.id,
                cells: [
                  <strong>{tx(c.name)}</strong>, s.orders, money(s.claimed),
                  <span className={`tag ${s.open === 0 ? "approved" : ""}`}>{s.decided} / {s.flags}</span>, `${dec1(s.savedMin / 60)} h`, s.flags,
                  <Button variant="mini" onClick={() => { pick(c.id); go(1); }}>{t("common:actions.open")}</Button>,
                ],
              };
            })}
          />
        </div>
      </>
    );
  };

  // ---- Step 1: rules and travel orders ----
  const rules = () => {
    const s = stats(decs, cur), mine = D.FLAGS.filter((f) => f.line.client === cur), pol = D.POLICY[cur];
    const desc = (r: string) => t(`ruleDesc.${r}`, { limit: money(r === "km" ? D.KM_LIMIT : D.ALLOW_LIMIT), hotelCap: money(pol.hotelCap), mealCap: money(pol.mealCap) });
    const k = "cols.";
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <ClientPicker value={cur} onChange={pick} />
        <KpiTiles items={[
          { label: t("kOrdersC"), value: s.orders }, { label: t("kLines"), value: s.lines, tone: "good" },
          { label: t("kClaimed"), value: money(s.claimed) }, { label: t("kFlagsC"), value: s.flags, tone: "warn" },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules-list">
            {D.RULES.map((r) => (
              <li key={r}>
                <div className="rl-head"><strong>{t(`rule.${r}`)}</strong><span className="tag warn">{t("ruleCount", { n: mine.filter((f) => f.rule === r).length })}</span></div>
                <p className="muted small">{desc(r)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>{t("popTitle")}</h3>
          <StackTable
            columns={[
              { label: t(k + "no") }, { label: t(k + "who"), role: "party" }, { label: t(k + "trip") }, { label: t(k + "dates"), role: "date" },
              { label: t(k + "allow"), className: "num" }, { label: t(k + "total"), role: "amount", className: "num" }, { label: t(k + "flags"), role: "status" },
            ]}
            rows={D.ORDERS.filter((o) => o.client === cur).map((o) => ({
              key: o.id,
              cells: [
                <span className="mono">{o.id}</span>, tx(o.who), <>{tx(o.city)} <small className="muted">{t("nights", { count: o.nights })}</small></>, range(o.d0, o.d1),
                money(o.lines[0].amount), money(o.lines.reduce((x, l) => x + l.amount, 0)), orderTags(o),
              ],
            }))}
          />
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 2: review the flags ----
  const review = ({ go }: StepNav) => {
    const ls = D.LINES.filter((l) => l.client === cur && l.rflags.length);
    const open = D.FLAGS.filter((f) => f.line.client === cur && stOf(decs, f) === "open").length;
    const list = hideDone ? ls.filter((l) => l.rflags.some((f) => stOf(decs, f) === "open")) : ls;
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
          {list.map((l) => {
            const allDone = l.rflags.every((f) => stOf(decs, f) !== "open");
            const low = l.rflags.some((f) => f.rule === "ai" && f.ai!.conf < D.AI_LOW && stOf(decs, f) === "open");
            return (
              <article key={l.id} className={`je ${low ? "lowc" : ""} ${allDone ? "done" : ""}`}>
                <div className="je-head">
                  <div className="je-main">
                    <span className="mono">{l.order.id}</span> · {dateStr(l.d)} · {tx(l.order.who)}
                    <div className="je-line"><strong>{tx(l[lang])}</strong></div>
                    <div className="je-acc">{tx(l.order.city)}, {range(l.order.d0, l.order.d1)}</div>
                  </div>
                  <div className="je-amt">{money(l.amount)} <small>RSD</small></div>
                </div>
                <ul className="flags">
                  {l.rflags.map((f) => (
                    <FlagItem
                      key={f.id} f={f} d={decs[f.id]} form={openForm?.id === f.id ? openForm.kind : null}
                      onOpen={(kind) => setOpenForm({ id: f.id, kind })}
                      onCancel={() => { setOpenForm(null); focus(`[data-open="${f.id}"]`); }}
                      onSave={(kind, note, how) => doSave(f.id, kind, note, how)}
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
    const s = stats(decs, null);
    const saved = Math.round((s.savedMin / s.manual) * 100);
    const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`);
    const heldKinds: State[] = ["returned", "private", "query"], okKinds: State[] = ["accepted", "business"];
    const n0 = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }), h = dec1(s.savedMin / 60);
    const tc = "tCols.", rc = "rCols.";
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <KpiTiles items={[
          { label: t("kChecked"), value: s.orders }, { label: t("kClaimedR"), value: money(s.claimed), tone: "good" },
          { label: t("kFlagsR"), value: s.flags, tone: "warn" }, { label: t("kDecidedR"), value: `${s.decided} / ${s.flags}`, tone: "ai" },
          { label: t("kHeld"), value: money(s.held) }, { label: t("kOpenR"), value: s.open, tone: s.open ? "warn" : "good" },
          { label: t("common:kpi.timeSaved"), value: `${saved}%`, tone: "good" }, { label: t("kHours"), value: h, tone: "good" },
        ]} />
        <InsightLines items={[
          { id: "orders", label: t("insLabel.orders"), text: t("ins.orders", { n: s.orders, o: s.lines, v: n0.format(s.claimed) }),
            basis: [[t("insBasis.orders"), s.orders], [t("insBasis.lines"), s.lines], [t("insBasis.value"), n0.format(s.claimed)]] },
          { id: "flags", label: t("insLabel.flags"), text: t("ins.flags", { f: s.flags, d: s.decided, o: s.open }),
            basis: [[t("insBasis.flags"), s.flags], [t("insBasis.dec"), s.decided], [t("insBasis.open"), s.open]] },
          { id: "held", label: t("insLabel.held"), text: t("ins.held", { v: n0.format(s.held), h }),
            basis: [[t("insBasis.held"), n0.format(s.held)], [t("insBasis.hours"), h]] },
        ]} />
        <div className="card">
          <h3>{t("timeTitle")}</h3>
          <div className="bars">
            <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{fmt(s.manual)}</b></div>
            <div className="bar"><label>{t("timeAuto")}</label><div><span className="b-auto" style={{ "--w": `${(s.auto / s.manual) * 100}%` } as CSSProperties} /></div><b>{fmt(s.auto)}</b></div>
            <p className="per-month">{t("perMonth", { h })}</p>
          </div>
          <p className="muted small">{t("timeNote")}</p>
        </div>
        <div className="card">
          <h3>{t("clientTimeTitle")}</h3>
          <StackTable
            columns={[
              { label: t(tc + "client"), role: "party" }, { label: t(tc + "orders"), className: "num" }, { label: t(tc + "manual"), className: "num" },
              { label: t(tc + "auto"), className: "num" }, { label: t(tc + "saved"), role: "amount", className: "num" },
            ]}
            rows={CLIENTS.map((c) => {
              const x = stats(decs, c.id);
              return { key: c.id, cells: [<strong>{tx(c.name)}</strong>, x.orders, Math.round(x.manual), Math.round(x.auto), dec1(x.savedMin / 60)] };
            })}
          />
        </div>
        <div className="card">
          <h3>{t("ruleTitle")}</h3>
          <StackTable
            columns={[
              { label: t(rc + "rule"), role: "party" }, { label: t(rc + "flagged"), role: "amount", className: "num" }, { label: t(rc + "held"), className: "num" },
              { label: t(rc + "accepted"), className: "num" }, { label: t(rc + "open"), role: "status", className: "num" },
            ]}
            rows={D.RULES.map((ru) => {
              const fl = D.FLAGS.filter((f) => f.rule === ru);
              const he = fl.filter((f) => heldKinds.includes(stOf(decs, f))).length, ac = fl.filter((f) => okKinds.includes(stOf(decs, f))).length, op = fl.length - he - ac;
              return { key: ru, cells: [<strong>{t(`rule.${ru}`)}</strong>, fl.length, he, ac, <span className={`tag ${op ? "warn" : "approved"}`}>{op}</span>] };
            })}
          />
        </div>
        <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>
        <AuditLog rows={log.map((e, n): AuditRow => {
          const f = D.FLAGS.find((x) => x.id === e.id)!, l = f.line;
          return {
            key: `${n}-${e.id}`, time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
            action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : "dec",
            title: l.order.id, subject: `${t(`rule.${f.rule}`)} · ${tx(clientById(l.client).name)}, ${money(l.amount)} RSD`, by: t("auditUser"),
            change: `${stName(e.before)} → ${stName(e.after)}`, reason: [e.how ? t(`auditHow.${e.how}`) : "", e.note].filter(Boolean).join(" · ") || undefined,
          };
        })} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <StepActions extra={<CsvExportButton label={t("common:actions.exportLog")} filename="provera-troskova-2026-11.csv" rows={csvRows} />} />
      </>
    );
  };

  // The CSV is always English, whatever the display language: one row per flag, then one row per audit-log entry.
  const csvRows = () => {
    const en = i18n.getFixedT("en", NS);
    const rows: (string | number)[][] = [["source", "client", "travel_order", "employee", "date", "line", "amount_rsd", "check", "ai_suggestion", "ai_confidence", "status", "note", "decided_at", "decided_by"]];
    const stamp = (d: Date) => d.toISOString().replace("T", " ").slice(0, 19);
    const iso = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;
    const last: Record<string, (typeof log)[number]> = {};
    log.slice().reverse().forEach((e) => { last[e.id] = e; });
    const base = (f: Flag): (string | number)[] => {
      const l = f.line;
      return [clientById(l.client).name, l.order.id, l.order.who, iso(l.d), l.en, l.amount.toFixed(2), en(`rule.${f.rule}`), f.ai ? f.ai.sugg : "", f.ai ? f.ai.conf : ""];
    };
    const how = (h: string) => (h ? en(`auditHow.${h}`) : "");
    D.FLAGS.forEach((f) => {
      const d = decs[f.id], a = last[f.id];
      rows.push(["flag", ...base(f), d ? d.kind : "open", d ? [d.how === "confirmed" ? "AI suggestion confirmed" : d.how === "changed" ? "decided differently" : "", d.note].filter(Boolean).join(": ") : "", d && a ? stamp(a.at) : "", d ? D.USER : ""]);
    });
    log.slice().reverse().forEach((x) => {
      const f = D.FLAGS.find((y) => y.id === x.id)!;
      rows.push(["audit_log", ...base(f), `${x.action} (${x.before} -> ${x.after})`, [how(x.how), x.note].filter(Boolean).join(": "), stamp(x.at), D.USER]);
    });
    // Cells that start with = + - @ would be read as formulas by Excel.
    return rows.map((r) => r.map((v) => (/^[=+\-@]/.test(String(v)) ? `'${v}` : v)));
  };

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, rules, review, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/expense-checks/help/" steps={steps} />;
}

export default function ExpenseChecks() {
  return moduleRoutes("expense-checks", <ApiScreen load={api.expenseChecks.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
