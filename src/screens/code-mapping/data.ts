// Code mapping hub (#109): typed data. Everything is invented. The seed is built from what the other screens already
// translate, so there is one store: client setup's mapping templates (their codes -> ours, inbound), ERP posting's konto and
// cost-centre maps (ours -> theirs, outbound), the SEF e-invoices (VAT code -> SEF category, customer -> PIB), payroll
// (wage type -> PPP-PD code), VAT readiness (VAT code -> POPDV box) and group reporting (local account -> group account).
// Each client's systems come from the connector store (src/lib/connectors.ts). Code names are Serbian, shown as-is in the
// script of the display; product names and codes stay as they are.
import { CLIENT_IDS, NEW_CLIENT_IDS, clientName, type AnyClientId } from "@/lib/clients";
import { CONNECTIONS, schemaOf } from "@/lib/connectors";
import { countryRules } from "@/lib/country-rules";
import { cellKey, domesticControl, formatDomestic, ibanCheck, type Cell, type CodeType, type Entity, type OurRow, type Target, type Theirs, type Unmapped, type UsedIn } from "@/lib/mapping";
import { MAPPING, SETUPS, STANDARD, type Family } from "@/screens/client-setup/data";
import { CC_MAP, ENTRIES, GL_MAP, KONTO, OUR_CC, THEIR_CC } from "@/screens/erp-posting/data";
import { OUTGOING } from "@/screens/sef/data";
import { EMPLOYEES, PAYROLL_CLIENTS, PERIOD } from "@/screens/payroll/data";
import { ACCOUNTS, COMPANIES, SUBS } from "@/screens/group-reporting/data";

export const USER = "Ana Petrović"; // invented accountant who keeps the mappings
/** Below this confidence an AI suggestion waits for a person (as in client setup). */
export const CONFIRM_BELOW = 80;

// ---- Our standard codes ----
const STD_NAME: Record<string, string> = {
  pv20: "Prethodni PDV 20%", pv10: "Prethodni PDV 10%", ov20: "Obračunati PDV 20%", ov10: "Obračunati PDV 10%",
  rc: "Interni obračun PDV-a 20%", ex0: "Promet bez PDV-a", cust: "Kupci u zemlji", supp: "Dobavljači u zemlji", bank: "Tekući račun", rev: "Prihodi od prodaje",
};
const VAT_IDS = ["pv20", "pv10", "ov20", "ov10", "rc", "ex0"];
const STD_CODE = Object.fromEntries(STANDARD.map((s) => [s.id, s.code])) as Record<string, string>;
const vatRows: OurRow[] = VAT_IDS.map((id) => ({ type: "vat", code: STD_CODE[id], name: STD_NAME[id] }));
const stdAccounts: OurRow[] = ["cust", "supp", "bank", "rev"].map((id) => ({ type: "account", code: STD_CODE[id], name: STD_NAME[id] }));
/** Our payment types: what a bank line or payment order is for (their side: the bank's payment code). */
const PAY_TYPES: OurRow[] = [
  { type: "payType", code: "PT-SUP", name: "Plaćanje dobavljaču" }, { type: "payType", code: "PT-CUST", name: "Naplata od kupca" },
  { type: "payType", code: "PT-SAL", name: "Isplata zarada" }, { type: "payType", code: "PT-TAX", name: "Porez i doprinosi po odbitku" },
  { type: "payType", code: "PT-FEE", name: "Bankarska provizija" },
];
/** Our wage types (the payroll screen's parts of gross pay). */
export const WAGE_TYPES: OurRow[] = [
  { type: "wageType", code: "REG", name: "Redovan rad" }, { type: "wageType", code: "BOL", name: "Bolovanje do 30 dana" },
  { type: "wageType", code: "PREK", name: "Prekovremeni rad" },
];

