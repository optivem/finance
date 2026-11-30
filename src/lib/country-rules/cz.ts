// Czechia. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Quarterly filing and the control statement (kontrolní hlášení) data are not in this demo; only labels are shown. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "CZ",
  region: "cee",
  currency: "CZK",
  vat: { rates: [{ category: "standard", pct: 21 }, { category: "reduced", pct: 12 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Repo sazba ČNB", refPct: 3.5, marginPp: 8, flatFeeEur: 0, basis: "Nařízení vlády č. 351/2013 Sb.", dayCount: 365 },
  filing: { period: "monthly", dueDay: 25, monthsAfter: 1 },
  vatReturn: {
    name: "Přiznání k DPH",
    detail: "Kontrolní hlášení",
    boxes: {
      salesStd: { code: "Ř. 1", label: "Zdanitelná plnění se sazbou 21 %" },
      salesRed: { code: "Ř. 2", label: "Zdanitelná plnění se sníženou sazbou 12 %" },
      outTotal: { code: "Ř. 62", label: "Daň na výstupu celkem" },
      rcOut: { code: "Ř. 12", label: "Přijaté služby s místem plnění v tuzemsku (režim přenesení)" },
      purStd: { code: "Ř. 40", label: "Odpočet daně u plnění se sazbou 21 %" },
      purRed: { code: "Ř. 41", label: "Odpočet daně u plnění se sníženou sazbou" },
      rcIn: { code: "Ř. 43", label: "Odpočet daně z režimu přenesení" },
      inTotal: { code: "Ř. 63", label: "Daň na vstupu celkem" },
    },
  },
};
export default rules;
