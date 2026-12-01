// ERP posting (#97): typed data. Everything is invented. Entries the firm prepared (accruals, corrections, payroll,
// depreciation) for the six clients, the client's chart and cost centres they map to, and the scripted reply of each
// client's system. The target system of a client comes from the connector store (src/lib/connectors.ts), not from here.
// Text lives in i18n/{en,de,fr,sr}.json; account and cost-centre names are Serbian, shown in the script of the display.
import type { ClientId } from "@/lib/clients";

export type EntryKind = "accrual" | "correction" | "payroll" | "depreciation";
/** The scripted reply of the client's system on the first post. `export`: no write-back, a posting file instead. */
export type Outcome = "ok" | "closedPeriod" | "unknownCostCentre";
/** One line of the entry in our chart (kontni plan); `cc` is our cost centre code. */
export interface Line { konto: string; side: "d" | "c"; amount: number; cc?: string }
export interface Entry {
  id: string; client: ClientId; kind: EntryKind;
  /** Posting date (ISO day); the period follows from it. */
  date: string;
  /** Invented accountant at the firm who prepared it (four-eyes: may not approve it). */
  preparedBy: string;
  lines: Line[];
  outcome: Outcome;
  /** Where the entry starts in the demo: waiting for approval, approved, or already posted. */
  seed: "pending" | "approved" | "posted";
  approvedBy?: string;
  /** For a seeded posted entry: the document number in the client's system. */
  doc?: string;
}

/** Our konto names (Serbian kontni okvir), shown as-is. */
export const KONTO: Record<string, string> = {
  "0239": "Ispravka vrednosti opreme",
  "450": "Obaveze za neto zarade",
  "451": "Obaveze za porez na zarade",
  "452": "Obaveze za doprinose na teret zaposlenog",
  "453": "Obaveze za doprinose na teret poslodavca",
  "499": "Ostala pasivna vremenska razgraničenja",
  "511": "Troškovi materijala",
  "513": "Troškovi goriva i energije",
  "520": "Troškovi zarada (bruto)",
  "521": "Troškovi doprinosa na teret poslodavca",
  "531": "Troškovi transportnih usluga",
  "533": "Troškovi zakupnina",
  "539": "Troškovi ostalih usluga",
  "540": "Troškovi amortizacije",
  "551": "Troškovi neproizvodnih usluga",
  "562": "Rashodi kamata",
};
/** Our cost centres per client (code -> name). */
export const OUR_CC: Partial<Record<ClientId, Record<string, string>>> = {
  c1: { PROD: "Proizvodnja", LOG: "Logistika" },
  c3: { "MAG-02": "Magacin 2", REC: "Recepcija" },
  c5: { GRAD: "Gradilišta" },
};

/** A code in the client's system and its name there. */
export interface Theirs { code: string; name: string }
/** The client's G/L account for each of our konta, in the style of that system. */
export const GL_MAP: Record<ClientId, Record<string, Theirs>> = {
  // SAP S/4HANA: 8-digit G/L accounts, chart of accounts of company code AR01.
  c1: {
    "513": { code: "65130000", name: "Energija i gorivo" }, "499": { code: "29900000", name: "Obračunati troškovi" },
    "531": { code: "65310000", name: "Troškovi prevoza" }, "511": { code: "65110000", name: "Utrošeni materijal" },
    "540": { code: "68100000", name: "Amortizacija" }, "0239": { code: "02390000", name: "Ispravka vrednosti opreme" },
  },
  // Odoo: 6-digit accounts of the localised chart.
  c2: { "562": { code: "562000", name: "Rashodi kamata" }, "499": { code: "499000", name: "Pasivna razgraničenja" } },
  // Business Central: G/L Account No. of the hotel's own chart.
  c3: {
    "539": { code: "8790", name: "Ostale usluge" }, "499": { code: "5790", name: "Obračunati troškovi" },
    "540": { code: "8810", name: "Amortizacija" }, "0239": { code: "1290", name: "Ispravka vrednosti" },
  },
  // Pantheon: the Serbian kontni okvir, 5-digit analytic accounts.
  c4: { "551": { code: "55100", name: "Troškovi neproizvodnih usluga" }, "539": { code: "53900", name: "Troškovi ostalih usluga" } },
  // SAP Business One: segmented account codes.
  c5: {
    "520": { code: "520-00-01", name: "Bruto zarade" }, "521": { code: "521-00-01", name: "Doprinosi poslodavca" },
    "450": { code: "450-00-01", name: "Neto zarade" }, "451": { code: "451-00-01", name: "Porez na zarade" },
    "452": { code: "452-00-01", name: "Doprinosi zaposlenog" }, "453": { code: "453-00-01", name: "Doprinosi poslodavca" },
    "533": { code: "533-00-01", name: "Zakupnine" }, "499": { code: "499-00-01", name: "Pasivna razgraničenja" },
  },
  // Excel / CSV: the client's own konto in its posting sheet.
  c6: { "540": { code: "540", name: "Amortizacija" }, "0239": { code: "0239", name: "Ispravka vrednosti opreme" } },
};
/**
 * The client's cost centre for each of ours. `MAG-02` of Hotel Obala is sent as "MAG2", which Business Central does
 * not know (the scripted "unknown cost centre" reply); the fix maps it to one of the values the client really has.
 */
