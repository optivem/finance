import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatDate, formatInt } from "@/lib/format";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, NEW_CLIENTS } from "@/lib/clients";
import { api } from "@/lib/api";
import type { MappingHubDto } from "@/lib/contracts";
import {
  CODE_TYPES, DIRS, cellKey, cellOf, entityOf, formatIban, isMapped, manyToOne, openUnmapped, parseAccount, sameAccount, splitKey, versionOf,
  type Book, type Cell, type CodeType, type Dir, type Entity, type OurRow, type Target, type Unmapped,
} from "@/lib/mapping";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import type { CsvColumn } from "@/lib/csv";
import { KpiTiles } from "@/module-template/KpiTiles";
import { Named } from "@/module-template/MappingUsed";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { ModulePage, StepActions, StepHeading, type StepNav } from "@/module-template/ModulePage";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useDecisionStore } from "@/module-template/useDecisions";
import { CONFIRM_BELOW, USER } from "./data";
import { codesText, counts, nextCell, parseCodes, shownRows, stateOf, withInbound, type EditProblem, type Filters, type LogRow } from "./logic";
import { useTargetName } from "./Slice";
import "./style.css";

const NS = "code-mapping"; // i18n namespace (the same literal is passed to useTranslation, which the key check reads)
const WIDE = "(min-width: 768px)";
const GLYPH: Record<Dir, string> = { in: "←", out: "→", both: "⇄" };
/** The failed records of the connector an unmapped code was seen in (#99). */
const failedLink = (u: Unmapped) => `/connectors/${u.entity}/${u.target}/#failed`;

