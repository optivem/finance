// Croatia. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: PDV is due on the 20th of the following month; the Croatian small-business cash-accounting scheme is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "HR",
  region: "cee",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 25 }, { category: "reduced", pct: 13 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Referentna kamatna stopa (ECB)", refPct: 2.15, marginPp: 8, flatFeeEur: 40, basis: "Zakon o obveznim odnosima, čl. 29", dayCount: 365 },
  filing: { period: "monthly", dueDay: 20, monthsAfter: 1 },
  vatReturn: {
    name: "Obrazac PDV",
    detail: "PDV-K / PDV-S",
    boxes: {
      salesStd: { code: "I.1", label: "Isporuke po stopi 25 %" },
      salesRed: { code: "I.2", label: "Isporuke po sniženim stopama" },
      outTotal: { code: "III.", label: "Ukupan PDV obveznik" },
      rcOut: { code: "II.3", label: "Stjecanje usluga iz EU (obrnuta naplata)" },
      purStd: { code: "IV.1", label: "Pretporez od nabava po stopi 25 %" },
      purRed: { code: "IV.2", label: "Pretporez od nabava po sniženim stopama" },
      rcIn: { code: "IV.3", label: "Pretporez od obrnute naplate" },
      inTotal: { code: "IV.", label: "Ukupni pretporez" },
    },
  },
};
export default rules;