// ---- Customers (our partner codes) of the SEF e-invoices ----
export const CUSTOMERS: { client: string; code: string; name: string; pib: string }[] = [];
for (const o of OUTGOING) {
  if (!CUSTOMERS.some((c) => c.client === o.client && c.name === o.customer)) CUSTOMERS.push({ client: o.client, code: `K-${1001 + CUSTOMERS.length}`, name: o.customer, pib: o.pib });
}

// ---- Made-up bank accounts, one per client with a bank connection: domestic form, its IBAN follows (mod-97) ----
const ACC_PARTS: Record<string, [string, string]> = {
  c1: ["160", "0000000123456"], c2: ["170", "0030012345600"], c3: ["205", "0000000098765"],
  c4: ["265", "1000000043210"], c5: ["325", "9300000056789"], c6: ["340", "0000011223344"],
};
export const BANK_ACCOUNTS: Record<string, { domestic: string; iban: string }> = Object.fromEntries(Object.entries(ACC_PARTS).map(([c, [bank, acc]]) => {
  const ctl = domesticControl(bank, acc), bban = `${bank}${acc}${ctl}`;
  return [c, { domestic: formatDomestic(bank, acc, ctl), iban: `RS${ibanCheck(bban)}${bban}` }];
}));

// ---- Documents we generate (columns of the hub next to the connected systems) ----
const ERP_TYPES: CodeType[] = ["account", "vat", "costCentre"];
const SYSTEM_TYPES: Record<string, CodeType[]> = { bank: ["payType", "bankAccount"], sef: ["vat", "customer"] };
const DOC: Record<string, Target> = {
  sef: { id: "sef", name: null, kind: "document", types: ["vat", "customer"] },
  popdv: { id: "popdv", name: "POPDV", kind: "document", types: ["vat"] },
  "ppp-pd": { id: "ppp-pd", name: "PPP-PD", kind: "document", types: ["wageType"] },
  group: { id: "group", name: null, kind: "document", types: ["account"] },
};
/** The ERP of a client (the first connection whose schema is not bank, SEF or payroll). */
const erpOf = (client: string) => CONNECTIONS.find((c) => c.client === client && !["bank", "sef", "payroll"].includes(schemaOf(c.system)));
const targetsOf = (client: AnyClientId): Target[] => {
  const out: Target[] = [];
  for (const c of CONNECTIONS.filter((x) => x.client === client)) {
    const id = schemaOf(c.system);
    if (out.some((t) => t.id === id)) continue;
    // One ERP column per client: a second ledger-like source (Hotel Obala's side spreadsheet) is imported as-is.
    if (!SYSTEM_TYPES[id] && id !== "payroll" && erpOf(client) !== c) continue;
    out.push({ id, name: c.system === "bank" || c.system === "sef" ? null : c.system, kind: "system", types: SYSTEM_TYPES[id] ?? ERP_TYPES });
  }
  if ((CLIENT_IDS as readonly string[]).includes(client)) {
    if (!out.some((t) => t.id === "sef")) out.push(DOC.sef);
    out.push(DOC.popdv);
  }
  if ((PAYROLL_CLIENTS as readonly string[]).includes(client)) out.push(DOC["ppp-pd"]);
  return out;
};

// ---- Group chart (group reporting, #104): codes and names in the group's reporting language ----
export const GROUP_CHART: Record<string, Theirs> = {
  salesGoods: { code: "G4000", name: "Revenue from goods" }, salesServ: { code: "G4100", name: "Revenue from services" },
  otherInc: { code: "G4800", name: "Other operating income" }, cogs: { code: "G5000", name: "Cost of goods sold" },
  materials: { code: "G5100", name: "Materials" }, energy: { code: "G5200", name: "Energy" }, staff: { code: "G6000", name: "Staff costs" },
  services: { code: "G7000", name: "Services" }, depr: { code: "G7500", name: "Depreciation" }, otherExp: { code: "G7800", name: "Other operating expenses" },
  finInc: { code: "G8000", name: "Finance income" }, finExp: { code: "G8100", name: "Finance expenses" }, tax: { code: "G8500", name: "Income tax" },
  trade: { code: "G2000", name: "Trade receivables" }, icRec: { code: "G2300", name: "Receivables from group companies" }, cash: { code: "G2800", name: "Cash" },
  payables: { code: "G3300", name: "Trade payables" }, icPay: { code: "G3400", name: "Payables to group companies" },
};

