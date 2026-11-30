// Germany. Demo figures only: check the current law and the current Basiszinssatz before real use.
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "DE",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 19 }, { category: "reduced", pct: 7 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // § 288 Abs. 2 BGB: base rate + 9 percentage points between businesses; § 288 Abs. 5 BGB: EUR 40 flat fee.
  interest: { refName: "Basiszinssatz", refPct: 1.27, marginPp: 9, flatFeeEur: 40, basis: "§ 288 BGB", dayCount: 365 },
  filing: { period: "monthly", dueDay: 10, monthsAfter: 1 },
  vatReturn: {
    name: "USt-Voranmeldung",
    detail: "Kennzahlen",
    boxes: {
      salesStd: { code: "81", label: "Steuerpflichtige Umsätze 19 %" },
      salesRed: { code: "86", label: "Steuerpflichtige Umsätze 7 %" },
      outTotal: { code: "—", label: "Umsatzsteuer gesamt" },
      rcOut: { code: "46/47", label: "Sonstige Leistungen nach § 13b UStG" },
      purStd: { code: "66", label: "Vorsteuer aus Rechnungen (19 %)" },
      purRed: { code: "66", label: "Vorsteuer aus Rechnungen (7 %)" },
      rcIn: { code: "67", label: "Vorsteuer nach § 13b UStG" },
      inTotal: { code: "—", label: "Vorsteuer gesamt" },
    },
  },
};
export default rules;
