// Slovenia. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: The real due date is the last day of the next month; this demo uses the 28th so every month has the day. A split VAT period is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "SI",
  region: "cee",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 22 }, { category: "reduced", pct: 9.5 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Referenčna obrestna mera (ECB)", refPct: 2.15, marginPp: 8, flatFeeEur: 40, basis: "Zakon o preprečevanju zamud pri plačilih, 4. člen", dayCount: 365 },
  filing: { period: "monthly", dueDay: 28, monthsAfter: 1 },
  vatReturn: {
    name: "Obračun DDV",
    detail: "DDV-O",
    boxes: {
      salesStd: { code: "11", label: "Dobave blaga in storitev po stopi 22 %" },
      salesRed: { code: "12", label: "Dobave po nižji stopi 9,5 %" },
      outTotal: { code: "46", label: "Skupaj obračunani DDV" },
      rcOut: { code: "13", label: "Prejete storitve iz EU (obrnjena davčna obveznost)" },
      purStd: { code: "31", label: "Odbitni DDV od nabav po stopi 22 %" },
      purRed: { code: "32", label: "Odbitni DDV od nabav po nižji stopi" },
      rcIn: { code: "33", label: "Odbitni DDV iz obrnjene davčne obveznosti" },
      inTotal: { code: "47", label: "Skupaj odbitni DDV" },
    },
  },
};
export default rules;
