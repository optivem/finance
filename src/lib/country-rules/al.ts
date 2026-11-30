// Albania. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: The e-invoicing (fiscalization) duties are not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "AL",
  region: "cee",
  currency: "ALL",
  vat: { rates: [{ category: "standard", pct: 20 }, { category: "reduced", pct: 6 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Norma bazë e Bankës së Shqipërisë", refPct: 2.75, marginPp: 8, flatFeeEur: 0, basis: "Kodi Civil i Shqipërisë", dayCount: 365 },
  filing: { period: "monthly", dueDay: 14, monthsAfter: 1 },
  vatReturn: {
    name: "Deklarata e TVSH-së",
    detail: "Libri i shitjeve dhe blerjeve",
    boxes: {
      salesStd: { code: "1", label: "Furnizime të tatueshme me normën 20 %" },
      salesRed: { code: "2", label: "Furnizime të tatueshme me normën 6 %" },
      outTotal: { code: "20", label: "TVSH e llogaritur gjithsej" },
      rcOut: { code: "3", label: "Shërbime nga jashtë (tatim i kundërt)" },
      purStd: { code: "11", label: "TVSH e zbritshme (norma 20 %)" },
      purRed: { code: "12", label: "TVSH e zbritshme (norma 6 %)" },
      rcIn: { code: "13", label: "TVSH e zbritshme nga tatimi i kundërt" },
      inTotal: { code: "30", label: "TVSH e zbritshme gjithsej" },
    },
  },
};
export default rules;