// ---- Entities (columns and rows) ----
export const ENTITIES: Entity[] = [
  ...[...CLIENT_IDS, ...NEW_CLIENT_IDS].map((id): Entity => {
    const targets = targetsOf(id), has = (t: string) => targets.some((x) => x.id === t);
    const konta = Object.keys(GL_MAP[id as keyof typeof GL_MAP] ?? {}).map((k): OurRow => ({ type: "account", code: k, name: KONTO[k] ?? k }));
    const cc = Object.entries(OUR_CC[id as keyof typeof OUR_CC] ?? {}).map(([code, name]): OurRow => ({ type: "costCentre", code, name }));
    const rows: OurRow[] = [...stdAccounts, ...konta, ...vatRows, ...cc];
    if (has("bank")) rows.push(...PAY_TYPES, ...(BANK_ACCOUNTS[id] ? [{ type: "bankAccount" as const, code: BANK_ACCOUNTS[id].domestic, name: "Tekući račun" }] : []));
    if (has("ppp-pd")) rows.push(...WAGE_TYPES);
    if (has("sef")) rows.push(...CUSTOMERS.filter((c) => c.client === id).map((c): OurRow => ({ type: "customer", code: c.code, name: c.name })));
    return { id, name: clientName(id), targets, rows };
  }),
  ...SUBS.map((s): Entity => ({
    id: `g-${s}`, name: COMPANIES.find((c) => c.id === s)!.name, group: true, targets: [DOC.group],
    rows: ACCOUNTS[s].map((a) => ({ type: "account", code: a.code, name: a.name })),
  })),
];

// ---- Allowed values per column and code type (the "expected" list) ----
const SEF_CATS: Theirs[] = [
  { code: "S", name: "Standardna stopa" }, { code: "AE", name: "Obrnuto obračunavanje" }, { code: "Z", name: "Nulta stopa" },
  { code: "E", name: "Oslobođeno PDV-a" }, { code: "O", name: "Van sistema PDV-a" },
];
const RS = countryRules("RS");
const BOX = RS.vatReturn.boxes;
const box = (k: keyof typeof BOX): Theirs => ({ code: BOX[k].code, name: BOX[k].label });
const PPP: Theirs = { code: RS.payroll!.incomeCode, name: "Zarada" };
export const ALLOWED: Record<string, Theirs[]> = {
  "sef|vat": SEF_CATS,
  "popdv|vat": [box("salesStd"), box("salesRed"), box("rcOut"), box("purStd"), box("purRed"), box("rcIn")],
  "ppp-pd|wageType": [PPP],
  "group|account": Object.values(GROUP_CHART),
  "bank|payType": [
    { code: "221", name: "Promet robe i usluga" }, { code: "240", name: "Zarade i druga primanja zaposlenih" },
    { code: "254", name: "Uplata poreza i doprinosa po odbitku" }, { code: "290", name: "Druge transakcije" },
  ],
};
/** Only output VAT and reverse charge go on an outgoing e-invoice; the POPDV draft has no box for EX0 in this demo. */
export const APPLIES: Record<string, string[]> = { "sef|vat": ["OV20", "OV10", "EX0", "RC20"], "popdv|vat": ["OV20", "OV10", "RC20", "PV20", "PV10"] };
/** Codes their system has beyond the ones already mapped (Business Central's COSTCENTRE values). */
export const CHART: Record<string, Theirs[]> = Object.fromEntries(Object.entries(THEIR_CC).map(([c, list]) => [`${c}|${schemaOf(erpOf(c)!.system)}|costCentre`, list!]));

