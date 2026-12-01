/** CSV for Excel: UTF-8 with a BOM, semicolon separator, every value quoted, CRLF rows.
 *  With `lang`, numbers (typed `number`) keep their digits but use that language's decimal mark (de/fr/sr comma, en point),
 *  so a matching-locale Excel reads them as numbers (#131). Without it, values are written as given. */
export function buildCsv(rows: (string | number)[][], lang?: string): string {
  const cell = (v: string | number) => (typeof v === "number" && lang ? String(v).replace(".", decimalMark(lang)) : String(v));
  return "﻿" + rows.map((r) => r.map((v) => `"${cell(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
}

/** The decimal mark per language: a comma everywhere except English. */
export const decimalMark = (lang: string) => (lang.startsWith("en") ? "." : ",");

/** 1234.5 -> "1234.50" (en) / "1234,50" (de, fr, sr): no thousands separator, `decimals` places (2 by default). */
export const csvNumber = (n: number, lang: string, decimals = 2) => n.toFixed(decimals).replace(".", decimalMark(lang));

/** A date as ISO "2026-11-30" (Excel reads ISO dates in every locale); `time` adds " 14:05:00". */
export const csvDate = (d: Date | string, time = false) => {
  if (typeof d === "string") return d;
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return time ? `${day} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` : day;
};

/** One CSV column: `header` is translated text (from an i18n key, never the snake_case key), `value` reads the row. */
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | Date | null | undefined;
  /** number: decimal mark of the language, `decimals` places (2 by default); date / datetime: ISO. Otherwise text. */
  type?: "text" | "number" | "date" | "datetime";
  decimals?: number;
}

/** Header row plus one row per item, typed per column for the given language. */
export function csvTable<T>(columns: CsvColumn<T>[], data: T[], lang: string): string[][] {
  const fmt = (c: CsvColumn<T>, v: ReturnType<CsvColumn<T>["value"]>): string => {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number") return c.type === "text" ? String(v) : csvNumber(v, lang, c.decimals ?? 2);
    if (v instanceof Date) return csvDate(v, c.type === "datetime");
    return String(v);
  };
  return [columns.map((c) => c.header), ...data.map((row) => columns.map((c) => fmt(c, c.value(row))))];
}

export function downloadCsv(filename: string, csv: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
