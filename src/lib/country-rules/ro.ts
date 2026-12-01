// Romania. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Reduced rates changed in 2025; the 9 % and 5 % rates are merged here into 11 % and 5 %. The VAT-on-cash-collection scheme is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "RO",
  region: "cee",
  currency: "RON",
  vat: { rates: [{ category: "standard", pct: 21 }, { category: "reduced", pct: 11 }, { category: "reduced2", pct: 5 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Dobânda de referință (BNR)", refPct: 6.5, marginPp: 4, flatFeeEur: 40, basis: "OG 13/2011, art. 3", dayCount: 365 },
  filing: { period: "monthly", dueDay: 25, monthsAfter: 1 },
  vatReturn: {
    name: "Decont de TVA",
    detail: "Formularul 300",
    boxes: {
      salesStd: { code: "R9", label: "Livrări de bunuri și servicii taxabile 21 %" },
      salesRed: { code: "R10", label: "Livrări taxabile cu cota redusă" },
      outTotal: { code: "R16", label: "Total TVA colectată" },
      rcOut: { code: "R5", label: "Achiziții de servicii intracomunitare (taxare inversă)" },
      purStd: { code: "R22", label: "Achiziții taxabile 21 %: TVA deductibilă" },
      purRed: { code: "R23", label: "Achiziții cu cota redusă: TVA deductibilă" },
      rcIn: { code: "R24", label: "TVA deductibilă din taxare inversă" },
      inTotal: { code: "R32", label: "Total TVA deductibilă" },
    },
  },
  // E-invoicing (#103): RO e-Factura through the SPV portal. Demo dates and limits: check current law.
  eInvoicing: {
    id: "ro-efactura", name: "RO e-Factura", native: "Sistemul național RO e-Factura",
    mandates: [{ scope: "b2g", from: "2022-07" }, { scope: "b2b", from: "2024-01" }],
    deadlineDays: null, formats: "UBL 2.1 / CII (RO_CIUS)", limits: { maxFileMb: 10, sendWithinDays: 5 },
    statuses: [
      { code: "draft", native: "Ciornă", std: "draft" },
      { code: "in prelucrare", native: "În prelucrare", std: "sent" },
      { code: "ok", native: "Validată, pusă la dispoziția cumpărătorului", std: "delivered" },
      { code: "nok", native: "Respinsă, erori de validare", std: "rejected" },
      { code: "storno", native: "Factură de stornare", std: "reversed" },
    ],
  },
};
export default rules;
