// Slovakia. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Quarterly filing for small payers is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "SK",
  region: "cee",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 23 }, { category: "reduced", pct: 19 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Refinančná sadzba ECB", refPct: 2.15, marginPp: 9, flatFeeEur: 0, basis: "Nariadenie vlády č. 21/2013 Z. z.", dayCount: 365 },
  filing: { period: "monthly", dueDay: 25, monthsAfter: 1 },
  vatReturn: {
    name: "Daňové priznanie k DPH",
    detail: "Kontrolný výkaz",
    boxes: {
      salesStd: { code: "r. 01", label: "Dodanie tovaru a služieb so sadzbou 23 %" },
      salesRed: { code: "r. 03", label: "Dodanie so zníženou sadzbou" },
      outTotal: { code: "r. 19", label: "Daň na výstupe spolu" },
      rcOut: { code: "r. 08", label: "Prijaté služby z EÚ (prenesenie daňovej povinnosti)" },
      purStd: { code: "r. 12", label: "Odpočítanie dane (sadzba 23 %)" },
      purRed: { code: "r. 14", label: "Odpočítanie dane (znížená sadzba)" },
      rcIn: { code: "r. 15", label: "Odpočítanie dane z prenesenia" },
      inTotal: { code: "r. 20", label: "Odpočítanie dane spolu" },
    },
  },
};
export default rules;
