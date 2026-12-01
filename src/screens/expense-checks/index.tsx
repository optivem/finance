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
import { CardTop, ModulePage, StepActions, StepHeading, useStepNav, type StepNav } from "@/module-template/ModulePage";
import { actionClass, pageAction, type Suggested } from "@/module-template/DecisionButtons";
import { BulkConfirmBar, RowPick, SelectAll, useBulkSelection } from "@/module-template/BulkSelection";
import { formatDate, formatDuration, formatInt, formatMoney, formatPct, formatTime } from "@/lib/format";
import type { CsvColumn } from "@/lib/csv";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import type { ExpenseDto } from "@/lib/contracts";
import { ApiScreen } from "@/components/ApiScreen";
import type { Flag, Order } from "./data";
import { D, bindData, catOf, isoDay, pickable, stats, stOf, type Dec, type How, type Kind, type LogRow, type State } from "./logic";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import "./style.css";

const NS = "expense-checks";
type FormKind = "return" | "accept" | "confirm" | "other";

/** Formatting helpers that follow the display language. */
function useFmt() {
  const { lang, locale, tx } = useTx();
  return {
    lang, locale, tx,
    money: (n: number) => formatMoney(n, locale),
    /** KPI tiles round money to whole units (#130). */
    whole: (n: number) => formatMoney(n, locale, undefined, { whole: true }),
    int: (n: number) => formatInt(n, locale),
    duration: (min: number) => formatDuration(min, locale),
    dateStr: (d: number) => formatDate(isoDay(d), locale),
    range: (a: number, b: number) => `${formatDate(isoDay(a), locale, { year: false })} – ${formatDate(isoDay(b), locale)}`,
  };
}

