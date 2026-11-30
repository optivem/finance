// Client setup (#84): typed data. All clients, numbers and results are invented; nothing connects to a real system.
// Text lives in i18n/{en,de,fr,sr}.json. Product names (SAP S/4HANA, Business Central, ...) are shown as-is, never translated.
// The systems are the ones of the integrations diagram (#81); the country packs are #82 (src/lib/country-rules/).
import type { AnyClientId } from "@/lib/clients";
import type { CountryCode, CurrencyCode, FilingPeriod, RulesOverride } from "@/lib/country-rules";
import { CONNECTORS, GROUPS } from "@/screens/integrations/data";

export const USER = "Ana Petrović"; // invented accountant who sets the clients up

/** The wizard's steps that save something (the fifth step is the summary). */
export const STEP_KEYS = ["company", "connections", "mapping", "tax"] as const;
export type StepKey = (typeof STEP_KEYS)[number];

// ---- Step 2: the systems a client can have ----
export type SystemKind = "erp" | "bank" | "sef";
/** Mapping template a system brings with it: SAP tax codes, Business Central posting groups, or a spreadsheet. */
export type Family = "sap" | "bc" | "generic";
export type Connector = (typeof CONNECTORS)[number];
export interface SystemDef {
  id: string;
  kind: SystemKind;
  /** Product name shown as-is; `null` = a translated label under sys.<id>. */
  name: string | null;
  family: Family;
  methods: Connector[];
}
const ERP_IDS: Record<string, [string, Family]> = {
  "SAP S/4HANA": ["s4hana", "sap"], "SAP Business One": ["sapb1", "sap"], "Microsoft Dynamics NAV / Business Central": ["bc", "bc"],
  Odoo: ["odoo", "generic"], Pantheon: ["pantheon", "generic"], "Excel / CSV": ["excel", "generic"],
};
/** The ERP list of the integrations diagram, plus the bank and SEF e-invoicing. */
export const SYSTEMS: SystemDef[] = [
  ...GROUPS.find((g) => g.id === "erp")!.items.map((i): SystemDef => {
    const [id, family] = ERP_IDS[i.names!];
    return { id, kind: "erp", name: i.names!, family, methods: id === "excel" ? ["file", "schedule"] : [...CONNECTORS] };
  }),
  { id: "bank", kind: "bank", name: null, family: "generic", methods: [...CONNECTORS] },
  { id: "sef", kind: "sef", name: null, family: "generic", methods: ["api"] },
];
export const FREQS = ["hourly", "daily", "weekly", "monthly"] as const;
export type Freq = (typeof FREQS)[number];

/** Result of a simulated connection test. `ok` or a clear, fixable error (text under test.<result>). */
export type TestResult = "ok" | "noRead" | "noFile";
/**
 * Scripted test results per client and system, one per attempt (the last one repeats). Anything not listed passes.
 * The Business Central client fails once: the technical user has no read rights for the invoices; the client fixes it, the retest passes.
 */
export const TEST_SCRIPT: Partial<Record<AnyClientId, Partial<Record<string, TestResult[]>>>> = {
  c3: { bc: ["noRead", "ok"], excel: ["noFile", "ok"] },
};

// ---- Step 3: mapping their codes to our standard ones ----
/** Our standard codes: VAT codes and accounts of the Serbian chart of accounts (kontni okvir). Labels under std.<id>. */
export const STANDARD = [
  { id: "pv20", code: "PV20" }, { id: "pv10", code: "PV10" }, { id: "ov20", code: "OV20" }, { id: "ov10", code: "OV10" },
  { id: "rc", code: "RC20" }, { id: "ex0", code: "EX0" },
  { id: "cust", code: "2040" }, { id: "supp", code: "4350" }, { id: "bank", code: "2410" }, { id: "rev", code: "6140" },
] as const;
export type StdId = (typeof STANDARD)[number]["id"];

