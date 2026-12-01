// The only place that formats numbers, percentages, durations and dates for the screen (#79 item 6, #130): the same grouping
// and decimal marks on a line, whatever language. Screens call these helpers, never `new Intl.NumberFormat` /
// `Intl.DateTimeFormat` themselves (scripts/check-format.mjs). Negative amounts use a minus sign, never brackets.
import { useTx } from "@/i18n/useTx";

const cache = new Map<string, Intl.NumberFormat>();
const nfo = (locale: string, opts: Intl.NumberFormatOptions) => {
  const k = `${locale}|${JSON.stringify(opts)}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.NumberFormat(locale, opts); cache.set(k, f); }
  return f;
};
const nf = (locale: string, min: number, max: number) => nfo(locale, { minimumFractionDigits: min, maximumFractionDigits: max });

const dcache = new Map<string, Intl.DateTimeFormat>();
const df = (locale: string, opts: Intl.DateTimeFormatOptions) => {
  const k = `${locale}|${JSON.stringify(opts)}`;
  let f = dcache.get(k);
  if (!f) { f = new Intl.DateTimeFormat(locale, opts); dcache.set(k, f); }
  return f;
};

export interface MoneyOptions {
  /** Round to whole units (KPI tiles only; tables and ledgers keep 2 decimals). */
  whole?: boolean;
}

/** 1234.5 -> "1,234.50" (en) / "1.234,50" (de, sr) / "1 234,50" (fr); with a currency code: "1,234.50 RSD"; `{ whole: true }`: "1,235 RSD". */
export const formatMoney = (n: number, locale: string, currency?: string, opts: MoneyOptions = {}) => {
  const s = opts.whole ? nf(locale, 0, 0).format(Math.round(n)) : nf(locale, 2, 2).format(n);
  return currency ? `${s} ${currency}` : s;
};
/** Whole numbers and counts: "1,234". */
export const formatInt = (n: number, locale: string) => nf(locale, 0, 0).format(n);
/** A plain number with `digits` decimals (up to `maxDigits`, trailing zeros dropped), e.g. hours "12.5". Use formatMoney for amounts. */
export const formatNumber = (n: number, locale: string, digits: number, maxDigits = digits) => nf(locale, digits, maxDigits).format(n);

/** A percentage given in percent (12 means 12 %): "12%" (en, sr), "12 %" (de, fr). `digits` decimals, 0 by default. */
export const formatPct = (pct: number, locale: string, digits = 0) =>
  nfo(locale, { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(pct / 100);

/** A Date, an ISO date ("2026-11-30", read as that calendar day) or an ISO timestamp. */
export type DateInput = Date | string | number;
const toDate = (d: DateInput) => {
  if (typeof d === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  return new Date(d);
};

export interface DateOptions {
  /** Show the year (default true): "30 Nov 2026" vs "30 Nov". */
  year?: boolean;
  /** Add the time of day: "30 Nov 2026, 14:05". */
  time?: boolean;
}

/** "30 Nov 2026" (en), "30. Nov. 2026" (de), "30 nov. 2026" (fr), "30. нов 2026." (sr); `{ year: false }` drops the year. */
export const formatDate = (d: DateInput, locale: string, opts: DateOptions = {}) => {
  const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (opts.year !== false) o.year = "numeric";
  if (opts.time) { o.hour = "2-digit"; o.minute = "2-digit"; o.hour12 = false; }
  return df(locale, o).format(toDate(d));
};

/** Month name: "Nov" / "Nov 2026" (`{ long: true }`: "November 2026"; `{ year: false }` drops the year). */
export const formatMonth = (d: DateInput, locale: string, opts: { year?: boolean; long?: boolean } = {}) =>
  df(locale, { month: opts.long ? "long" : "short", ...(opts.year !== false ? { year: "numeric" as const } : {}) }).format(toDate(d));

/** Time of day, 24h: "14:05" (`seconds`: "14:05:09"), e.g. for audit-log entries. */
export const formatTime = (d: DateInput, locale: string, seconds = false) =>
  df(locale, { hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" as const } : {}), hour12: false }).format(toDate(d));

/** Weekday name: "Mon" (`long`: "Monday"). */
export const formatWeekday = (d: DateInput, locale: string, long = false) =>
  df(locale, { weekday: long ? "long" : "short" }).format(toDate(d));

const unit = (n: number, u: "minute" | "hour" | "day", locale: string) => nfo(locale, { style: "unit", unit: u, unitDisplay: "short", maximumFractionDigits: 0 }).format(n);

/** A duration given in minutes: "45 min", "2 hr 30 min", "3 days 4 hr" (units and spacing per language). */
export const formatDuration = (minutes: number, locale: string) => {
  const m = Math.round(Math.abs(minutes));
  const sign = minutes < 0 ? "-" : "";
  if (m < 60) return sign + unit(m, "minute", locale);
  if (m < 1440) { const h = Math.floor(m / 60), r = m % 60; return sign + (r ? `${unit(h, "hour", locale)} ${unit(r, "minute", locale)}` : unit(h, "hour", locale)); }
  const d = Math.floor(m / 1440), h = Math.round((m % 1440) / 60);
  return sign + (h ? `${unit(d, "day", locale)} ${unit(h, "hour", locale)}` : unit(d, "day", locale));
};

/** The formatters bound to the active language. */
export function useFormat() {
  const { locale } = useTx();
  return {
    money: (n: number, currency?: string, opts?: MoneyOptions) => formatMoney(n, locale, currency, opts),
    int: (n: number) => formatInt(n, locale),
    pct: (p: number, digits?: number) => formatPct(p, locale, digits),
    date: (d: DateInput, opts?: DateOptions) => formatDate(d, locale, opts),
    duration: (minutes: number) => formatDuration(minutes, locale),
    month: (d: DateInput, opts?: { year?: boolean; long?: boolean }) => formatMonth(d, locale, opts),
    weekday: (d: DateInput, long?: boolean) => formatWeekday(d, locale, long),
    time: (d: DateInput, seconds?: boolean) => formatTime(d, locale, seconds),
    locale,
  };
}