/** One flag of a line: the reason, the AI suggestion (AI flags), and the buttons or the decision form or the decision made. */
function FlagItem({ f, d, form, onOpen, onCancel, onSave, onUndo }: {
  f: Flag; d?: Dec; form: FormKind | null;
  onOpen: (kind: FormKind) => void; onCancel: () => void; onSave: (kind: Kind, note: string, how: How) => void; onUndo: () => void;
}) {
  const { t } = useTranslation("expense-checks");
  const { money, int, dateStr } = useFmt();
  const l = f.line, o = l.order, isAi = f.rule === "ai";
  const stName = (k: State) => t({ open: "tOpen", returned: "tReturned", accepted: "tAccepted", business: "tBusiness", private: "tPrivate", query: "tQuery" }[k]);

  const detail = () => {
    if (f.rule === "da") return t("dr.da", { d: l.days, r: money(l.rate!), limit: money(D.ALLOW_LIMIT) });
    if (f.rule === "km") return t("dr.km", { km: int(l.km!), r: money(l.rate!), limit: money(D.KM_LIMIT) });
    if (f.rule === "od") return t("dr.od", { d: dateStr(l.d), a: dateStr(o.d0), b: dateStr(o.d1) });
    if (f.rule === "mr") return t("dr.mr");
    if (f.rule === "du") return t("dr.du");
    return t("dr.pl", { what: t(f.what!), v: money(f.v!), cap: money(f.cap!) });
  };

  const a = f.ai;
  const low = !!a && a.conf < D.AI_LOW;
  // One filled action per row (#135): an AI flag fills "Confirm" unless its confidence is low; a rule flag has no suggestion.
  const sug: Suggested = isAi && !low ? "accept" : "none";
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
        <div className="ai-btns fl-acts">
          <Button variant="ok" className={actionClass("accept", sug)} data-open={f.id} onClick={() => onOpen("confirm")}>{t("btnConfirm")}</Button>
          <Button className={actionClass("other", sug)} data-open={f.id} onClick={() => onOpen("other")}>{t("btnOther")}</Button>
        </div>
      ) : (
        <div className="ai-btns fl-acts">
          <Button variant="no" className={actionClass("reject", sug)} data-open={f.id} onClick={() => onOpen("return")}>{t("btnReturn")}</Button>
          <Button variant="ok" className={actionClass("accept", sug)} data-open={f.id} onClick={() => onOpen("accept")}>{t("btnAccept")}</Button>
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
  const { lang, locale, tx, money, whole, int, duration, dateStr, range } = useFmt();
  const [cur, setCur] = useClient("c1"); // client being reviewed: the shared client choice (#128)
  const [hideDone, setHideDone] = useState(false);
  const [openForm, setOpenForm] = useState<{ id: string; kind: FormKind } | null>(null);
  const { decisions: decs, log, decide, decideMany, undo } = useDecisionStore<Dec, LogRow>({ saved: dto.state, save: api.expenseChecks.save });
  const sel = useBulkSelection(pickable(decs, cur));
  const focus = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());

  const stName = (k: State) => t({ open: "tOpen", returned: "tReturned", accepted: "tAccepted", business: "tBusiness", private: "tPrivate", query: "tQuery" }[k]);
  const pick = (c: ClientId) => { setCur(c); setOpenForm(null); };

  const doSave = (id: string, kind: Kind, note: string, how: How) => { setOpenForm(null); decide(id, { kind, note, how }, (prev) => ({ at: new Date(), id, action: kind, before: prev?.kind ?? "open", after: kind, note, how })); focus(`[data-undo="${id}"]`); };
  // Bulk confirm (#129): the AI suggestion of every open AI flag on the picked lines is confirmed; one audit entry per flag.
  const confirmMany = (lineIds: string[]) => {
    const fs = D.FLAGS.filter((f) => lineIds.includes(f.line.id) && f.rule === "ai" && f.ai && stOf(decs, f) === "open");
    const byId = new Map(fs.map((f) => [f.id, f]));
    decideMany(fs.map((f) => f.id), (id) => ({ kind: catOf(byId.get(id)!.ai!.sugg), note: "", how: "confirmed" }),
      (id, prev) => { const kind = catOf(byId.get(id)!.ai!.sugg); return { at: new Date(), id, action: kind, before: prev?.kind ?? "open", after: kind, note: "", how: "confirmed", bulk: true }; });
  };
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
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename="expense-checks-clients-2026-11.csv" columns={clientCols} data={[...CLIENTS]} />} />
        <ResponsibleAiNote>{t("frame")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("common:kpi.clients"), value: CLIENTS.length },
          { label: t("kOrders"), value: int(all.orders) },
          { label: t("kFlags"), value: int(all.flags), state: { done: all.decided, total: all.flags, attention: all.open } },
          { label: t("kDecided"), value: `${int(all.decided)} / ${int(all.flags)}`, state: { done: all.decided, total: all.flags } },
        ]} />
        <div className="card">
          <CardTop title={t("clientsTitle")} action={<Button className={pageAction(true)} onClick={() => { pick("c1"); go(1); }}>{t("openBtn")}</Button>} />
          <StackTable
            columns={[
              { label: t(k + "client"), role: "party", sortable: "text" }, { label: t(k + "orders"), className: "num", sortable: "number" }, { label: t(k + "claimed"), role: "amount", className: "num", sortable: "number" },
              { label: t(k + "decided"), role: "status", sortable: "number" }, { label: t(k + "saved"), role: "date", className: "num", sortable: "number" }, { label: t(k + "flags"), className: "num", sortable: "number" }, { label: "", role: "act", className: "cact" },
            ]}
            rows={CLIENTS.map((c) => {
              const s = stats(decs, c.id);
              return {
                key: c.id,
                values: [tx(c.name), s.orders, s.claimed, s.flags ? s.decided / s.flags : 0, s.savedMin, s.flags],
                cells: [
                  <strong>{tx(c.name)}</strong>, int(s.orders), money(s.claimed),
                  <span className={`tag ${s.open === 0 ? "approved" : ""}`}>{int(s.decided)} / {int(s.flags)}</span>, duration(s.savedMin), int(s.flags),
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
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename={`travel-orders-${cur}-2026-11.csv`} columns={orderCols} data={() => D.ORDERS.filter((o) => o.client === cur)} />} />
        <ClientPicker value={cur} onChange={pick} />
        <KpiTiles items={[
          { label: t("kOrdersC"), value: int(s.orders) }, { label: t("kLines"), value: int(s.lines) },
          { label: t("kClaimed"), value: whole(s.claimed) }, { label: t("kFlagsC"), value: int(s.flags), state: { done: s.decided, total: s.flags, attention: s.open } },
        ]} />
        <div className="card">
          <h3>{t("rulesTitle")}</h3>
          <ol className="rules-list">
            {D.RULES.map((r) => (
              <li key={r}>
                <div className="rl-head"><strong>{t(`rule.${r}`)}</strong><span className="tag">{t("ruleCount", { n: mine.filter((f) => f.rule === r).length })}</span></div>
                <p className="muted small">{desc(r)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>{t("popTitle")}</h3>
          <StackTable
            search defaultSort={{ col: 3, dir: "asc" }}
            columns={[
              { label: t(k + "no"), sortable: "text" }, { label: t(k + "who"), role: "party", sortable: "text" }, { label: t(k + "trip"), sortable: "text" }, { label: t(k + "dates"), role: "date", sortable: "date" },
              { label: t(k + "allow"), className: "num", sortable: "number" }, { label: t(k + "total"), role: "amount", className: "num", sortable: "number" }, { label: t(k + "flags"), role: "status" },
            ]}
            rows={D.ORDERS.filter((o) => o.client === cur).map((o) => ({
              key: o.id,
              values: [o.id, tx(o.who), tx(o.city), isoDay(o.d0), o.lines[0].amount, o.lines.reduce((x, l) => x + l.amount, 0)],
              search: o.lines.flatMap((l) => l.rflags.map((f) => t(`rule.${f.rule}`))).join(" "),
              cells: [
                <span className="mono">{o.id}</span>, tx(o.who), <>{tx(o.city)} <small className="muted">{t("nights", { count: o.nights })}</small></>, range(o.d0, o.d1),
                money(o.lines[0].amount), money(o.lines.reduce((x, l) => x + l.amount, 0)), orderTags(o),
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
    const ls = D.LINES.filter((l) => l.client === cur && l.rflags.length);
    const open = D.FLAGS.filter((f) => f.line.client === cur && stOf(decs, f) === "open").length;
    const list = hideDone ? ls.filter((l) => l.rflags.some((f) => stOf(decs, f) === "open")) : ls;
    const suggOf = (l: (typeof ls)[number]) => l.rflags.find((f) => f.ai)?.ai;
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} actions={<CsvExportButton variant="default" className={pageAction(false)} filename={`expense-flags-${cur}-2026-11.csv`} columns={flagCols} data={() => D.FLAGS.filter((f) => f.line.client === cur)} />} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <div className="clientbar">
          <ClientPicker value={cur} onChange={pick} />
          <Button id="hideBtn" aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}>{hideDone ? t("showDone") : t("hideDone")}</Button>
        </div>
        {open === 0 && (
          <div className="done-card"><h3><span aria-hidden="true">✓</span> {t("doneTitle")}</h3><p>{t("doneText")}</p><Button variant="link" onClick={() => go(3)}>{t("doneGo")} →</Button></div>
        )}
        <p className="muted small">{t("bulkNote")}</p>
        <SelectAll sel={sel} />
        <div className="ai-list compact je-compact">
          {list.map((l) => {
            const allDone = l.rflags.every((f) => stOf(decs, f) !== "open");
            const low = l.rflags.some((f) => f.rule === "ai" && f.ai!.conf < D.AI_LOW && stOf(decs, f) === "open");
            return (
              <article key={l.id} className={`ai je-row ${low ? "flag" : ""} ${allDone ? "approved" : ""}`} data-line={l.id}>
                <div className="ai-row">
                  <RowPick sel={sel} id={l.id} label={`${l.order.id} · ${tx(l[lang])}`} />
                  <div className="ai-main">
                    <div className="je-meta"><span className="mono">{l.order.id}</span> · {dateStr(l.d)} · {tx(l.order.who)}</div>
                    <div className="ai-line"><strong>{tx(l[lang])}</strong> <span className="je-amt">{money(l.amount)} <small>RSD</small></span></div>
                    <p className="small">{tx(l.order.city)}, {range(l.order.d0, l.order.d1)}</p>
                  </div>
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
        <BulkConfirmBar
          sel={sel}
          items={ls.map((l) => { const a = suggOf(l); return { id: l.id, label: <><span className="mono">{l.order.id}</span> · {tx(l[lang])}{a ? ` → ${t(`cat.${catOf(a.sugg)}`)}` : ""}</>, detail: `${money(l.amount)} RSD` }; })}
          note={t("bulkEntryNote")}
          onConfirm={confirmMany}
        />
        <StepActions extra={<NextBtn filled={sel.pickable.length === 0} />} />
      </>
    );
  };

  // ---- Step 3: result ----
  const result = () => {
    const s = stats(decs, null);
    const saved = Math.round((s.savedMin / s.manual) * 100);
    const heldKinds: State[] = ["returned", "private", "query"], okKinds: State[] = ["accepted", "business"];
    const h = duration(s.savedMin);
    const tc = "tCols.", rc = "rCols.";
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} actions={<>{exportFlags()}{exportLog()}</>} />
        <KpiTiles items={[
          { label: t("kChecked"), value: int(s.orders) }, { label: t("kClaimedR"), value: whole(s.claimed) },
          { label: t("kFlagsR"), value: int(s.flags), state: { done: s.decided, total: s.flags, attention: s.open } }, { label: t("kDecidedR"), value: `${int(s.decided)} / ${int(s.flags)}`, state: { done: s.decided, total: s.flags } },
          { label: t("kHeld"), value: whole(s.held) }, { label: t("kOpenR"), value: int(s.open), state: { done: s.decided, total: s.flags, attention: s.open } },
          { label: t("common:kpi.timeSaved"), value: formatPct(saved, locale) }, { label: t("kHours"), value: h },
        ]} />
        <InsightLines items={[
          { id: "orders", label: t("insLabel.orders"), text: t("ins.orders", { n: int(s.orders), o: int(s.lines), v: money(s.claimed) }),
            basis: [[t("insBasis.orders"), int(s.orders)], [t("insBasis.lines"), int(s.lines)], [t("insBasis.value"), money(s.claimed)]] },
          { id: "flags", label: t("insLabel.flags"), text: t("ins.flags", { f: s.flags, d: s.decided, o: s.open }),
            basis: [[t("insBasis.flags"), s.flags], [t("insBasis.dec"), s.decided], [t("insBasis.open"), s.open]] },
          { id: "held", label: t("insLabel.held"), text: t("ins.held", { v: money(s.held), h }),
            basis: [[t("insBasis.held"), money(s.held)], [t("insBasis.hours"), h]] },
        ]} />
        <div className="card">
          <h3>{t("timeTitle")}</h3>
          <div className="bars">
            <div className="bar"><label>{t("timeManual")}</label><div><span className="b-manual" /></div><b>{duration(s.manual)}</b></div>
            <div className="bar"><label>{t("timeAuto")}</label><div><span className="b-auto" style={{ "--w": `${(s.auto / s.manual) * 100}%` } as CSSProperties} /></div><b>{duration(s.auto)}</b></div>
            <p className="per-month">{t("perMonth", { h })}</p>
          </div>
          <p className="muted small">{t("timeNote")}</p>
        </div>
        <div className="card">
          <h3>{t("clientTimeTitle")}</h3>
          <StackTable
            columns={[
              { label: t(tc + "client"), role: "party", sortable: "text" }, { label: t(tc + "orders"), className: "num", sortable: "number" }, { label: t(tc + "manual"), className: "num", sortable: "number" },
              { label: t(tc + "auto"), className: "num", sortable: "number" }, { label: t(tc + "saved"), role: "amount", className: "num", sortable: "number" },
            ]}
            rows={CLIENTS.map((c) => {
              const x = stats(decs, c.id);
              return { key: c.id, values: [tx(c.name), x.orders, x.manual, x.auto, x.savedMin], cells: [<strong>{tx(c.name)}</strong>, int(x.orders), duration(x.manual), duration(x.auto), duration(x.savedMin)] };
            })}
          />
        </div>
        <div className="card">
          <h3>{t("ruleTitle")}</h3>
          <StackTable
            columns={[
              { label: t(rc + "rule"), role: "party", sortable: "text" }, { label: t(rc + "flagged"), role: "amount", className: "num", sortable: "number" }, { label: t(rc + "held"), className: "num", sortable: "number" },
              { label: t(rc + "accepted"), className: "num", sortable: "number" }, { label: t(rc + "open"), role: "status", className: "num", sortable: "number" },
            ]}
            rows={D.RULES.map((ru) => {
              const fl = D.FLAGS.filter((f) => f.rule === ru);
              const he = fl.filter((f) => heldKinds.includes(stOf(decs, f))).length, ac = fl.filter((f) => okKinds.includes(stOf(decs, f))).length, op = fl.length - he - ac;
              return { key: ru, values: [t(`rule.${ru}`), fl.length, he, ac, op], cells: [<strong>{t(`rule.${ru}`)}</strong>, int(fl.length), int(he), int(ac), <span className={`tag ${op ? "warn" : "approved"}`}>{int(op)}</span>] };
            })}
          />
        </div>
        <div className="card"><h3>{t("common:rai.title")}</h3><ul className="rai">{(t("rai", { returnObjects: true }) as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>
        <AuditLog rows={log.map((e, n): AuditRow => {
          const f = D.FLAGS.find((x) => x.id === e.id)!, l = f.line;
          return {
            key: `${n}-${e.id}`, time: formatTime(e.at, locale, true), badge: e.bulk ? t("bulkBadge") : undefined,
            action: e.action, actionLabel: t(`auditAct.${e.action}`), tone: e.action === "undone" ? "" : "dec",
            title: l.order.id, subject: `${t(`rule.${f.rule}`)} · ${tx(clientById(l.client).name)}, ${money(l.amount)} RSD`, by: t("auditUser"),
            change: `${stName(e.before)} → ${stName(e.after)}`, reason: [e.how ? t(`auditHow.${e.how}`) : "", e.note].filter(Boolean).join(" · ") || undefined,
          };
        })} title={t("common:audit.title")} lead={t("auditLead")} empty={t("auditEmpty")} />

        <StepActions />
      </>
    );
  };

  // CSV (#131): headers and words in the active language, numbers with its decimal mark, ISO dates.
  const clientCols: CsvColumn<(typeof CLIENTS)[number]>[] = [
    { header: t("cCols.client"), value: (c) => tx(c.name) },
    { header: t("cCols.orders"), value: (c) => stats(decs, c.id).orders, type: "number", decimals: 0 },
    { header: t("cCols.claimed"), value: (c) => stats(decs, c.id).claimed, type: "number" },
    { header: t("cCols.decided"), value: (c) => stats(decs, c.id).decided, type: "number", decimals: 0 },
    { header: t("cCols.flags"), value: (c) => stats(decs, c.id).flags, type: "number", decimals: 0 },
    { header: t("csv.savedMin"), value: (c) => stats(decs, c.id).savedMin, type: "number", decimals: 0 },
  ];
  const orderCols: CsvColumn<Order>[] = [
    { header: t("cols.no"), value: (o) => o.id }, { header: t("cols.who"), value: (o) => tx(o.who) }, { header: t("cols.trip"), value: (o) => tx(o.city) },
    { header: t("csv.from"), value: (o) => isoDay(o.d0), type: "date" }, { header: t("csv.to"), value: (o) => isoDay(o.d1), type: "date" },
    { header: t("cols.allow"), value: (o) => o.lines[0].amount, type: "number" }, { header: t("cols.total"), value: (o) => o.lines.reduce((x, l) => x + l.amount, 0), type: "number" },
    { header: t("cols.flags"), value: (o) => [...new Set(o.lines.flatMap((l) => l.rflags.map((f) => t(`rule.${f.rule}`))))].join(", ") },
  ];
  const flagCols: CsvColumn<Flag>[] = [
    { header: t("cCols.client"), value: (f) => tx(clientById(f.line.client).name) }, { header: t("cols.no"), value: (f) => f.line.order.id },
    { header: t("cols.who"), value: (f) => tx(f.line.order.who) }, { header: t("csv.date"), value: (f) => isoDay(f.line.d), type: "date" },
    { header: t("csv.line"), value: (f) => tx(f.line[lang]) }, { header: t("csv.amount"), value: (f) => f.line.amount, type: "number" },
    { header: t("rCols.rule"), value: (f) => t(`rule.${f.rule}`) }, { header: t("csv.aiSugg"), value: (f) => (f.ai ? t(`sugg.${f.ai.sugg}`) : "") },
    { header: t("common:kpi.confidence"), value: (f) => f.ai?.conf, type: "number", decimals: 0 },
    { header: t("csv.status"), value: (f) => stName(stOf(decs, f)) },
    { header: t("csv.note"), value: (f) => { const d = decs[f.id]; return d ? [d.how ? t(`auditHow.${d.how}`) : "", d.note].filter(Boolean).join(": ") : ""; } },
  ];
  const logCols: CsvColumn<LogRow>[] = [
    { header: t("csv.time"), value: (x) => x.at, type: "datetime" }, { header: t("csv.action"), value: (x) => `${t(`auditAct.${x.action}`)}${x.bulk ? ` (${t("bulkBadge")})` : ""}` },
    { header: t("cCols.client"), value: (x) => { const f = D.FLAGS.find((y) => y.id === x.id); return f ? tx(clientById(f.line.client).name) : ""; } },
    { header: t("cols.no"), value: (x) => D.FLAGS.find((y) => y.id === x.id)?.line.order.id ?? "" },
    { header: t("rCols.rule"), value: (x) => { const f = D.FLAGS.find((y) => y.id === x.id); return f ? t(`rule.${f.rule}`) : ""; } },
    { header: t("csv.change"), value: (x) => `${stName(x.before)} → ${stName(x.after)}` },
    { header: t("csv.note"), value: (x) => [x.how ? t(`auditHow.${x.how}`) : "", x.note].filter(Boolean).join(": ") },
    { header: t("csv.by"), value: () => t("auditUser") },
  ];
  const exportFlags = () => <CsvExportButton variant="default" className={pageAction(false)} filename="expense-checks-flags-2026-11.csv" columns={flagCols} data={D.FLAGS} />;
  const exportLog = () => <CsvExportButton variant="default" className={pageAction(false)} label={t("common:actions.exportLog")} filename="expense-checks-log-2026-11.csv" columns={logCols} data={() => log.slice().reverse()} />;

  const labels = t("steps", { returnObjects: true }) as string[];
  const steps = [overview, rules, review, result].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} helpTo="/expense-checks/help/" steps={steps} />;
}

/** Next as a page button: filled only when the page has no bulk confirm (#135). */
function NextBtn({ filled }: { filled: boolean }) {
  const { t } = useTranslation("expense-checks");
  const { step, count, go } = useStepNav();
  if (step >= count - 1) return null;
  return <Button className={pageAction(filled)} onClick={() => go(step + 1)}>{t("common:template.next")}</Button>;
}

export default function ExpenseChecks() {
  return moduleRoutes("expense-checks", <ApiScreen load={api.expenseChecks.get}>{(dto) => <Tracker dto={dto} />}</ApiScreen>);
}
