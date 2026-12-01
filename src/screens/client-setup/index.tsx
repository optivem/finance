import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, NEW_CLIENTS, clientName, isAnyClient, isNewClient, type AnyClientId } from "@/lib/clients";
import { COUNTRIES, countryRules, type CountryCode } from "@/lib/country-rules";
import { api } from "@/lib/api";
import type { AdminDto, SetupDto } from "@/lib/contracts";
import { connViews, schemaOf } from "@/lib/connectors";
import { StatusChip } from "@/screens/connectors/StatusChip";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { ConfidenceChip } from "@/module-template/confidence";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ModulePage, StepActions, StepHeading } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { useDecisionStore } from "@/module-template/useDecisions";
import { ModuleLink } from "@/shell/ModuleLink";
import { FREQS, RATE_CHOICES, STANDARD, STEP_KEYS, USER, type Company, type Connector, type Freq, type Setup, type StdId, type StepKey } from "./data";
import {
  bindData, changesOf, chosen, D, defaultOf, familyOf, hasKind, mapRows, mappedTo, needsConfirm, nextTest, openRows, OVERRIDE_FIELDS, overrideCount,
  overrideOf, same, sectionOf, setupOf, systemDef, testsFailed, testsPassed, withOverride, type Change, type Extra, type LogRow, type OverrideField,
} from "./logic";
import "./style.css";
import { offersSystem } from "@/lib/packages";
import { useAdminDecisions } from "@/lib/permissions";

const STD_CODE = Object.fromEntries(STANDARD.map((s) => [s.id, s.code])) as Record<StdId, string>;
/** The connector configuration schema (src/screens/connectors/systems/) of each system in this wizard (#93, #116). */
const SCHEMA_OF_SETUP: Record<string, string> = { s4hana: "sap-s4", sapb1: "sap-b1", bc: "dynamics", odoo: "odoo", pantheon: "pantheon", excel: "excel", bank: "bank", sef: "sef" };

