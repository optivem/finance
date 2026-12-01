// The one shape every country pack has. A screen reads rates, rounding, interest, filing period and return labels from here,
// never from its own code. Packs hold demo figures: every reference rate is a fixed "demo rate, check current law", not tax advice.

/** ISO 3166-1 alpha-2 code of a country with a pack (RS, DE, ...). */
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

/** Currencies the packs use (ISO 4217); names and symbols come from `Intl.NumberFormat`. */
export type CurrencyCode = "RSD" | "EUR" | "HUF" | "RON" | "BAM" | "CZK" | "PLN" | "ALL";
/** Group of the country switch: Western Europe (default when missing) or Central & Eastern Europe. */
export type Region = "west" | "cee";

export interface CountryRules {
  code: CountryCode;
  region?: Region;
  currency: CurrencyCode;
  vat: { rates: VatRate[] };
  rounding: Rounding;
  interest: LateInterest;
  filing: Filing;
  /** The VAT return: its name, the name of its detail part and the box per slot. */
  vatReturn: { name: string; detail: string; boxes: Record<BoxSlot, BoxLabel> };
  /** Payroll tax and social contributions (#91). Optional: a pack without it shows "not in this demo" on the payroll screen. */
  payroll?: PayrollRules;
  /** E-invoicing (#103). Optional: a pack without it shows "no mandate in this demo" on the e-invoicing screen. */
  eInvoicing?: EInvoicingRules;
}

/** Social contributions on a salary, in percent of the contribution base. */
export type ContributionKind = "pension" | "health" | "unemployment";
export const CONTRIBUTIONS: ContributionKind[] = ["pension", "health", "unemployment"];
/** The lines of the payroll return summary the screen fills (labels only, no full form). */
export type PayrollSlot = "persons" | "gross" | "taxBase" | "tax" | "contribBase" | "pension" | "health" | "unemployment";
export const PAYROLL_SLOTS: PayrollSlot[] = ["persons", "gross", "taxBase", "tax", "contribBase", "pension", "health", "unemployment"];

/** Payroll rates of a country. Every amount is a demo value ("demo rate, check current law"), in the pack's currency. */
export interface PayrollRules {
  /** Name of the payroll tax return, shown as-is (e.g. "PPP-PD"). */
  returnName: string;
  /** Income-type code of a regular salary on the return, shown as-is. */
  incomeCode: string;
  /** Income tax on salary, percent of (gross - non-taxable amount). */
  taxPct: number;
  /** Monthly non-taxable amount taken off the gross before tax. */
  nonTaxable: number;
  /** Contributions withheld from the employee's gross, percent. */
  employee: Record<ContributionKind, number>;
  /** Contributions the employer pays on top of the gross, percent (0 = none). */
  employer: Record<ContributionKind, number>;
  /** Lowest and highest monthly contribution base. */
  minBase: number;
  maxBase: number;
  /** Minimum wage, net per hour. */
  minNetHourly: number;
  /** Sick leave paid by the employer, percent of the regular hourly rate. */
  sickPayPct: number;
  /** Premium on overtime hours, percent on top of the regular hourly rate. */
  overtimePct: number;
  /** Most overtime hours a month the screen accepts. */
  maxOvertime: number;
  /** Account the tax and contributions are paid to, shown as-is. */
  taxAccount: string;
  /** Label of each summary line of the return, in the country's language. */
  boxes: Record<PayrollSlot, string>;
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

// ---- E-invoicing (#103): the country's e-invoicing system, what is mandatory and its statuses mapped to standard ones ----

/** The country-neutral invoice statuses every screen works with (the e-invoicing screen's STD_STATUSES). */
export type EInvStd = "draft" | "sent" | "delivered" | "accepted" | "rejected" | "cancelled" | "reversed";
/** What is mandatory: e-invoices to public bodies (B2G), between businesses (B2B), or only reporting invoice data. */
export type EInvScope = "b2g" | "b2b" | "reporting";
export const EINV_SCOPES: EInvScope[] = ["b2g", "b2b", "reporting"];
export interface EInvMandate {
  scope: EInvScope;
  /** Month the obligation starts (ISO "2026-02"). Demo date: check current law. */
  from: string;
  /** "receive": businesses must be able to receive e-invoices, sending them comes later (`sendFrom`). */
  phase?: "receive";
  /** Month sending becomes mandatory for a "receive" phase. Demo date. */
  sendFrom?: string;
}
/** One status of the system: its code (as the system reports it), its name in the country's language and the standard status. */
export interface EInvStatus { code: string; native: string; std: EInvStd }
export interface EInvoicingRules {
  /** System id; also the connector schema id in src/screens/connectors/systems/<id>.ts. */
  id: string;
  /** Short name as shown, never translated. */
  name: string;
  /** Full name in the country's language, shown as-is. */
  native: string;
  /** What is mandatory and since when (scopes not listed are not mandatory). Demo dates: check current law. */
  mandates: EInvMandate[];
  /** Days the buyer has to accept or reject an incoming invoice; null = the system has no acceptance step. */
  deadlineDays: number | null;
  /** Invoice formats the system takes, shown as-is. */
  formats: string;
  /** Limits shown as text on the screen (texts under limits.<id> in the e-invoicing screen; these numbers go into them). */
  limits: { maxFileMb?: number; sendWithinDays?: number };
  statuses: EInvStatus[];
}