export const CC_MAP: Partial<Record<ClientId, Record<string, string>>> = {
  c1: { PROD: "AR01-1100", LOG: "AR01-1400" },
  c3: { "MAG-02": "MAG2", REC: "REC" },
  c5: { GRAD: "GRAD" },
};
/** Cost centres (Business Central: values of the COSTCENTRE dimension) that exist in the client's system. */
export const THEIR_CC: Partial<Record<ClientId, Theirs[]>> = {
  c3: [
    { code: "ADM", name: "Administracija" }, { code: "KUH", name: "Kuhinja" },
    { code: "REC", name: "Recepcija" }, { code: "SKL", name: "Skladište" },
  ],
};
/** The AI's suggestion for an unknown cost centre: their code and the confidence (the reason is in the i18n files). */
export const CC_SUGGEST: Record<string, { code: string; conf: number }> = { "c3:MAG-02": { code: "SKL", conf: 86 } };

/** Company codes / databases in the client's system (made up). */
export const COMPANY_CODE: Partial<Record<ClientId, string>> = { c1: "AR01", c2: "medika_nova", c3: "HOTEL OBALA", c4: "SOLAR", c5: "GP_PROD" };

/** The first open period in every client's system (the demo clock is 30 November 2026). */
export const OPEN_FROM = "2026-11";
export const OPEN_DATE = "2026-11-30";
/** Minimum length of the reason for rejecting an entry. */
export const MIN_REASON = 10;

export const ENTRIES: Entry[] = [
  { id: "p01", client: "c1", kind: "accrual", date: "2026-11-30", preparedBy: "Ana Petrović", outcome: "ok", seed: "pending",
    lines: [{ konto: "513", side: "d", amount: 186400, cc: "PROD" }, { konto: "499", side: "c", amount: 186400 }] },
  { id: "p02", client: "c1", kind: "correction", date: "2026-10-31", preparedBy: "Ana Petrović", outcome: "closedPeriod", seed: "approved", approvedBy: "Marko Ilić",
    lines: [{ konto: "531", side: "d", amount: 74250, cc: "LOG" }, { konto: "511", side: "c", amount: 74250, cc: "LOG" }] },
  { id: "p03", client: "c1", kind: "depreciation", date: "2026-11-30", preparedBy: "Ana Petrović", outcome: "ok", seed: "posted", approvedBy: "Marko Ilić", doc: "5100048213",
    lines: [{ konto: "540", side: "d", amount: 412800, cc: "PROD" }, { konto: "0239", side: "c", amount: 412800 }] },
  { id: "p04", client: "c2", kind: "accrual", date: "2026-11-30", preparedBy: "Marko Ilić", outcome: "ok", seed: "pending",
    lines: [{ konto: "562", side: "d", amount: 58900 }, { konto: "499", side: "c", amount: 58900 }] },
  { id: "p05", client: "c3", kind: "accrual", date: "2026-11-30", preparedBy: "Jelena Savić", outcome: "unknownCostCentre", seed: "approved", approvedBy: "Marko Ilić",
    lines: [{ konto: "539", side: "d", amount: 96000, cc: "MAG-02" }, { konto: "499", side: "c", amount: 96000 }] },
  { id: "p06", client: "c3", kind: "depreciation", date: "2026-11-30", preparedBy: "Jelena Savić", outcome: "ok", seed: "pending",
    lines: [{ konto: "540", side: "d", amount: 238500, cc: "REC" }, { konto: "0239", side: "c", amount: 238500 }] },
  { id: "p07", client: "c4", kind: "correction", date: "2026-11-30", preparedBy: "Ana Petrović", outcome: "ok", seed: "pending",
    lines: [{ konto: "551", side: "d", amount: 42000 }, { konto: "539", side: "c", amount: 42000 }] },
  { id: "p08", client: "c5", kind: "payroll", date: "2026-11-30", preparedBy: "Marko Ilić", outcome: "ok", seed: "pending",
    lines: [
      { konto: "520", side: "d", amount: 2960000, cc: "GRAD" }, { konto: "521", side: "d", amount: 448440, cc: "GRAD" },
      { konto: "450", side: "c", amount: 2100960 }, { konto: "451", side: "c", amount: 270000 },
      { konto: "452", side: "c", amount: 589040 }, { konto: "453", side: "c", amount: 448440 },
    ] },
  { id: "p09", client: "c5", kind: "accrual", date: "2026-11-30", preparedBy: "Marko Ilić", outcome: "ok", seed: "pending",
    lines: [{ konto: "533", side: "d", amount: 150000, cc: "GRAD" }, { konto: "499", side: "c", amount: 150000 }] },
  { id: "p10", client: "c6", kind: "depreciation", date: "2026-11-30", preparedBy: "Jelena Savić", outcome: "ok", seed: "pending",
    lines: [{ konto: "540", side: "d", amount: 64300 }, { konto: "0239", side: "c", amount: 64300 }] },
];
