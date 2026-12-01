// One locale-aware number formatter for every amount on screen (#79 item 6): the same grouping and decimal marks on a line,
// whatever language. Negative amounts use a minus sign, never brackets.
import { useTx } from "@/i18n/useTx";

const cache = new Map<string, Intl.NumberFormat>();
const nf = (locale: string, min: number, max: number) => {
  const k = `${locale}|${min}|${max}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max }); cache.set(k, f); }
  return f;
};

/** 1234.5 -> "1,234.50" (en) / "1.234,50" (de, sr) / "1 234,50" (fr); with a currency code: "1,234.50 RSD". */
export const formatMoney = (n: number, locale: string, currency?: string) => {
  const s = nf(locale, 2, 2).format(n);
  return currency ? `${s} ${currency}` : s;
};
/** Whole numbers and counts: "1,234". */
export const formatInt = (n: number, locale: string) => nf(locale, 0, 0).format(n);

/** The formatters bound to the active language. */
export function useFormat() {
  const { locale } = useTx();
  return { money: (n: number, currency?: string) => formatMoney(n, locale, currency), int: (n: number) => formatInt(n, locale), locale };
}