/** One of the client's codes: their code and name as-is, our suggested code, the AI confidence and the reason (text under reason.<why>). */
export interface MapRow { id: string; kind: "tax" | "acct"; theirs: string; desc: string; std: StdId; conf: number; why: "same" | "rate" | "ambig" | "foreign" }
/** Below this confidence a suggestion is not applied by itself: a person confirms or picks another code. */
export const CONFIRM_BELOW = 80;
export const MAPPING: Record<Family, MapRow[]> = {
  sap: [
    { id: "m1", kind: "tax", theirs: "V1", desc: "Ulazni porez 20%", std: "pv20", conf: 98, why: "rate" },
    { id: "m2", kind: "tax", theirs: "V2", desc: "Ulazni porez 10%", std: "pv10", conf: 97, why: "rate" },
    { id: "m3", kind: "tax", theirs: "A1", desc: "Izlazni porez 20%", std: "ov20", conf: 98, why: "rate" },
    { id: "m4", kind: "tax", theirs: "A2", desc: "Izlazni porez 10%", std: "ov10", conf: 96, why: "rate" },
    { id: "m5", kind: "acct", theirs: "140000", desc: "Kupci u zemlji", std: "cust", conf: 94, why: "same" },
    { id: "m6", kind: "acct", theirs: "160000", desc: "Dobavljači u zemlji", std: "supp", conf: 93, why: "same" },
    { id: "m7", kind: "acct", theirs: "113100", desc: "Banka - tekući račun 2", std: "bank", conf: 74, why: "ambig" },
    { id: "m8", kind: "tax", theirs: "V9", desc: "Ulazni porez - inostranstvo", std: "rc", conf: 61, why: "foreign" },
  ],
  bc: [
    { id: "m1", kind: "tax", theirs: "PDV20-NAB", desc: "Nabavka 20%", std: "pv20", conf: 97, why: "rate" },
    { id: "m2", kind: "tax", theirs: "PDV10-NAB", desc: "Nabavka 10%", std: "pv10", conf: 96, why: "rate" },
    { id: "m3", kind: "tax", theirs: "PDV20-PROD", desc: "Prodaja 20%", std: "ov20", conf: 97, why: "rate" },
    { id: "m4", kind: "tax", theirs: "PDV10-PROD", desc: "Prodaja 10%", std: "ov10", conf: 95, why: "rate" },
    { id: "m5", kind: "acct", theirs: "KUPCI-DOM", desc: "Kupci domaći", std: "cust", conf: 92, why: "same" },
    { id: "m6", kind: "acct", theirs: "DOB-DOM", desc: "Dobavljači domaći", std: "supp", conf: 91, why: "same" },
    { id: "m7", kind: "acct", theirs: "BANKA-02", desc: "Banka 2", std: "bank", conf: 72, why: "ambig" },
    { id: "m8", kind: "tax", theirs: "IZVOZ-0", desc: "Izvoz bez PDV-a", std: "ex0", conf: 66, why: "foreign" },
  ],
  generic: [
    { id: "m1", kind: "tax", theirs: "Nabavke 20%", desc: "kolona Stopa", std: "pv20", conf: 95, why: "rate" },
    { id: "m2", kind: "tax", theirs: "Nabavke 10%", desc: "kolona Stopa", std: "pv10", conf: 94, why: "rate" },
    { id: "m3", kind: "tax", theirs: "Prodaja 20%", desc: "kolona Stopa", std: "ov20", conf: 95, why: "rate" },
    { id: "m4", kind: "tax", theirs: "Prodaja 10%", desc: "kolona Stopa", std: "ov10", conf: 93, why: "rate" },
    { id: "m5", kind: "acct", theirs: "Kupci", desc: "list Prodaja", std: "cust", conf: 90, why: "same" },
    { id: "m6", kind: "acct", theirs: "Dobavljači", desc: "list Nabavke", std: "supp", conf: 90, why: "same" },
    { id: "m7", kind: "acct", theirs: "Banka/blagajna", desc: "list Izvodi", std: "bank", conf: 69, why: "ambig" },
    { id: "m8", kind: "tax", theirs: "Bez PDV-a", desc: "kolona Stopa", std: "ex0", conf: 64, why: "foreign" },
  ],
};

