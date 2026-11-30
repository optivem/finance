// Country rules: one pack per country, found automatically. Adding a country = one new file next to this one (see docs/components.md).
// Screens call `rulesFor(country, override?)` and the helpers below; they never hard-code a rate, a rounding rule or an interest formula.
import type { AppliedRules, CountryCode, CountryRules, Rounding, RulesOverride, VatCategory } from "./types";

export * from "./types";

const files = import.meta.glob<{ default: CountryRules }>(["./*.ts", "!./index.ts", "!./types.ts"], { eager: true });
/** Every pack, the home country (Serbia) first, then by code. */
export const COUNTRIES: CountryRules[] = Object.values(files).map((m) => m.default)
  .sort((a, b) => (a.code === "RS" ? -1 : b.code === "RS" ? 1 : a.code.localeCompare(b.code)));
export const COUNTRY_CODES: CountryCode[] = COUNTRIES.map((c) => c.code);
export const HOME_COUNTRY: CountryCode = "RS";
export const isCountry = (code: unknown): code is CountryCode => typeof code === "string" && COUNTRY_CODES.includes(code);

/** The pack of a country as published (falls back to the home country for a code without a pack). */
export const countryRules = (code: CountryCode): CountryRules =>
  COUNTRIES.find((c) => c.code === code) ?? COUNTRIES.find((c) => c.code === HOME_COUNTRY)!;

/** The pack of a country with one client's override applied. The pack itself is never changed. */
export function rulesFor(code: CountryCode, override?: RulesOverride | null): AppliedRules {
  const base = countryRules(code);
  if (!override) return { ...base, base, overridden: [] };
  const overridden: AppliedRules["overridden"] = [];
  let rates = base.vat.rates;
  if (override.rates && Object.keys(override.rates).length) {
    overridden.push("rates");
    rates = rates.map((r) => (override.rates![r.category] !== undefined ? { ...r, pct: override.rates![r.category]! } : r));
  }
  if (override.rounding) overridden.push("rounding");
  if (override.interest) overridden.push("interest");
  return {
    ...base,
    vat: { rates },
    rounding: { ...base.rounding, ...override.rounding },
    interest: { ...base.interest, ...override.interest },
    base,
    overridden,
  };
}

/** Rate of a category in percent; a category the country does not have falls back to the standard rate. */
export const ratePct = (r: CountryRules, cat: VatCategory): number =>
  (r.vat.rates.find((x) => x.category === cat) ?? r.vat.rates.find((x) => x.category === "standard")!).pct;

const roundTo = (n: number, decimals: number) => { const f = 10 ** decimals; return Math.round(n * f) / f; };

/** VAT on the lines of one invoice at `pct`: rounded once on the total (per invoice) or per line, as the rules say. */
export function vatOn(lines: number[], pct: number, rounding: Rounding): number {
  const rate = pct / 100;
  if (rounding.mode === "line") return roundTo(lines.reduce((s, l) => s + roundTo(l * rate, rounding.decimals), 0), rounding.decimals);
  return roundTo(lines.reduce((s, l) => s + l, 0) * rate, rounding.decimals);
}

/** Yearly late-payment interest in percent: reference rate + margin. */
export const interestPct = (r: CountryRules) => roundTo(r.interest.refPct + r.interest.marginPp, 4);

/** Statutory late-payment interest on `amount` for `days` overdue: simple interest per day, rounded to the currency's decimals. */
export const lateInterest = (r: CountryRules, amount: number, days: number) =>
  days <= 0 ? 0 : roundTo(amount * (interestPct(r) / 100) * (days / r.interest.dayCount), r.rounding.decimals);

/** Due date (ISO day) of the return for the period that ends in `periodEnd` ("2026-11" = November 2026). */
export function filingDeadline(r: CountryRules, periodEnd: string): string {
  const y = +periodEnd.slice(0, 4), m = +periodEnd.slice(5, 7) - 1;
  return new Date(Date.UTC(y, m + r.filing.monthsAfter, r.filing.dueDay)).toISOString().slice(0, 10);
}