/** True from 768px: the matrix is a table there; below it one card per our code. */
function useWide() {
  const get = () => typeof window !== "undefined" && !!window.matchMedia?.(WIDE).matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

function Hub({ dto }: { dto: MappingHubDto }) {
  const { t } = useTranslation("code-mapping");
  const { tx, locale } = useTx();
  const tname = useTargetName();
  const wide = useWide();
  const [params] = useSearchParams();
  const { decisions, log, update } = useDecisionStore<Cell, LogRow>({ saved: dto.state, save: api.codeMapping.save });
  const book: Book = { data: dto.data, decisions };
  const fromUrl = params.get("client");
  const [ent, setEnt] = useState<string>(fromUrl && entityOf(book, fromUrl) ? fromUrl : "c1");
  const e = entityOf(book, ent)!;
  const urlTarget = params.get("target") ?? "";
  const [f, setF] = useState<Filters>({
    target: e.targets.some((x) => x.id === urlTarget) ? urlTarget : "", type: (CODE_TYPES as readonly string[]).includes(params.get("type") ?? "") ? params.get("type") as CodeType : "",
    dir: (DIRS as string[]).includes(params.get("dir") ?? "") ? params.get("dir") as Dir : "", open: params.get("open") === "1",
  });
  const urlCell = params.get("cell");
  const [sel, setSel] = useState<string | null>(urlCell && urlTarget ? `${ent}|${urlTarget}|${urlCell}` : null);
  const [draft, setDraft] = useState<{ text: string; dir: Dir }>({ text: "", dir: "out" });
  const [problem, setProblem] = useState<EditProblem | null>(null);
  const [flash, setFlash] = useState<ReactNode>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [acct, setAcct] = useState("");
  const [acctShown, setAcctShown] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const pickId = useId();

  const nf = (n: number) => formatInt(n, locale);
  const stamp = (d: Date) => formatDate(d, locale, { year: false, time: true });
  const ename = (id: string) => tx(entityOf(book, id)?.name ?? id);
  const tOf = (en: Entity, id: string) => en.targets.find((x) => x.id === id);
  const rowOf = (en: Entity, type: CodeType, code: string) => en.rows.find((r) => r.type === type && r.code === code);
  const arr = (k: string) => t(k, { returnObjects: true }) as string[];

  // ---- Opening a cell in the editor ----
  const open = (key: string) => {
    const c = cellOf(book, key);
    setSel(key); setProblem(null); setFlash(null);
    setDraft({ text: codesText(c), dir: c?.dir ?? "out" });
  };
  // The deep link's cell (?client=…&target=…&cell=type:code) opens once in the editor.
  useEffect(() => { if (sel) open(sel); }, []);
  useEffect(() => { if (sel) editorRef.current?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const pickEntity = (id: string) => { setEnt(id); setSel(null); setFlash(null); setF((x) => ({ ...x, target: "" })); };

  // ---- Changes: each one is a new version of the entity's mapping and one line in the decision log ----
  const write = (key: string, next: Cell, action: LogRow["action"], records: number) => {
    const prev = cellOf(book, key);
    update((s) => ({
      ...s, decisions: { ...s.decisions, [key]: next },
      log: [{ at: new Date(), id: key, action, from: codesText(prev), to: codesText(next), dir: next.dir, v: next.v, records, by: USER }, ...s.log],
    }));
    setFlash(<>{t("savedFlash", { v: next.v })}{records > 0 && <> {t("remapped", { n: nf(records) })}</>}</>);
  };
  const saveCell = () => {
    if (!sel) return;
    const k = splitKey(sel), r = parseCodes(book, k.entity, k.target, k.type, draft.text);
    if ("problem" in r) { setProblem(r.problem); return; }
    setProblem(null);
    const prev = cellOf(book, sel);
    const records = prev && prev.dir !== "out" && codesText(prev) !== r.theirs.map((x) => x.code).join(", ") ? dto.data.RECORDS[sel] ?? 0 : 0;
    write(sel, nextCell(book, k.entity, r.theirs, draft.dir, USER), isMapped(prev) ? "changed" : "mapped", records);
  };
  const confirmCell = () => {
    if (!sel) return;
    const prev = cellOf(book, sel)!, k = splitKey(sel);
    write(sel, { ...nextCell(book, k.entity, prev.theirs, prev.dir, USER) }, "confirmed", 0);
  };
  const clearCell = () => {
    if (!sel) return;
    const prev = cellOf(book, sel), k = splitKey(sel);
    write(sel, nextCell(book, k.entity, [], prev?.dir ?? draft.dir, USER), "cleared", prev && prev.dir !== "out" ? dto.data.RECORDS[sel] ?? 0 : 0);
    setDraft((d) => ({ ...d, text: "" }));
  };
  const mapImport = (u: Unmapped, ours: string) => {
    const key = cellKey(u.entity, u.target, u.type, ours), prev = cellOf(book, key);
    const { theirs, dir } = withInbound(prev, u.theirs);
    write(key, nextCell(book, u.entity, theirs, dir, USER), isMapped(prev) ? "changed" : "mapped", u.records);
  };

  // ---- Shared pieces ----
  const picker = (
    <div className="picker cm-picker">
      <label htmlFor={pickId}>{t("entityLabel")}</label>
      <select id={pickId} value={ent} data-entity onChange={(x) => pickEntity(x.target.value)}>
        <optgroup label={t("pickClients")}>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}</optgroup>
        <optgroup label={t("pickNew")}>{NEW_CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}</optgroup>
        <optgroup label={t("pickGroup")}>{dto.data.ENTITIES.filter((x) => x.group).map((x) => <option key={x.id} value={x.id}>{tx(x.name)}</option>)}</optgroup>
      </select>
    </div>
  );
  const typeName = (ty: CodeType) => t(`common:mapping.type.${ty}`);
  const kpis = () => {
    const c = counts(book, e), u = openUnmapped(book).filter((x) => x.entity === ent);
    return <KpiTiles items={[
      { label: t("kRows"), value: nf(c.rows) }, { label: t("kOk"), value: nf(c.ok), tone: "good" },
      { label: t("kGap"), value: nf(c.gap), tone: c.gap ? "warn" : "good" }, { label: t("kWaiting"), value: nf(c.waiting + u.length), tone: "ai" },
    ]} />;
  };
  /** One cell's value: codes and names, direction, rule, and the one-to-many / many-to-one tags. */
  const value = (tg: Target, r: OurRow, many: Map<string, string[]>) => {
    const key = cellKey(ent, tg.id, r.type, r.code), st = stateOf(book, e, tg, r), c = cellOf(book, key);
    if (st === "na") return <span className="muted" aria-label={t("na")}>–</span>;
    if (st === "gap") return <span className="tag rejected" data-state="gap">{t("gap")}</span>;
    return (
      <span className="cm-val" data-state={st}>
        <span className="cm-codes">{c!.theirs.map((x) => <span key={x.code} className="cm-code"><code>{r.type === "bankAccount" ? formatIban(x.code) : x.code}</code>{x.name && <small> {tg.id === "group" ? x.name : tx(x.name)}</small>}</span>)}</span>
        <span className="cm-meta">
          <span className="cm-dir" title={t(`common:mapping.dir.${c!.dir}`)}>{GLYPH[c!.dir]} {t(`common:mapping.dir.${c!.dir}`)}</span>
          {st === "waiting" && <><ConfidenceChip value={c!.conf ?? 0} /> <span className="tag warn">{t("waiting")}</span></>}
          {c!.theirs.length > 1 && <span className="tag prog">{t("oneToMany")}</span>}
          {c!.theirs.some((x) => many.has(x.code)) && <span className="tag">{t("manyToOne")}</span>}
        </span>
      </span>
    );
  };
  const editBtn = (tg: Target, r: OurRow, body: ReactNode) => {
    const key = cellKey(ent, tg.id, r.type, r.code);
    return (
      <button type="button" className={`cm-cell ${sel === key ? "on" : ""}`} data-cell={key} aria-pressed={sel === key}
        aria-label={`${r.code} → ${tname(tg)}: ${t("edit")}`} onClick={() => open(key)}>{body}</button>
    );
  };

  // ---- The editor of one cell ----
  const editor = () => {
    if (!sel || !sel.startsWith(`${ent}|`)) return null;
    const k = splitKey(sel), tg = tOf(e, k.target), r = rowOf(e, k.type, k.code);
    if (!tg || !r) return null;
    const c = cellOf(book, sel), records = dto.data.RECORDS[sel] ?? 0, used = dto.data.USED_IN[sel] ?? [];
    const waiting = c?.rule === "ai" && (c.conf ?? 0) < CONFIRM_BELOW && isMapped(c);
    const allowed = dto.data.ALLOWED[`${k.target}|${k.type}`];
    const problemBox = (p: EditProblem) => {
      if (p.code === "account") {
        const [code, seen, expected] = p.expected.split(":");
        return <ValidationIssue id="cm-err" alert issue={p.code} source="user" field={t(`acctF.${code}`)} seen={seen} expected={<Named text={t(`acctE.${code}`)} names={[expected]} />} />;
      }
      return <ValidationIssue id="cm-err" alert issue={p.code} source="user" field={t(`errF.${p.code}`)} seen={p.seen} expected={<Named text={t(`errE.${p.code}`)} names={[p.expected || t("anyCode")]} />} />;
    };
    return (
      <div className="card cm-editor" ref={editorRef} data-editor={sel} tabIndex={-1}>
        <h3>{t("editTitle", { type: typeName(k.type) })}</h3>
        <p className="cm-edhead"><code>{r.code}</code> {tx(r.name)} <span aria-hidden="true">→</span> <strong>{tname(tg)}</strong></p>
        <dl className="cm-dl">
          <div><dt>{t("now")}</dt><dd>{isMapped(c) ? <><code>{codesText(c)}</code> · {t(`common:mapping.dir.${c!.dir}`)}</> : <span className="tag rejected">{t("gap")}</span>}</dd></div>
          {c && <div><dt>{t("ruleLabel")}</dt><dd>{c.rule === "ai" ? t("common:mapping.rule.ai", { conf: c.conf ?? 0 }) : c.rule === "person" ? t("common:mapping.rule.person", { by: tx(c.by ?? USER) }) : t("common:mapping.rule.seed")} · {t("versionN", { v: c.v })}</dd></div>}
          {records > 0 && <div><dt>{t("records")}</dt><dd>{nf(records)}</dd></div>}
          <div><dt>{t("usedIn")}</dt><dd>{used.length ? used.map((u, i) => <span key={u.ref}>{i > 0 && ", "}<Link to={`/${u.slug}/`}>{t(`common:modules.${u.slug}`)} · {u.ref}</Link></span>) : t("usedNone")}</dd></div>
        </dl>
        {waiting && (
          <div className="cm-suggest" data-suggestion>
            <p className="small">{t(`why.${c!.why ?? "name"}`)}</p>
            <ConfidenceMeter value={c!.conf ?? 0} />
            <Button variant="ok" className="cm-btn" data-confirm onClick={confirmCell}>{t("confirm")}</Button>
          </div>
        )}
        <div className="cm-form">
          <div className="cm-field">
            <label htmlFor="cm-codes">{t("theirCodes", { system: tname(tg) })}</label>
            <input id="cm-codes" list="cm-allowed" value={draft.text} data-codes aria-invalid={!!problem || undefined} aria-describedby={problem ? "cm-err" : "cm-hint"}
              onChange={(x) => setDraft((d) => ({ ...d, text: x.target.value }))} />
            <datalist id="cm-allowed">{(allowed ?? []).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</datalist>
            <small id="cm-hint" className="muted">{k.type === "bankAccount" ? t("hintAccount") : t("hint")}{allowed && <> {t("allowedList")}: <span className="mu-name">{allowed.map((x) => x.code).join(", ")}</span></>}</small>
          </div>
          <div className="cm-field">
            <label htmlFor="cm-dir">{t("dirLabel")}</label>
            <select id="cm-dir" value={draft.dir} data-dir onChange={(x) => setDraft((d) => ({ ...d, dir: x.target.value as Dir }))}>
              {DIRS.map((d) => <option key={d} value={d}>{t(`common:mapping.dir.${d}`)}</option>)}
            </select>
          </div>
        </div>
        {problem && <div data-problem={problem.code}>{problemBox(problem)}</div>}
        {records > 0 && c?.dir !== "out" && <p className="small cm-warn">{t("remapWarn", { n: nf(records) })}</p>}
        <div className="ai-btns cm-btns">
          <Button variant="primary" className="cm-btn" data-save-cell onClick={saveCell}>{t("save")}</Button>
          {isMapped(c) && <Button className="cm-btn" data-clear onClick={clearCell}>{t("clear")}</Button>}
          <Button variant="link" className="cm-btn" onClick={() => { setSel(null); setFlash(null); }}>{t("common:template.cancel")}</Button>
        </div>
        <p className="cm-flash" role="status" aria-live="polite" data-flash>{flash}</p>
      </div>
    );
  };

  // ---- Step 1: the matrix ----
  const matrix = () => {
    const cols = e.targets.filter((x) => !f.target || x.id === f.target);
    const rows = shownRows(book, e, f);
    const many = new Map(cols.flatMap((tg) => CODE_TYPES.map((ty) => [`${tg.id}|${ty}`, manyToOne(book, e, tg.id, ty)] as const)));
    const m = (tg: Target, ty: CodeType) => many.get(`${tg.id}|${ty}`)!;
    return (
      <>
        <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {picker}
        {kpis()}
        <div className="card cm-filters" role="group" aria-label={t("filters")}>
          <div className="cm-field">
            <label htmlFor="cm-f-target">{t("fTarget")}</label>
            <select id="cm-f-target" value={f.target} data-f="target" onChange={(x) => setF((s) => ({ ...s, target: x.target.value }))}>
              <option value="">{t("all")}</option>
              {e.targets.map((tg) => <option key={tg.id} value={tg.id}>{tname(tg)}</option>)}
            </select>
          </div>
          <div className="cm-field">
            <label htmlFor="cm-f-type">{t("fType")}</label>
            <select id="cm-f-type" value={f.type} data-f="type" onChange={(x) => setF((s) => ({ ...s, type: x.target.value as CodeType | "" }))}>
              <option value="">{t("all")}</option>
              {CODE_TYPES.filter((ty) => e.rows.some((r) => r.type === ty)).map((ty) => <option key={ty} value={ty}>{typeName(ty)}</option>)}
            </select>
          </div>
          <div className="cm-field">
            <label htmlFor="cm-f-dir">{t("fDir")}</label>
            <select id="cm-f-dir" value={f.dir} data-f="dir" onChange={(x) => setF((s) => ({ ...s, dir: x.target.value as Dir | "" }))}>
              <option value="">{t("all")}</option>
              {DIRS.map((d) => <option key={d} value={d}>{t(`common:mapping.dir.${d}`)}</option>)}
            </select>
          </div>
          <label className="cm-check"><input type="checkbox" checked={f.open} data-f="open" onChange={(x) => setF((s) => ({ ...s, open: x.target.checked }))} /> {t("fOpen")}</label>
        </div>
        {editor()}
        <p className="small muted" role="status">{t("shown", { n: rows.length, total: e.rows.length })}</p>
        {!rows.length ? <p className="card" data-empty>{t("noRows")}</p> : wide ? (
          <div className="card cm-wrap">
            <div className="cm-scroll" role="region" aria-label={t("matrixLabel")} tabIndex={0}>
              <table className="cm-t" data-matrix>
                <thead>
                  <tr><th scope="col">{t("ours")}</th>{cols.map((tg) => <th key={tg.id} scope="col">{tname(tg)}{tg.kind === "document" && <small className="muted"> · {t("doc")}</small>}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.type}:${r.code}`} data-row={`${r.type}:${r.code}`}>
                      <th scope="row"><code>{r.code}</code> <span>{tx(r.name)}</span><small className="muted cm-type">{typeName(r.type)}</small></th>
                      {cols.map((tg) => <td key={tg.id}>{stateOf(book, e, tg, r) === "na" ? value(tg, r, m(tg, r.type)) : editBtn(tg, r, value(tg, r, m(tg, r.type)))}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="cm-cards">
            {rows.map((r) => (
              <article key={`${r.type}:${r.code}`} className="card cm-card" data-row={`${r.type}:${r.code}`}>
                <h3><code>{r.code}</code> {tx(r.name)}</h3>
                <p className="small muted">{typeName(r.type)}</p>
                <dl className="cm-sys">
                  {cols.filter((tg) => stateOf(book, e, tg, r) !== "na").map((tg) => (
                    <div key={tg.id}><dt>{tname(tg)}</dt><dd>{editBtn(tg, r, value(tg, r, m(tg, r.type)))}</dd></div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        )}
        <StepActions />
      </>
    );
  };

  // ---- Step 2: unmapped codes of the last imports ----
  const imports = () => {
    const openList = openUnmapped(book);
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <div className="ai-list">
          {dto.data.UNMAPPED.map((u) => {
            const en = entityOf(book, u.entity)!, tg = tOf(en, u.target), done = !openList.includes(u);
            const ours = en.rows.filter((r) => r.type === u.type);
            const choice = pick[u.id] ?? u.suggest?.ours ?? ours[0]?.code;
            return (
              <article key={u.id} className={`ai cm-imp ${done ? "approved" : u.suggest && u.suggest.conf < 70 ? "flag" : ""}`} data-unmapped={u.id} data-state={done ? "done" : "open"}>
                <div className="ai-main">
                  <div className="ai-kind">{ename(u.entity)} · {tname(tg, u.target)} · {typeName(u.type)}</div>
                  <div className="ai-line"><code>{u.theirs.code}</code> {u.theirs.name && tx(u.theirs.name)}</div>
                  <p className="small">{t("seenIn", { n: nf(u.records) })} <span className="mu-name">{u.file}</span></p>
                  <p className="small"><Link to={failedLink(u)} data-failed-link={u.id}>{t("failedLink", { n: nf(u.records) })}</Link></p>
                  {done ? <p className="small"><span className="tag approved">{t("mappedTag")}</span> {t("cleared", { n: nf(u.records) })}</p> : (
                    <>
                      {u.suggest && (
                        <p className="small cm-sug"><span>{t("suggest")}: <code>{u.suggest.ours}</code> {tx(rowOf(en, u.type, u.suggest.ours)?.name ?? "")}</span> <ConfidenceChip value={u.suggest.conf} /> <span className="muted">{t(`why.${u.suggest.why}`)}</span></p>
                      )}
                      <div className="cm-imp-act">
                        <label htmlFor={`cm-u-${u.id}`} className="sr-only">{t("mapTo")}</label>
                        <select id={`cm-u-${u.id}`} value={choice} data-pick={u.id} onChange={(x) => setPick((p) => ({ ...p, [u.id]: x.target.value }))}>
                          {ours.map((r) => <option key={r.code} value={r.code}>{r.code} · {tx(r.name)}</option>)}
                        </select>
                        <Button variant="ok" className="cm-btn" data-map={u.id} onClick={() => choice && mapImport(u, choice)}>{choice === u.suggest?.ours ? t("confirmMap") : t("mapBtn")}</Button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className="cm-flash" role="status" aria-live="polite">{flash}</p>
        <StepActions />
      </>
    );
  };

  // ---- Step 3: bank accounts in both forms ----
  const accounts = () => {
    const res = acctShown === null ? null : parseAccount(acctShown);
    const list = dto.data.ENTITIES.filter((x) => !x.group && x.rows.some((r) => r.type === "bankAccount"));
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        <div className="cm-accts">
          {list.map((en) => en.rows.filter((r) => r.type === "bankAccount").map((r) => {
            const c = cellOf(book, cellKey(en.id, "bank", "bankAccount", r.code)), iban = c?.theirs[0]?.code ?? "";
            const same = !!iban && sameAccount(r.code, iban);
            return (
              <article key={en.id} className="card cm-acct" data-acct={en.id}>
                <h3>{tx(en.name)}</h3>
                <dl className="cm-dl">
                  <div><dt>{t("domestic")}</dt><dd><code>{r.code}</code></dd></div>
                  <div><dt>IBAN</dt><dd><code>{iban ? formatIban(iban) : "–"}</code></dd></div>
                </dl>
                <p className={`small ${same ? "cm-ok" : "cm-bad"}`} data-same={same}>{same ? `✓ ${t("same")}` : `✗ ${t("notSame")}`}</p>
              </article>
            );
          }))}
        </div>
        <div className="card cm-checker">
          <h3>{t("checkTitle")}</h3>
          <p className="small muted">{t("checkLead")}</p>
          <div className="cm-imp-act">
            <label htmlFor="cm-acct" className="sr-only">{t("checkLabel")}</label>
            <input id="cm-acct" value={acct} placeholder="160-0000000123456-78" data-acct-input onChange={(x) => setAcct(x.target.value)}
              onKeyDown={(x) => { if (x.key === "Enter") setAcctShown(acct); }} aria-describedby="cm-acct-res" />
            <Button className="cm-btn" data-acct-check onClick={() => setAcctShown(acct)}>{t("check")}</Button>
          </div>
          <div id="cm-acct-res" role="status" aria-live="polite" data-acct-result={res ? (res.ok ? "ok" : res.error.code) : ""}>
            {res && (res.ok ? (
              <dl className="cm-dl"><div><dt>{t("domestic")}</dt><dd><code>{res.domestic}</code></dd></div><div><dt>IBAN</dt><dd><code>{formatIban(res.iban)}</code></dd></div></dl>
            ) : <ValidationIssue issue={`acct_${res.error.code}`} source="user" field={t(`acctF.${res.error.code}`)} seen={res.error.seen} expected={<Named text={t(`acctE.${res.error.code}`)} names={[res.error.expected]} />} />)}
          </div>
        </div>
        <StepActions />
      </>
    );
  };

  // ---- Step 4: decision log and CSV ----
  const auditRows = (): AuditRow[] => log.map((x, n) => {
    const k = splitKey(x.id), en = entityOf(book, k.entity);
    return {
      key: String(n), time: stamp(x.at), action: x.action, actionLabel: t(`act.${x.action}`), tone: x.action === "cleared" ? "warn" : "approved",
      title: `${ename(k.entity)} · ${tname(en ? tOf(en, k.target) : undefined, k.target)}`, subject: `${typeName(k.type)} ${k.code}`,
      change: `${x.from || t("gap")} → ${x.to || t("gap")} · ${t(`common:mapping.dir.${x.dir}`)} · ${t("versionN", { v: x.v })}`,
      badge: x.records ? t("remappedShort", { n: nf(x.records) }) : undefined, by: tx(x.by),
    };
  });
  // One row per our code and system, as the matrix shows it; headers and values in the display language.
  const csvData = () => {
    const out: { entity: string; system: string; type: string; code: string; name: string; theirs: string; dir: string; rule: string; v: string | number }[] = [];
    for (const x of dto.data.ENTITIES) for (const tg of x.targets) for (const r of x.rows) {
      const st = stateOf(book, x, tg, r);
      if (st === "na") continue;
      const c = cellOf(book, cellKey(x.id, tg.id, r.type, r.code));
      out.push({ entity: x.name, system: tg.name ?? t(`common:mapping.target.${tg.id}`), type: r.type, code: r.code, name: r.name, theirs: codesText(c), dir: c?.dir ?? "", rule: isMapped(c) ? c!.rule : t("csv.unmapped"), v: c?.v ?? "" });
    }
    return out;
  };
  const csvColumns: CsvColumn<ReturnType<typeof csvData>[number]>[] = [
    { header: t("csv.entity"), value: (r) => r.entity }, { header: t("csv.system"), value: (r) => r.system }, { header: t("csv.codeType"), value: (r) => r.type },
    { header: t("csv.ourCode"), value: (r) => r.code }, { header: t("csv.ourName"), value: (r) => r.name }, { header: t("csv.theirCodes"), value: (r) => r.theirs },
    { header: t("csv.direction"), value: (r) => r.dir }, { header: t("csv.rule"), value: (r) => r.rule }, { header: t("csv.version"), value: (r) => r.v, type: "text" },
  ];
  const logStep = () => (
    <>
      <StepHeading title={t("s4Title")} lead={t("s4Lead")} />
      <p className="small">{t("versionOf", { name: ename(ent), v: versionOf(book, ent) })}</p>
      <AuditLog rows={auditRows()} title={t("auditTitle")} lead={t("auditLead")} empty={t("auditEmpty")} />
      <StepActions extra={<CsvExportButton label={t("common:actions.export")} filename="code-mapping-2026-11-30.csv" columns={csvColumns} data={csvData} />} />
    </>
  );

  const labels = arr("steps");
  const steps = [matrix, imports, accounts, logStep].map((render, n) => ({ label: labels[n], render: render as (nav: StepNav) => ReactNode }));
  return <div className="cm"><ModulePage title={t("appName")} helpTo="/code-mapping/help/" steps={steps} /></div>;
}

export default function CodeMapping() {
  return moduleRoutes(NS, <ApiScreen load={api.codeMapping.get}>{(dto) => <Hub dto={dto} />}</ApiScreen>);
}