// ---- Step 4: what a client may override in its country pack ----
/** Rates (percent) offered as a client override; the pack's own rate is the default. */
export const RATE_CHOICES = [0, 5, 7, 8, 10, 13, 19, 20, 21];

// ---- The setup of a client ----
export interface Company { name: string; country: CountryCode; vatNo: string; period: FilingPeriod; currency: CurrencyCode }
export interface Conn { method: Connector; freq: Freq }
export interface Setup {
  company: Company;
  /** The systems the client has, with how and how often they connect. */
  systems: Record<string, Conn>;
  /** Mapping rows a person confirmed or changed: row id -> our code. Rows not listed keep the suggestion. */
  mapping: Record<string, StdId>;
  overrides: RulesOverride;
  /** Steps saved at least once. */
  saved: StepKey[];
  /** Simulated connection tests: attempts and the last result per system. */
  tests: Record<string, { n: number; result: TestResult }>;
}

/** Made-up VAT numbers (PIB): not real, never checked against a register. */
export const VAT_NOS: Record<AnyClientId, string> = {
  c1: "100000101", c2: "100000102", c3: "100000103", c4: "100000104", c5: "100000105", c6: "100000106",
  n1: "100000201", n2: "100000202", n3: "100000203",
};

/**
 * Three prepared clients to show the range: Agro Ravnica on SAP (tests pass, two mapping rows to confirm),
 * Hotel Obala on Business Central plus Excel (one fixable test error), Farma Lab, small, on Excel only (quarterly, a made-up 5% reduced-rate agreement).
 * Every other client starts from the defaults of its country.
 */
export const SETUPS: Partial<Record<AnyClientId, Setup>> = {
  c1: {
    company: { name: "Agro Ravnica d.o.o.", country: "RS", vatNo: VAT_NOS.c1, period: "monthly", currency: "RSD" },
    systems: { s4hana: { method: "api", freq: "hourly" }, bank: { method: "api", freq: "daily" }, sef: { method: "api", freq: "hourly" } },
    mapping: {}, overrides: {}, saved: ["company", "connections", "mapping", "tax"], tests: {},
  },
  c3: {
    company: { name: "Hotel Obala d.o.o.", country: "RS", vatNo: VAT_NOS.c3, period: "monthly", currency: "RSD" },
    systems: { bc: { method: "api", freq: "daily" }, excel: { method: "file", freq: "weekly" }, bank: { method: "file", freq: "daily" }, sef: { method: "api", freq: "daily" } },
    mapping: {}, overrides: {}, saved: ["company", "connections"], tests: {},
  },
  c6: {
    company: { name: "Farma Lab d.o.o.", country: "RS", vatNo: VAT_NOS.c6, period: "quarterly", currency: "RSD" },
    systems: { excel: { method: "file", freq: "monthly" } },
    mapping: { m7: "bank", m8: "ex0" }, overrides: { rates: { reduced: 5 } }, saved: ["company", "connections", "mapping", "tax"], tests: {},
  },
};

/** What each screen of the demo reads, by kind of source. `rules`: it also calculates with the client's tax rules. */
export const SCREEN_SOURCES: { slug: string; needs: SystemKind[]; rules?: boolean }[] = [
  { slug: "supplier-invoices", needs: ["sef", "erp"] },
  { slug: "bank-reconciliation", needs: ["bank", "erp"] },
  { slug: "payment-reminders", needs: ["erp"], rules: true },
  { slug: "vat-readiness", needs: ["sef", "erp"], rules: true },
  { slug: "month-end-close", needs: ["erp", "bank"] },
  { slug: "cfo-dashboard", needs: ["erp"] },
];
