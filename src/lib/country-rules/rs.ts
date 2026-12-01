// Serbia. Demo figures only: check the current law and the current NBS reference rate before real use.
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "RS",
  region: "cee",
  currency: "RSD",
  vat: { rates: [{ category: "standard", pct: 20 }, { category: "reduced", pct: 10 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Zakon o zateznoj kamati: NBS reference rate + 8 percentage points.
  interest: { refName: "Referentna kamatna stopa NBS", refPct: 5.75, marginPp: 8, flatFeeEur: 0, basis: "Zakon o zateznoj kamati", dayCount: 365 },
  filing: { period: "monthly", dueDay: 15, monthsAfter: 1 },
  vatReturn: {
    name: "PPPDV",
    detail: "POPDV",
    boxes: {
      salesStd: { code: "3.2", label: "Promet po opštoj stopi" },
      salesRed: { code: "3.4", label: "Promet po posebnoj stopi" },
      outTotal: { code: "3.6", label: "Ukupan obračunati PDV" },
      rcOut: { code: "3a", label: "Obračun PDV-a za usluge iz inostranstva" },
      purStd: { code: "8a", label: "Nabavke po opštoj stopi" },
      purRed: { code: "8g", label: "Nabavke po posebnoj stopi" },
      rcIn: { code: "8e", label: "Prethodni PDV za usluge iz inostranstva" },
      inTotal: { code: "9", label: "Ukupan prethodni PDV" },
    },
  },
  // Payroll (#91): Zakon o porezu na dohodak građana and Zakon o doprinosima. Demo values: check the current law
  // (the non-taxable amount, the lowest and highest contribution base and the minimum wage change every year).
  payroll: {
    returnName: "PPP-PD",
    incomeCode: "101 000 000",
    taxPct: 10,
    nonTaxable: 28423,
    employee: { pension: 14, health: 5.15, unemployment: 0.75 },
    employer: { pension: 10, health: 5.15, unemployment: 0 },
    minBase: 45950,
    maxBase: 656425,
    minNetHourly: 308,
    sickPayPct: 65,
    overtimePct: 26,
    maxOvertime: 32,
    taxAccount: "840-4848-37",
    boxes: {
      persons: "Broj lica",
      gross: "Bruto prihod",
      taxBase: "Osnovica za porez",
      tax: "Porez",
      contribBase: "Osnovica za doprinose",
      pension: "Doprinos za PIO",
      health: "Doprinos za zdravstveno osiguranje",
      unemployment: "Doprinos za slučaj nezaposlenosti",
    },
  },
  // E-invoicing (#103): SEF. Demo dates and deadline: check current law.
  eInvoicing: {
    id: "sef", name: "SEF", native: "Sistem elektronskih faktura",
    mandates: [{ scope: "b2g", from: "2022-05" }, { scope: "b2b", from: "2023-01" }],
    deadlineDays: 15, formats: "UBL 2.1 (SRB CIUS)", limits: { maxFileMb: 25 },
    statuses: [
      { code: "Draft", native: "Nacrt", std: "draft" },
      { code: "Sent", native: "Poslato", std: "sent" },
      { code: "New", native: "Novo", std: "delivered" },
      { code: "Seen", native: "Pregledano", std: "delivered" },
      { code: "Approved", native: "Prihvaćeno", std: "accepted" },
      { code: "Rejected", native: "Odbijeno", std: "rejected" },
      { code: "Cancelled", native: "Otkazano", std: "cancelled" },
      { code: "Storno", native: "Stornirano", std: "reversed" },
    ],
  },
};
export default rules;
