// Hungary. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: VAT amounts are rounded to whole forint here; the quarterly and annual filing for small taxpayers is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "HU",
  region: "cee",
  currency: "HUF",
  vat: { rates: [{ category: "standard", pct: 27 }, { category: "reduced", pct: 18 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 0 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Jegybanki alapkamat (MNB)", refPct: 6.5, marginPp: 8, flatFeeEur: 40, basis: "Ptk. 6:155 és 6:48 §", dayCount: 365 },
  filing: { period: "monthly", dueDay: 20, monthsAfter: 1 },
  vatReturn: {
    name: "ÁFA-bevallás",
    detail: "65. számú bevallás",
    boxes: {
      salesStd: { code: "A/1", label: "27 %-os adókulcsú ügyletek adóalapja" },
      salesRed: { code: "A/2", label: "Kedvezményes adókulcsú ügyletek adóalapja" },
      outTotal: { code: "A/9", label: "Fizetendő adó összesen" },
      rcOut: { code: "A/4", label: "Fordított adózású szolgáltatások" },
      purStd: { code: "B/1", label: "Levonható adó (27 %-os beszerzések)" },
      purRed: { code: "B/2", label: "Levonható adó (kedvezményes beszerzések)" },
      rcIn: { code: "B/3", label: "Levonható adó fordított adózásból" },
      inTotal: { code: "B/9", label: "Levonható adó összesen" },
    },
  },
};
export default rules;
