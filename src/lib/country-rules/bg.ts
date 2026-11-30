// Bulgaria. Demo figures only: check current law and the current reference rate before real use.
// Not modelled: Bulgaria uses the euro from 2026. The legal interest here is the base rate plus 10 points; a contractual rate is not in this demo. (shown as "not in this demo".)
import type { CountryRules } from "./types";

const rules: CountryRules = {
  code: "BG",
  region: "cee",
  currency: "EUR",
  vat: { rates: [{ category: "standard", pct: 20 }, { category: "reduced", pct: 9 }, { category: "exempt", pct: 0 }] },
  rounding: { mode: "invoice", decimals: 2 },
  // Late-payment interest between businesses: demo reference rate (check current law) plus margin.
  interest: { refName: "Основен лихвен процент на БНБ", refPct: 2.0, marginPp: 10, flatFeeEur: 0, basis: "Закон за задълженията и договорите, чл. 86", dayCount: 365 },
  filing: { period: "monthly", dueDay: 14, monthsAfter: 1 },
  vatReturn: {
    name: "Справка-декларация по ЗДДС",
    detail: "Дневници за продажби и покупки",
    boxes: {
      salesStd: { code: "11", label: "Облагаеми доставки с ставка 20 %" },
      salesRed: { code: "12", label: "Облагаеми доставки със ставка 9 %" },
      outTotal: { code: "20", label: "Общо начислен ДДС" },
      rcOut: { code: "15", label: "Получени услуги от ЕС (обратно начисляване)" },
      purStd: { code: "31", label: "Данъчен кредит при ставка 20 %" },
      purRed: { code: "32", label: "Данъчен кредит при ставка 9 %" },
      rcIn: { code: "33", label: "Данъчен кредит от обратно начисляване" },
      inTotal: { code: "40", label: "Общо данъчен кредит" },
    },
  },
};
export default rules;