function Wizard({ dto, adm }: { dto: SetupDto; adm: AdminDto }) {
  bindData(dto.data);
  const { t } = useTranslation("client-setup");
  const { tx, locale } = useTx();
  const [params] = useSearchParams();
  const fromUrl = params.get("client");
  const [cur, setCur] = useState<AnyClientId>(isAnyClient(fromUrl) ? fromUrl : "c1");
  const { decisions, log, update } = useDecisionStore<Setup, LogRow, Extra>({ saved: dto.state, save: api.clientSetup.save });
  const saved = setupOf(cur, decisions);
  const [draft, setDraft] = useState<Setup>(() => setupOf(cur, dto.state?.decisions as Record<string, Setup> | undefined));
  const [flash, setFlash] = useState("");
  const [testing, setTesting] = useState<string | null>(null);
  const pickId = useId();
  const pkgDecs = useAdminDecisions(); // #112: the package decides which connectors are offered
  // Live connector status from the shared store (#89), read-only (#116).
  const live = connViews((adm.state?.decisions ?? {}) as Record<string, unknown>, adm.data.connections);
  const liveOf = (sys: string) => live.find((v) => v.client === cur && schemaOf(v.system) === SCHEMA_OF_SETUP[sys]);

  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* old browser: codes */ }
  const countryName = (c: CountryCode) => names?.of(c) ?? c;
  const pct = (v: string | number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(+v)}%`;
  const sysName = (id: string) => systemDef(id).name ?? t(`sys.${id}`);
  const cname = (id: AnyClientId) => tx(clientName(id));
  const stamp = (d: Date) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));

  const pick = (id: AnyClientId) => { setCur(id); setDraft(setupOf(id, decisions)); setFlash(""); };
  const dirty = (step: StepKey) => { const k = sectionOf(step); return !same(draft[k], saved[k]); };
  const edit = <K extends keyof Setup>(k: K, v: Setup[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // ---- Saving: one step at a time, each save is one line in the decision log ----
  const save = (step: StepKey) => {
    const k = sectionOf(step);
    update((s) => {
      const before = setupOf(cur, s.decisions);
      const after: Setup = { ...before, [k]: draft[k], saved: before.saved.includes(step) ? before.saved : [...before.saved, step] };
      const entry: LogRow = { at: new Date(), id: cur, action: "saved", step, changes: changesOf(step, before, after) };
      return { ...s, decisions: { ...s.decisions, [cur]: after }, log: [entry, ...s.log] };
    });
    setFlash(t("savedFlash", { step: t(`stepName.${step}`) }));
  };
  // Simulated connection test: the client's script decides the result; it is logged like a decision.
  const runTest = (sys: string) => {
    setTesting(sys);
    setFlash("");
    window.setTimeout(() => {
      update((s) => {
        const before = setupOf(cur, s.decisions);
        const n = before.tests[sys]?.n ?? 0;
        const result = nextTest(cur, sys, n);
        const after: Setup = { ...before, tests: { ...before.tests, [sys]: { n: n + 1, result } } };
        return { ...s, decisions: { ...s.decisions, [cur]: after }, log: [{ at: new Date(), id: cur, action: "tested", sys, result }, ...s.log] };
      });
      setTesting(null);
    }, 450);
  };

  // ---- Shared pieces ----
  const picker = (
    <div className="picker">
      <label htmlFor={pickId}>{t("common:template.clientLabel")}</label>
      <select id={pickId} value={cur} data-client-pick onChange={(e) => pick(e.target.value as AnyClientId)}>
        <optgroup label={t("pickExisting")}>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}</optgroup>
        <optgroup label={t("pickNew")}>{NEW_CLIENTS.map((c) => <option key={c.id} value={c.id}>{tx(c.name)}</option>)}</optgroup>
      </select>
      {D.SETUPS[cur] && <span className="tag prog">{t("prepared")}</span>}
      {isNewClient(cur) && <span className="tag warn">{t("newClient")}</span>}
    </div>
  );
  const saveBar = (step: StepKey, ok = true) => {
    const d = dirty(step);
    return (
      <div className="cs-save" data-save={step}>
        <span className={`tag ${d ? "warn" : saved.saved.includes(step) ? "approved" : ""}`} data-state={d ? "dirty" : "clean"}>
          {d ? t("unsaved") : saved.saved.includes(step) ? t("savedTag") : t("notSaved")}
        </span>
        <Button variant="primary" className="cs-btn cs-main" disabled={!ok} onClick={() => save(step)}>{t("saveStep")}</Button>
      </div>
    );
  };
  const flashLine = <p className="cs-flash" role="status" aria-live="polite">{flash}</p>;
  const field = (id: string, label: string, control: ReactNode, hint?: string) => (
    <div className="cs-field"><label htmlFor={id}>{label}</label>{control}{hint && <small className="muted">{hint}</small>}</div>
  );

  // ---- Step 1: company ----
  const company = () => {
    const c = draft.company;
    const set = (patch: Partial<Company>) => edit("company", { ...c, ...patch });
    const setCountry = (code: CountryCode) => { const p = countryRules(code); set({ country: code, currency: p.currency, period: p.filing.period }); };
    const valid = c.name.trim() !== "" && c.vatNo.trim() !== "";
    return (
      <>
        <StepHeading title={t("s0Title")} lead={t("s0Lead")} />
        {picker}
        <div className="card cs-form">
          {field("cs-name", t("f.name"), <input id="cs-name" type="text" autoComplete="off" value={c.name} aria-invalid={!c.name.trim()} onChange={(e) => set({ name: e.target.value })} />)}
          {field("cs-country", t("f.country"), (
            <select id="cs-country" value={c.country} onChange={(e) => setCountry(e.target.value)}>
              {COUNTRIES.map((p) => <option key={p.code} value={p.code}>{p.code} · {countryName(p.code)}</option>)}
            </select>
          ), t("countryHint"))}
          {field("cs-vat", t("f.vatNo"), <input id="cs-vat" type="text" inputMode="text" autoComplete="off" spellCheck={false} value={c.vatNo} aria-invalid={!c.vatNo.trim()} onChange={(e) => set({ vatNo: e.target.value })} />, t("vatHint"))}
          {field("cs-period", t("f.period"), (
            <select id="cs-period" value={c.period} onChange={(e) => set({ period: e.target.value as Company["period"] })}>
              {(["monthly", "quarterly"] as const).map((p) => <option key={p} value={p}>{t(`period.${p}`)}</option>)}
            </select>
          ))}
          {field("cs-cur", t("f.currency"), (
            <select id="cs-cur" value={c.currency} onChange={(e) => set({ currency: e.target.value as Company["currency"] })}>
              {[...new Set(["RSD", "EUR", ...COUNTRIES.map((x) => x.currency)])].map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          ))}
          {!valid && <p className="cs-err" role="alert">{t("required")}</p>}
        </div>
        {saveBar("company", valid)}
        {flashLine}
        <StepActions />
      </>
    );
  };

  // ---- Step 2: connections ----
  const testLine = (sys: string) => {
    const r = saved.tests[sys];
    if (testing === sys) return <p className="cs-test" data-test={sys} data-result="running"><span className="tag">{t("testing")}</span></p>;
    if (!r) return <p className="cs-test muted small" data-test={sys} data-result="none">{t("notTested")}</p>;
    const ok = r.result === "ok";
    return (
      <div className="cs-test" data-test={sys} data-result={r.result} role="status">
        <span className={`tag ${ok ? "approved" : "rejected"}`}>{ok ? t("test.okTag") : t("test.errTag")}</span>{" "}
        <span>{ok ? t(`test.ok.${systemDef(sys).kind}`) : t(`test.${r.result}`, { system: sysName(sys) })}</span>
        {!ok && <p className="small muted">{t(`test.${r.result}Fix`)}</p>}
      </div>
    );
  };
  const connections = () => (
    <>
      <StepHeading title={t("s1Title")} lead={t("s1Lead")} />
      {picker}
      <p className="guard">{t("simNote")}</p>
      <ul className="cs-systems">
        {D.SYSTEMS.filter((s) => offersSystem(cur, s.kind, pkgDecs, !!draft.systems[s.id])).map((s) => {
          const c = draft.systems[s.id];
          const toggle = (on: boolean) => {
            const next = { ...draft.systems };
            if (on) next[s.id] = saved.systems[s.id] ?? { method: s.methods[0], freq: s.kind === "erp" && s.id !== "excel" ? "daily" : s.kind === "sef" ? "hourly" : "daily" };
            else delete next[s.id];
            edit("systems", next);
          };
          const set = (patch: Partial<{ method: Connector; freq: Freq }>) => edit("systems", { ...draft.systems, [s.id]: { ...c!, ...patch } });
          return (
            <li key={s.id} className={`card cs-sys ${c ? "on" : ""}`} data-sys={s.id}>
              <div className="cs-check">
                <input type="checkbox" id={`cs-on-${s.id}`} checked={!!c} onChange={(e) => toggle(e.target.checked)} />
                <label htmlFor={`cs-on-${s.id}`}><strong>{sysName(s.id)}</strong><small className="muted">{t(`kind.${s.kind}`)}</small></label>
              </div>
              {(() => {
                const v = liveOf(s.id);
                if (!v && !c) return null;
                return (
                  <div className="cs-live" data-live={s.id}>
                    <small className="muted">{t("liveStatus")}:</small>
                    {v ? <StatusChip state={v.state} /> : <span className="tag" data-status="none">{t("liveNone")}</span>}
                    {SCHEMA_OF_SETUP[s.id] && <Link to={`/connectors/${cur}/${SCHEMA_OF_SETUP[s.id]}/`} data-configure={s.id}>{t("configure")}</Link>}
                  </div>
                );
              })()}
              {c && (
                <div className="cs-conn">
                  {field(`cs-m-${s.id}`, t("f.method"), (
                    <select id={`cs-m-${s.id}`} value={c.method} onChange={(e) => set({ method: e.target.value as Connector })}>
                      {s.methods.map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}
                    </select>
                  ))}
                  {field(`cs-f-${s.id}`, t("f.freq"), (
                    <select id={`cs-f-${s.id}`} value={c.freq} onChange={(e) => set({ freq: e.target.value as Freq })}>
                      {FREQS.map((f) => <option key={f} value={f}>{t(`freq.${f}`)}</option>)}
                    </select>
                  ))}
                  <div className="cs-testbox">
                    <Button className="cs-btn" data-test-btn={s.id} disabled={testing !== null} onClick={() => runTest(s.id)}>{t("testBtn")}</Button>
                    {testLine(s.id)}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="muted small">{t("noPasswords")}</p>
      {saveBar("connections")}
      {flashLine}
      <StepActions />
    </>
  );

  // ---- Step 3: mapping ----
  const mapping = () => {
    const rows = mapRows(draft);
    const open = openRows(draft).length;
    const setRow = (id: string, v: StdId) => edit("mapping", { ...draft.mapping, [id]: v });
    return (
      <>
        <StepHeading title={t("s2Title")} lead={t("s2Lead")} />
        {picker}
        <ResponsibleAiNote>{t("mapGuard")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("kAuto"), value: rows.filter((r) => !needsConfirm(r)).length, tone: "good" },
          { label: t("kToConfirm"), value: <span data-kpi="open">{open}</span>, tone: open ? "warn" : "good" },
        ]} />
        <p className="muted small" data-template>{t("kTemplate")}: <b>{t(`family.${familyOf(draft)}`)}</b></p>
        <div className="card">
          <StackTable
            className="cs-map"
            columns={[
              { label: t("mc.theirs"), role: "party" }, { label: t("mc.status"), role: "status" }, { label: t("mc.reason") },
              { label: t("mc.ours"), role: "act" },
            ]}
            rows={rows.map((r) => {
              const chosenStd = mappedTo(draft, r), person = draft.mapping[r.id];
              const st = person ? (person === r.std ? "confirmed" : "changed") : needsConfirm(r) ? "open" : "auto";
              return {
                key: r.id,
                cells: [
                  <><span className="mono">{tx(r.theirs)}</span> <small className="muted">{tx(r.desc)}</small></>,
                  <span className="cs-st" data-row={r.id} data-st={st}><span className={`tag ${st === "open" ? "warn" : st === "auto" ? "prog" : "approved"}`}>{t(`mst.${st}`)}</span> <ConfidenceChip value={r.conf} /></span>,
                  <>{t(`reason.${r.why}`)} <small className="muted">({r.conf}%)</small></>,
                  <div className="cs-mapact">
                    <label className="sr-only" htmlFor={`cs-map-${r.id}`}>{t("mc.ours")}: {tx(r.theirs)}</label>
                    <select id={`cs-map-${r.id}`} value={chosenStd} onChange={(e) => setRow(r.id, e.target.value as StdId)}>
                      {STANDARD.map((s) => <option key={s.id} value={s.id}>{s.code} · {t(`std.${s.id}`)}</option>)}
                    </select>
                    {st === "open" && <Button className="cs-btn" data-confirm={r.id} onClick={() => setRow(r.id, chosenStd)}>{t("confirm")}</Button>}
                  </div>,
                ],
              };
            })}
          />
        </div>
        {saveBar("mapping")}
        {flashLine}
        <StepActions />
      </>
    );
  };

  // ---- Step 4: tax rules ----
  const valueText = (f: OverrideField, v: string) => (f === "rounding" ? t(`round.${v}`) : pct(v));
  const taxRules = () => {
    const country = draft.company.country, pack = countryRules(country);
    const o = draft.overrides;
    const choices = (f: OverrideField) => (f === "rounding" ? ["invoice", "line"] : RATE_CHOICES.map(String)).filter((v) => v !== defaultOf(country, f));
    return (
      <>
        <StepHeading title={t("s3Title")} lead={t("s3Lead")} />
        {picker}
        <div className="card">
          <h3>{t("packTitle", { country: countryName(country) })}</h3>
          <p className="muted small">{t("packLead")}</p>
          <ul className="cs-rules">
            {OVERRIDE_FIELDS.map((f) => {
              const def = defaultOf(country, f), ov = overrideOf(o, f);
              return (
                <li key={f} className={`cs-rule ${ov ? "ovr" : ""}`} data-ovr={f}>
                  <div className="cs-rule-h"><strong>{t(`ovr.${f}`)}</strong> <span className="muted small">{t("defaultIs", { v: valueText(f, def) })}</span></div>
                  <div className="cs-field">
                    <label htmlFor={`cs-o-${f}`}>{t("clientValue")}</label>
                    <select id={`cs-o-${f}`} value={ov} onChange={(e) => edit("overrides", withOverride(o, f, e.target.value))}>
                      <option value="">{t("useDefault", { v: valueText(f, def) })}</option>
                      {choices(f).map((v) => <option key={v} value={v}>{valueText(f, v)}</option>)}
                    </select>
                  </div>
                  {ov && <p className="cs-replaces"><span className="tag prog">{t("overrideTag")}</span> {t("replaces", { v: valueText(f, ov), d: valueText(f, def) })}</p>}
                </li>
              );
            })}
          </ul>
          <dl className="cs-dl">
            <div><dt>{t("filing")}</dt><dd>{t(`period.${draft.company.period}`)}{draft.company.period !== pack.filing.period && <> <small className="muted">({t("packSays", { v: t(`period.${pack.filing.period}`) })})</small></>}</dd></div>
            <div><dt>{t("vatReturn")}</dt><dd>{pack.vatReturn.name} · {pack.vatReturn.detail}</dd></div>
            <div><dt>{t("f.currency")}</dt><dd className="mono">{draft.company.currency}</dd></div>
          </dl>
          <p className="muted small">{isNewClient(cur) ? t("vatLaterNew") : <>{t("vatReads")} <ModuleLink slug="vat-readiness">{t("common:modules.vat-readiness")}</ModuleLink></>}</p>
          <p className="muted small">{t("demoRates")}</p>
        </div>
        {saveBar("tax")}
        {flashLine}
        <StepActions />
      </>
    );
  };

  // ---- Step 5: summary ----
  const summary = () => {
    const s = saved;
    const sys = chosen(s);
    const open = openRows(s);
    const failed = testsFailed(s), passed = testsPassed(s);
    const notSaved = STEP_KEYS.filter((k) => !s.saved.includes(k));
    const untested = sys.filter((x) => !s.tests[x.id]).length;
    const ready = !notSaved.length && !open.length && !failed && !untested && sys.length > 0;
    const sourceOf = (kinds: readonly string[]) => kinds.map((k) => {
      const have = sys.filter((x) => x.kind === k);
      return have.length ? have.map((x) => sysName(x.id)).join(", ") : t("byHand", { what: t(`kind.${k}`) });
    }).join(" + ");
    return (
      <>
        <StepHeading title={t("s4Title")} lead={t("s4Lead")} />
        {picker}
        <KpiTiles items={[
          { label: t("kSteps"), value: <span data-kpi="steps">{STEP_KEYS.length - notSaved.length} / {STEP_KEYS.length}</span>, tone: notSaved.length ? "warn" : "good" },
          { label: t("kTests"), value: <span data-kpi="tests">{passed} / {sys.length}</span>, tone: failed || untested ? "warn" : "good" },
          { label: t("kToConfirm"), value: <span data-kpi="open">{open.length}</span>, tone: open.length ? "warn" : "good" },
          { label: t("kOverrides"), value: <span data-kpi="overrides">{overrideCount(s.overrides)}</span>, tone: "ai" },
        ]} />
        <div className={`card cs-ready ${ready ? "ok" : ""}`} data-ready={ready}>
          <h3>{ready ? t("readyYes") : t("readyNo")}</h3>
          {!ready && (
            <ul className="cs-plain">
              {notSaved.map((k) => <li key={k}>{t("openStep", { step: t(`stepName.${k}`) })}</li>)}
              {!sys.length && <li>{t("openNoSystems")}</li>}
              {untested > 0 && <li>{t("openUntested", { count: untested })}</li>}
              {failed > 0 && <li>{t("openFailed", { count: failed })}</li>}
              {open.length > 0 && <li>{t("openRows", { count: open.length })}</li>}
            </ul>
          )}
        </div>
        <div className="cs-sum">
          <div className="card" data-sum="company">
            <h3>{t("stepName.company")}</h3>
            <dl className="cs-dl">
              <div><dt>{t("f.name")}</dt><dd>{tx(s.company.name)}</dd></div>
              <div><dt>{t("f.country")}</dt><dd>{countryName(s.company.country)}</dd></div>
              <div><dt>{t("f.vatNo")}</dt><dd className="mono">{s.company.vatNo}</dd></div>
              <div><dt>{t("f.period")}</dt><dd data-sum-period>{t(`period.${s.company.period}`)}</dd></div>
              <div><dt>{t("f.currency")}</dt><dd className="mono">{s.company.currency}</dd></div>
            </dl>
          </div>
          <div className="card" data-sum="connections">
            <h3>{t("stepName.connections")}</h3>
            {!sys.length ? <p className="muted">{t("noSystems")}</p> : (
              <ul className="cs-plain">
                {sys.map((x) => {
                  const r = s.tests[x.id];
                  return (
                    <li key={x.id} data-sum-sys={x.id}>
                      <strong>{sysName(x.id)}</strong>: {t(`method.${s.systems[x.id].method}`)}, {t(`freq.${s.systems[x.id].freq}`)}{" "}
                      <span className={`tag ${!r ? "" : r.result === "ok" ? "approved" : "rejected"}`}>{!r ? t("notTestedTag") : r.result === "ok" ? t("test.okTag") : t("test.errTag")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="card" data-sum="mapping">
            <h3>{t("stepName.mapping")}</h3>
            <p>{t("mapSum", { n: mapRows(s).length, family: t(`family.${familyOf(s)}`), open: open.length })}</p>
            {open.length > 0 && <ul className="cs-plain">{open.map((r) => <li key={r.id}><span className="mono">{tx(r.theirs)}</span> → {STD_CODE[mappedTo(s, r)]}</li>)}</ul>}
          </div>
          <div className="card" data-sum="tax">
            <h3>{t("stepName.tax")}</h3>
            <p>{t("taxSum", { country: countryName(s.company.country) })}</p>
            {overrideCount(s.overrides) === 0 ? <p className="muted" data-sum-ovr="none">{t("noOverrides")}</p> : (
              <ul className="cs-plain">
                {OVERRIDE_FIELDS.filter((f) => overrideOf(s.overrides, f)).map((f) => (
                  <li key={f} data-sum-ovr={f}>{t(`ovr.${f}`)}: {t("replaces", { v: valueText(f, overrideOf(s.overrides, f)), d: valueText(f, defaultOf(s.company.country, f)) })}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="card">
          <h3>{t("readsTitle")}</h3>
          <p className="muted small">{t("readsLead")}</p>
          <StackTable
            columns={[{ label: t("rc.screen"), role: "party" }, { label: t("rc.from"), role: "status" }, { label: t("rc.rules") }]}
            rows={D.SCREEN_SOURCES.map((x) => {
              const missing = x.needs.some((k) => !hasKind(s, k));
              return {
                key: x.slug,
                cells: [
                  <ModuleLink slug={x.slug}>{t(`common:modules.${x.slug}`)}</ModuleLink>,
                  <span className={missing ? "cs-missing" : ""} data-reads={x.slug}>{sourceOf(x.needs)}</span>,
                  x.rules ? t("rulesYes", { country: s.company.country, count: overrideCount(s.overrides) }) : t("rulesNo"),
                ],
              };
            })}
          />
        </div>
        <AuditLog rows={auditRows()} title={t("audit.title")} lead={t("audit.lead")} empty={t("audit.empty")} />
        <StepActions />
      </>
    );
  };

  // ---- Decision log ----
  const raw = (f: string, v: string): string => {
    if (v === "") return f.startsWith("ovr.") ? t("default") : f.startsWith("sys.") ? t("off") : "–";
    if (f === "company.period") return t(`period.${v}`);
    if (f.startsWith("sys.")) { const [m, q] = v.split("|"); return `${t(`method.${m}`)}, ${t(`freq.${q}`)}`; }
    if (f.startsWith("map.")) return STD_CODE[v as StdId] ?? v;
    if (f === "ovr.rounding") return t(`round.${v}`);
    if (f.startsWith("ovr.")) return pct(v);
    return f === "company.name" ? tx(v) : v;
  };
  const changeText = (c: Change) => {
    const [g, k] = c.f.split(".");
    const label = g === "company" ? t(`f.${k}`) : g === "sys" ? sysName(k) : g === "map" ? tx(D.MAPPING.sap.concat(D.MAPPING.bc, D.MAPPING.generic).find((r) => r.id === k)?.theirs ?? k) : t(`ovr.${k}`);
    return `${label}: ${raw(c.f, c.from)} → ${raw(c.f, c.to)}`;
  };
  const auditRows = (): AuditRow[] => log.map((e, n) => e.action === "tested"
    ? { key: String(n), time: stamp(e.at), action: e.action, actionLabel: t("audit.tested"), tone: e.result === "ok" ? "approved" : "rejected",
        title: sysName(e.sys!), subject: cname(e.id), change: e.result === "ok" ? t("test.okTag") : t(`test.${e.result}`, { system: sysName(e.sys!) }), by: tx(USER) }
    : { key: String(n), time: stamp(e.at), action: e.action, actionLabel: t("audit.saved"), tone: "approved",
        title: t(`stepName.${e.step}`), subject: cname(e.id), change: e.changes?.length ? e.changes.map(changeText).join("; ") : t("audit.noChange"), by: tx(USER) });

  const labels = STEP_KEYS.map((k) => t(`stepName.${k}`)).concat(t("stepName.summary"));
  const steps = [company, connections, mapping, taxRules, summary].map((render, n) => ({ label: labels[n], render }));
  return <ModulePage title={t("appName")} steps={steps} />;
}

export default function ClientSetup() {
  const load = () => Promise.all([api.clientSetup.get(), api.admin.get()]);
  return moduleRoutes("client-setup", <ApiScreen load={load}>{([dto, adm]) => <Wizard dto={dto} adm={adm} />}</ApiScreen>);
}
