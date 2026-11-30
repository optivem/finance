// Montenegro. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Montenegro already uses the euro. Quarterly filing for small taxpayers is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "ME",
  region: "cee",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 21 }, { category: "reduced", pct: 7 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Referentna stopa (ECB)", refPct: 2.15, marginPp: 8, flatFeeEur: 0, basis: "Zakon o zateznoj kamati", dayCount: 365 },
  filing: { period: "monthly", dueDay: 15, monthsAfter: 1 },
  vatReturn: {
    name: "PDV prijava",
    detail: "Obrazac PDV",
    boxes: {
      salesStd: { code: "1", label: "Isporuke po opštoj stopi 21 %" },
      salesRed: { code: "2", label: "Isporuke po sniženoj stopi 7 %" },
      outTotal: { code: "5", label: "Ukupan obračunati PDV" },
      rcOut: { code: "3", label: "Usluge iz inostranstva (obračun PDV-a)" },
      purStd: { code: "6", label: "Prethodni PDV po opštoj stopi" },
      purRed: { code: "7", label: "Prethodni PDV po sniženoj stopi" },
      rcIn: { code: "8", label: "Prethodni PDV od usluga iz inostranstva" },
      inTotal: { code: "9", label: "Ukupan prethodni PDV" },
    },
  },
};
export default rules;
