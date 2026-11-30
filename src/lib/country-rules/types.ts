// The one shape every country pack has. A screen reads rates, rounding, interest, filing period and return labels from here,
// never from its own code. Packs hold demo figures: every reference rate is a fixed "demo rate, check current law", not tax advice.

/** ISO 3166-1 alpha-2 code of a country with a pack (RS, DE, FR, AT, ...). */
export type CountryCode = string;

/** VAT rate categories. `reduced` is the rate the screens use for "reduced-rate" lines; the others are listed in the rules panel. */
export type VatCategory = "standard" | "reduced" | "reduced2" | "superReduced" | "exempt";
export interface VatRate { category: VatCategory; /** Percent, e.g. 20 or 5.5. */ pct: number }

/** Per invoice: VAT is worked out on the invoice total and rounded once. Per line: each line is rounded, then added up. */
export type RoundingMode = "invoice" | "line";
export interface Rounding { mode: RoundingMode; /** Decimal places of the currency (2 = cents / para). */ decimals: number }

export type FilingPeriod = "monthly" | "quarterly";
/** When the return is due: `dueDay` of the month that is `monthsAfter` months after the period ends. */
export interface Filing { period: FilingPeriod; dueDay: number; monthsAfter: number }

/** Statutory late-payment interest between businesses: reference rate + margin, simple interest per day. */
export interface LateInterest {
  /** Name of the reference rate in the country's language, shown as-is (e.g. "Basiszinssatz"). */
  refName: string;
  /** Demo value of the reference rate in percent: fixed, labelled "demo rate, check current law". */
  refPct: number;
  /** Percentage points on top of the reference rate. */
  marginPp: number;
  /** Fixed recovery fee per overdue invoice, in EUR (0 = none). */
  flatFeeEur: number;
  /** Legal basis, shown as-is (e.g. "§ 288 BGB"). */
  basis: string;
  /** Days in the interest year. */
  dayCount: 360 | 365;
}

/** The lines of a draft VAT return the screens fill. Every pack names its own box for each. */
export type BoxSlot = "salesStd" | "salesRed" | "rcOut" | "outTotal" | "purStd" | "purRed" | "rcIn" | "inTotal";
export const BOX_SLOTS: BoxSlot[] = ["salesStd", "salesRed", "outTotal", "rcOut", "purStd", "purRed", "rcIn", "inTotal"];
/** A box of the return: its code and its official label in the country's language. Labels only, no full forms. */
export interface BoxLabel { code: string; label: string }

export interface CountryRules {
  code: CountryCode;
  currency: "RSD" | "EUR";
  vat: { rates: VatRate[] };
  rounding: Rounding;
  interest: LateInterest;
  filing: Filing;
  /** The VAT return: its name, the name of its detail part and the box per slot. */
  vatReturn: { name: string; detail: string; boxes: Record<BoxSlot, BoxLabel> };
}

/**
 * What one client may change in its country's pack (e.g. a special rate agreement). Every field is optional;
 * a later client setup (#84) stores these per client and passes them to `rulesFor(country, override)`.
 */
export interface RulesOverride {
  rates?: Partial<Record<VatCategory, number>>;
  rounding?: Partial<Rounding>;
  interest?: Partial<Pick<LateInterest, "refPct" | "marginPp" | "flatFeeEur">>;
}

/** A pack with a client's override applied; `overridden` names what the override changed (for the rules panel). */
export interface AppliedRules extends CountryRules { base: CountryRules; overridden: ("rates" | "rounding" | "interest")[] }
