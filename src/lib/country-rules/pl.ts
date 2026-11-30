// Poland. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Quarterly settlement (JPK_V7K) and the split-payment mechanism are not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "PL",
  region: "cee",
  currency: "PLN",
  vat: { rates: [{ category: "standard", pct: 23 }, { category: "reduced", pct: 8 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Stopa referencyjna NBP", refPct: 4.0, marginPp: 10, flatFeeEur: 40, basis: "Ustawa o terminach zapłaty w transakcjach handlowych", dayCount: 365 },
  filing: { period: "monthly", dueDay: 25, monthsAfter: 1 },
  vatReturn: {
    name: "JPK_V7M",
    detail: "Deklaracja VAT-7",
    boxes: {
      salesStd: { code: "P_19", label: "Dostawy towarów i usług – podstawa 23 %" },
      salesRed: { code: "P_15", label: "Dostawy towarów i usług – podstawa 8 %" },
      outTotal: { code: "P_38", label: "Podatek należny razem" },
      rcOut: { code: "P_31", label: "Import usług (odwrotne obciążenie)" },
      purStd: { code: "P_41", label: "Podatek naliczony z nabyć krajowych" },
      purRed: { code: "P_42", label: "Podatek naliczony z pozostałych nabyć" },
      rcIn: { code: "P_44", label: "Podatek naliczony z odwrotnego obciążenia" },
      inTotal: { code: "P_48", label: "Podatek naliczony razem" },
    },
  },
};
export default rules;
