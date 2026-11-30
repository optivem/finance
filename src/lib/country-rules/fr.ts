// France. Demo figures only: check the current law and the current ECB rate before real use.
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "FR",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 20 }, { category: "reduced", pct: 10 }, { category: "reduced2", pct: 5.5 }, { category: "superReduced", pct: 2.1 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Art. L441-10 Code de commerce: ECB refinancing rate + 10 points; EUR 40 recovery fee.
  interest: { refName: "Taux de refinancement BCE", refPct: 2.15, marginPp: 10, flatFeeEur: 40, basis: "Art. L441-10 Code de commerce", dayCount: 365 },
  filing: { period: "monthly", dueDay: 19, monthsAfter: 1 },
  vatReturn: {
    name: "CA3",
    detail: "Lignes",
    boxes: {
      salesStd: { code: "08", label: "Taux normal 20 %" },
      salesRed: { code: "9B", label: "Taux réduit 10 %" },
      outTotal: { code: "16", label: "Total de la TVA brute due" },
      rcOut: { code: "2A", label: "Achats de prestations de services intracommunautaires" },
      purStd: { code: "20", label: "Autres biens et services (20 %)" },
      purRed: { code: "20", label: "Autres biens et services (10 %)" },
      rcIn: { code: "20", label: "TVA autoliquidée déductible" },
      inTotal: { code: "23", label: "Total TVA déductible" },
    },
  },
};
export default rules;
