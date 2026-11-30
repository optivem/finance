// Client setup: the rules, kept pure. Also read by VAT readiness (the client overrides) and the client onboarding (#86).
import { CLIENT_IDS, clientName, type AnyClientId, type ClientId } from "@/lib/clients";
import { countryRules, ratePct, type CountryCode, type RulesOverride } from "@/lib/country-rules";
import type { DecisionsState } from "@/module-template/useDecisions";
import type { SetupData, SetupDto } from "@/lib/contracts";
import { CONFIRM_BELOW, type Family, type MapRow, type Setup, type StdId, type StepKey, type SystemKind, type TestResult } from "./data";

/** The screen's reference data, bound before rendering. */
export let D: SetupData;
export const bindData = (d: SetupData) => { D = d; };

// ---- Saved state: one setup per client (decision key = client id) plus the decision log ----
/** One change in a saved step: field, before and after as raw values (the screen words them). */
export interface Change { f: string; from: string; to: string }
export type LogAction = "saved" | "tested";
export interface LogRow { at: Date; id: AnyClientId; action: LogAction; step?: StepKey; changes?: Change[]; sys?: string; result?: TestResult }
export type Extra = object;
export type SetupState = DecisionsState<Setup, LogRow, Extra>;

/** Defaults of a client without a prepared setup: its country's pack, nothing connected yet. */
export function defaultSetup(id: AnyClientId, data: SetupData = D): Setup {
  const pack = countryRules("RS");
  return {
    company: { name: clientName(id), country: "RS", vatNo: data.VAT_NOS[id], period: pack.filing.period, currency: pack.currency },
    systems: {}, mapping: {}, overrides: {}, saved: [], tests: {},
  };
}

/** The setup in force: the saved one, else the prepared one, else the defaults. */
export const setupOf = (id: AnyClientId, decisions: Record<string, Setup> | undefined, data: SetupData = D): Setup =>
  decisions?.[id] ?? data.SETUPS[id] ?? defaultSetup(id, data);

export const systemDef = (id: string) => D.SYSTEMS.find((s) => s.id === id)!;
/** Selected systems in the order of the list. */
export const chosen = (s: Setup) => D.SYSTEMS.filter((x) => s.systems[x.id]);
export const hasKind = (s: Setup, k: SystemKind) => chosen(s).some((x) => x.kind === k);

/** The mapping template follows the first ERP the client has (a spreadsheet when it has none). */
export const familyOf = (s: Setup): Family => chosen(s).find((x) => x.kind === "erp")?.family ?? "generic";
export const mapRows = (s: Setup): MapRow[] => D.MAPPING[familyOf(s)];
/** A suggestion below the threshold waits for a person. */
export const needsConfirm = (r: MapRow) => r.conf < CONFIRM_BELOW;
/** The code a row maps to now: the person's choice, else the suggestion. */
export const mappedTo = (s: Setup, r: MapRow): StdId => s.mapping[r.id] ?? r.std;
export const openRows = (s: Setup) => mapRows(s).filter((r) => needsConfirm(r) && !s.mapping[r.id]);

/** Result of the next test of a system: the client's script, attempt by attempt (the last result repeats); anything else passes. */
export function nextTest(id: AnyClientId, sys: string, attempts: number): TestResult {
  const script = D.TEST_SCRIPT[id]?.[sys];
  if (!script?.length) return "ok";
  return script[Math.min(attempts, script.length - 1)];
}
export const testsPassed = (s: Setup) => chosen(s).filter((x) => s.tests[x.id]?.result === "ok").length;
export const testsFailed = (s: Setup) => chosen(s).filter((x) => s.tests[x.id] && s.tests[x.id].result !== "ok").length;

// ---- Tax rules: the client's overrides on top of its country pack ----
export type OverrideField = "standard" | "reduced" | "rounding";
export const OVERRIDE_FIELDS: OverrideField[] = ["standard", "reduced", "rounding"];
/** Default of a field in a country pack, as a raw value ("20", "invoice"). */
export function defaultOf(country: CountryCode, f: OverrideField): string {
  const p = countryRules(country);
  return f === "rounding" ? p.rounding.mode : String(ratePct(p, f));
}
/** The override of a field, as a raw value; "" = the default applies. */
export function overrideOf(o: RulesOverride, f: OverrideField): string {
  if (f === "rounding") return o.rounding?.mode ?? "";
  const v = o.rates?.[f];
  return v === undefined ? "" : String(v);
}
/** Sets (or, with "", removes) the override of one field. Empty parts are dropped, so "no override" is `{}`. */
export function withOverride(o: RulesOverride, f: OverrideField, v: string): RulesOverride {
  const next: RulesOverride = { ...o, rates: { ...o.rates }, rounding: { ...o.rounding } };
  if (f === "rounding") { if (v) next.rounding = { mode: v as "invoice" | "line" }; else delete next.rounding; }
  else if (v === "") delete next.rates![f];
  else next.rates![f] = +v;
  if (next.rates && !Object.keys(next.rates).length) delete next.rates;
  if (next.rounding && !Object.keys(next.rounding).length) delete next.rounding;
  return next;
}
export const overrideCount = (o: RulesOverride) => OVERRIDE_FIELDS.filter((f) => overrideOf(o, f) !== "").length;

/** Every client override as `rulesFor` takes it, for the screens that calculate with the client's rules (VAT readiness). */
export function overridesOf(dto: SetupDto): Partial<Record<ClientId, RulesOverride>> {
  const decisions = (dto.state?.decisions ?? {}) as unknown as Record<string, Setup>;
  const out: Partial<Record<ClientId, RulesOverride>> = {};
  for (const id of CLIENT_IDS) {
    const o = setupOf(id, decisions, dto.data).overrides;
    if (overrideCount(o)) out[id] = o;
  }
  return out;
}

// ---- What changed in a step, for the decision log ----
export function changesOf(step: StepKey, before: Setup, after: Setup): Change[] {
  const out: Change[] = [];
  if (step === "company") {
    for (const k of ["name", "country", "vatNo", "period", "currency"] as const) if (before.company[k] !== after.company[k]) out.push({ f: `company.${k}`, from: before.company[k], to: after.company[k] });
  } else if (step === "connections") {
    for (const s of D.SYSTEMS) {
      const a = before.systems[s.id], b = after.systems[s.id];
      const fa = a ? `${a.method}|${a.freq}` : "", fb = b ? `${b.method}|${b.freq}` : "";
      if (fa !== fb) out.push({ f: `sys.${s.id}`, from: fa, to: fb });
    }
  } else if (step === "mapping") {
    for (const r of mapRows(after)) if (mappedTo(before, r) !== mappedTo(after, r) || (!before.mapping[r.id] && after.mapping[r.id])) out.push({ f: `map.${r.id}`, from: before.mapping[r.id] ? mappedTo(before, r) : "", to: mappedTo(after, r) });
  } else {
    for (const f of OVERRIDE_FIELDS) {
      const a = overrideOf(before.overrides, f), b = overrideOf(after.overrides, f);
      if (a !== b) out.push({ f: `ovr.${f}`, from: a, to: b });
    }
  }
  return out;
}

export const sectionOf = (step: StepKey): keyof Setup => (step === "company" ? "company" : step === "connections" ? "systems" : step === "mapping" ? "mapping" : "overrides");
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
