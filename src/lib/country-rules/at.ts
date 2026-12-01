// Austria. Demo figures only: check the current law and the current OeNB base rate before real use.
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "AT",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 20 }, { category: "reduced", pct: 10 }, { category: "reduced2", pct: 13 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // § 456 UGB: base rate + 9.2 percentage points between businesses; § 458 UGB: EUR 40 flat fee.
  interest: { refName: "Basiszinssatz (OeNB)", refPct: 1.53, marginPp: 9.2, flatFeeEur: 40, basis: "§ 456 UGB", dayCount: 365 },
  filing: { period: "monthly", dueDay: 15, monthsAfter: 2 },
  vatReturn: {
    name: "UVA (U30)",
    detail: "Kennzahlen",
    boxes: {
      salesStd: { code: "022", label: "Normalsteuersatz 20 %" },
      salesRed: { code: "029", label: "Ermäßigter Steuersatz 10 %" },
      outTotal: { code: "—", label: "Umsatzsteuer gesamt" },
      rcOut: { code: "057", label: "Steuerschuld gemäß § 19 Abs. 1 UStG" },
      purStd: { code: "060", label: "Vorsteuern (20 %)" },
      purRed: { code: "060", label: "Vorsteuern (10 %)" },
      rcIn: { code: "066", label: "Vorsteuern gemäß § 19 Abs. 1 UStG" },
      inTotal: { code: "—", label: "Vorsteuern gesamt" },
    },
  },
  // E-invoicing (#103): e-invoices to federal public bodies only, through the USP / e-Rechnung.gv.at. Demo dates and limits: check current law.
  eInvoicing: {
    id: "at-erechnung", name: "e-Rechnung.gv.at", native: "E-Rechnung an den Bund (Unternehmensserviceportal)",
    mandates: [{ scope: "b2g", from: "2014-01" }],
    deadlineDays: null, formats: "ebInterface / PEPPOL BIS 3.0", limits: { maxFileMb: 15 },
    statuses: [
      { code: "Eingebracht", native: "Eingebracht", std: "sent" },
      { code: "Angenommen", native: "Angenommen", std: "delivered" },
      { code: "Abgewiesen", native: "Abgewiesen", std: "rejected" },
      { code: "Storniert", native: "Storniert", std: "cancelled" },
    ],
  },
};
export default rules;