// ---- The seed ----
const FAMILY: Record<string, Family> = { "sap-s4": "sap", "sap-b1": "sap", dynamics: "bc" };
const seed = (theirs: Theirs[], dir: Cell["dir"], extra: Partial<Cell> = {}): Cell => ({ theirs, dir, rule: "seed", v: 1, ...extra });
export const SEED: Record<string, Cell> = {};
for (const id of CLIENT_IDS) {
  const erp = erpOf(id), schema = erp ? schemaOf(erp.system) : null;
  if (schema) {
    // Inbound: client setup's template of their ERP (a confirmed or seeded row is "seed", a low-confidence one waits as "ai").
    const fam = FAMILY[schema] ?? "generic";
    for (const r of MAPPING[fam]) {
      const ours = STD_CODE[SETUPS[id]?.mapping[r.id] ?? r.std];
      const type: CodeType = r.kind === "tax" ? "vat" : "account";
      const confirmed = r.conf >= CONFIRM_BELOW || !!SETUPS[id]?.mapping[r.id];
      SEED[cellKey(id, schema, type, ours)] = seed([{ code: r.theirs, name: r.desc }], "in", confirmed ? {} : { rule: "ai", conf: r.conf, why: r.why === "ambig" ? "history" : "name" });
    }
    // Outbound: ERP posting's konto and cost-centre maps.
    for (const [k, th] of Object.entries(GL_MAP[id])) SEED[cellKey(id, schema, "account", k)] = seed([th], "out");
    for (const [k, code] of Object.entries(CC_MAP[id] ?? {})) {
      const name = THEIR_CC[id]?.find((c) => c.code === code)?.name;
      SEED[cellKey(id, schema, "costCentre", k)] = seed([{ code, ...(name ? { name } : {}) }], "out");
    }
  }
  // SEF: VAT codes to SEF categories (Solar Istok's OV20 is not mapped yet: its draft e-invoice is blocked), customers to PIB.
  const cat = (c: string) => SEF_CATS.find((x) => x.code === c)!;
  if (id !== "c4") SEED[cellKey(id, "sef", "vat", "OV20")] = seed([cat("S")], "out");
  SEED[cellKey(id, "sef", "vat", "OV10")] = seed([cat("S")], "out");
  SEED[cellKey(id, "sef", "vat", "EX0")] = seed([cat("Z")], "out");
  if (id === "c5") SEED[cellKey(id, "sef", "vat", "RC20")] = seed([cat("AE")], "out"); // construction: domestic reverse charge
  for (const c of CUSTOMERS.filter((x) => x.client === id)) SEED[cellKey(id, "sef", "customer", c.code)] = seed([{ code: c.pib, name: c.name }], "out");
  // POPDV boxes of the VAT draft (reverse charge fills two boxes: one-to-many).
  const P: [string, Theirs[]][] = [["OV20", [box("salesStd")]], ["OV10", [box("salesRed")]], ["RC20", [box("rcOut"), box("rcIn")]], ["PV20", [box("purStd")]], ["PV10", [box("purRed")]]];
  for (const [ours, th] of P) SEED[cellKey(id, "popdv", "vat", ours)] = seed(th, "out");
  // Bank: payment codes both ways (supplier payments and customer receipts share 221: many-to-one); Hotel Obala has no code for bank fees yet.
  const pay: [string, string][] = [["PT-SUP", "221"], ["PT-CUST", "221"], ["PT-SAL", "240"], ["PT-TAX", "254"], ...(id === "c3" ? [] : [["PT-FEE", "290"] as [string, string]])];
  for (const [ours, code] of pay) SEED[cellKey(id, "bank", "payType", ours)] = seed([ALLOWED["bank|payType"].find((x) => x.code === code)!], "both");
  if (BANK_ACCOUNTS[id]) SEED[cellKey(id, "bank", "bankAccount", BANK_ACCOUNTS[id].domestic)] = seed([{ code: BANK_ACCOUNTS[id].iban }], "both");
}
// Payroll: every wage type is employment income on the PPP-PD (many-to-one).
for (const id of PAYROLL_CLIENTS) for (const w of WAGE_TYPES) SEED[cellKey(id, "ppp-pd", "wageType", w.code)] = seed([PPP], "out");
// Group reporting: each subsidiary's local account to the group chart.
for (const s of SUBS) for (const a of ACCOUNTS[s]) SEED[cellKey(`g-${s}`, "group", "account", a.code)] = seed([GROUP_CHART[a.line]], "out");

