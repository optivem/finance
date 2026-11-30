// Bosnia and Herzegovina. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: One flat 17 % rate for the whole country. The entity-level default-interest rules (FBiH, RS, Brcko) are not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "BA",
  region: "cee",
  currency: "BAM",
  vat: { rates: [{ category: "standard", pct: 17 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Stopa zatezne kamate (zakon)", refPct: 8, marginPp: 0, flatFeeEur: 0, basis: "Zakon o visini stope zatezne kamate", dayCount: 365 },
  filing: { period: "monthly", dueDay: 10, monthsAfter: 1 },
  vatReturn: {
    name: "PDV prijava",
    detail: "Obrazac PDV 100",
    boxes: {
      salesStd: { code: "11", label: "Isporuke po stopi 17 %" },
      salesRed: { code: "12", label: "Isporuke po posebnoj stopi" },
      outTotal: { code: "20", label: "Ukupan izlazni PDV" },
      rcOut: { code: "13", label: "Usluge iz inostranstva (obračun PDV-a)" },
      purStd: { code: "21", label: "Nabavke po stopi 17 %" },
      purRed: { code: "22", label: "Nabavke po posebnoj stopi" },
      rcIn: { code: "23", label: "Ulazni PDV od usluga iz inostranstva" },
      inTotal: { code: "30", label: "Ukupan ulazni PDV" },
    },
  },
};
export default rules;