// ---- Unmapped codes of the last imports (their records wait in the failed imports) ----
export const UNMAPPED: Unmapped[] = [
  { id: "u1", entity: "c1", target: "sap-s4", type: "account", theirs: { code: "113150", name: "Banka - devizni račun" }, records: 38, file: "SAP S/4HANA · FI 2026-11-30 08:00", suggest: { ours: "2410", conf: 72, why: "name" } },
  { id: "u2", entity: "c3", target: "bank", type: "payType", theirs: { code: "289", name: "Provizija banke" }, records: 7, file: "izvod-205-2026-11-29.xml", suggest: { ours: "PT-FEE", conf: 64, why: "name" } },
  { id: "u3", entity: "c5", target: "sap-b1", type: "vat", theirs: { code: "X0", name: "Izvoz bez PDV-a" }, records: 5, file: "SAP Business One · OINV 2026-11-30 07:00", suggest: { ours: "EX0", conf: 88, why: "history" } },
  { id: "u4", entity: "c2", target: "odoo", type: "account", theirs: { code: "433000", name: "Dobavljači - povezana lica" }, records: 22, file: "Odoo · account.move 2026-11-30 06:00", suggest: { ours: "4350", conf: 69, why: "history" } },
];

// ---- Records already imported with each inbound cell (a change re-maps them) ----
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };
export const RECORDS: Record<string, number> = Object.fromEntries(Object.entries(SEED).filter(([, c]) => c.dir !== "out").map(([k]) => [k, 12 + (hash(k) % 240)]));

// ---- Documents each outbound mapping was used in ----
export const USED_IN: Record<string, UsedIn[]> = {};
const use = (key: string, u: UsedIn) => { (USED_IN[key] ??= []).some((x) => x.ref === u.ref) || USED_IN[key].push(u); };
for (const e of ENTRIES) {
  const erp = erpOf(e.client);
  if (!erp) continue;
  const schema = schemaOf(erp.system);
  for (const l of e.lines) {
    use(cellKey(e.client, schema, "account", l.konto), { slug: "erp-posting", ref: e.id.toUpperCase() });
    if (l.cc) use(cellKey(e.client, schema, "costCentre", l.cc), { slug: "erp-posting", ref: e.id.toUpperCase() });
  }
}
for (const o of OUTGOING) {
  const rate = Math.round((o.vat / o.net) * 100);
  use(cellKey(o.client, "sef", "vat", rate === 10 ? "OV10" : "OV20"), { slug: "sef", ref: o.number });
  const c = CUSTOMERS.find((x) => x.client === o.client && x.name === o.customer);
  if (c) use(cellKey(o.client, "sef", "customer", c.code), { slug: "sef", ref: o.number });
}
for (const id of CLIENT_IDS) for (const v of ["OV20", "OV10", "RC20", "PV20", "PV10"]) use(cellKey(id, "popdv", "vat", v), { slug: "vat-readiness", ref: `${RS.vatReturn.name} ${PERIOD}` });
for (const id of PAYROLL_CLIENTS) {
  const emps = EMPLOYEES.filter((e) => e.client === id);
  for (const w of WAGE_TYPES) if (w.code === "REG" || emps.some((e) => (w.code === "BOL" ? e.sick : e.overtime) > 0)) use(cellKey(id, "ppp-pd", "wageType", w.code), { slug: "payroll", ref: `PPP-PD ${PERIOD}` });
}
for (const s of SUBS) for (const a of ACCOUNTS[s]) use(cellKey(`g-${s}`, "group", "account", a.code), { slug: "group-reporting", ref: `${s.toUpperCase()} ${PERIOD}` });
