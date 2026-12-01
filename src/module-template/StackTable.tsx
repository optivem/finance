import { useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { toCyrillic } from "@/i18n/cyrillic";
import { formatInt } from "@/lib/format";
import "./stack-table.css";

export type StackRole = "party" | "amount" | "status" | "date" | "act";
/** How a sortable column compares: numbers numerically, dates by date (Date or ISO string), text by the active language. */
export type SortKind = "number" | "date" | "text";
export type SortValue = string | number | Date | null | undefined;

export interface StackColumn {
  label: string;
  /** Role in the phone card layout (below 480px): party first, amount and status/date on the next lines, actions last. */
  role?: StackRole;
  className?: string;
  /** Opt-in (#127): the header sorts by this column; the row's `values[i]` (or a plain string/number cell) is compared. */
  sortable?: SortKind;
}

export interface StackRow {
  key: string;
  cells: ReactNode[];
  /** Raw values per column for sorting and search (#127); a missing entry falls back to the cell when it is a string or number. */
  values?: SortValue[];
  /** Extra text the search also looks in (e.g. a document number that is not a column). */
  search?: string;
}

export interface SortState { col: number; dir: "asc" | "desc" }

/** Parses a typed amount in any of the four languages: "1.234,50", "1,234.50", "1 234,5", "1234.5". null when it is not a number. */
export function parseAmount(q: string): number | null {
  const s = q.replace(/[\s  ']/g, "").replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s) || s !== q.replace(/[\s  ']/g, "")) return null;
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  let norm = s;
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    norm = s.split(dec === "." ? "," : ".").join("").replace(dec, ".");
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = s.split(sep);
    norm = parts.length === 2 && parts[1].length <= 2 ? parts.join(".") : parts.join("");
  }
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

const valueOf = (r: StackRow, i: number): SortValue => {
  const v = r.values?.[i];
  if (v !== undefined) return v;
  const c = r.cells[i];
  return typeof c === "string" || typeof c === "number" ? c : undefined;
};
const timeOf = (v: SortValue) => (v instanceof Date ? v.getTime() : typeof v === "number" ? v : v ? Date.parse(v) : NaN);

/** Table that turns into one card per row on phones; columns without a role go into a "More details" disclosure.
 *  `footer` (#79 item 6) is a totals row: one cell per column (null leaves it empty); on phones it stays one card.
 *  Opt-in (#127): columns with `sortable` sort on a header click (again reverses; `defaultSort` is the first order), and on
 *  phones from a select above the cards; `search` adds a box above that filters on party, document number and amount
 *  (an amount matches within ±0.01), with "N of M shown" and an empty state. */
export function StackTable({ columns, rows, className = "", footer, defaultSort, search, searchLabel }: {
  columns: StackColumn[];
  rows: StackRow[];
  className?: string;
  footer?: ReactNode[];
  defaultSort?: SortState;
  search?: boolean;
  /** Label of the search box; "Search by party, document no. or amount" when omitted. */
  searchLabel?: string;
}) {
  const { t } = useTranslation();
  const { locale, lang } = useTx();
  const id = useId();
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);
  const [q, setQ] = useState("");
  const more = columns.map((c, i) => ({ c, i })).filter(({ c }) => !c.role);
  const sortable = columns.map((c, i) => ({ c, i })).filter(({ c }) => c.sortable);

  const shown = useMemo(() => {
    let out = rows;
    const query = q.trim().toLowerCase();
    if (search && query) {
      const amount = parseAmount(query);
      out = rows.filter((r) => {
        const vals = columns.map((_, i) => valueOf(r, i));
        if (amount !== null && vals.some((v) => typeof v === "number" && Math.abs(Math.abs(v) - Math.abs(amount)) <= 0.01 + 1e-9)) return true;
        const text = [...vals.filter((v) => typeof v === "string" || typeof v === "number").map(String), r.search ?? ""].join("\u0001").toLowerCase();
        return text.includes(query) || (lang === "sr" && toCyrillic(text).toLowerCase().includes(query));
      });
    }
    if (sort && columns[sort.col]?.sortable) {
      const kind = columns[sort.col].sortable!;
      const coll = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
      const key = (r: StackRow) => {
        const v = valueOf(r, sort.col);
        if (v === null || v === undefined || v === "") return null;
        if (kind === "number") return typeof v === "number" ? v : parseAmount(String(v));
        if (kind === "date") { const n = timeOf(v); return Number.isNaN(n) ? null : n; }
        return String(v);
      };
      const sign = sort.dir === "asc" ? 1 : -1;
      out = out.map((r, i) => ({ r, i, k: key(r) })).sort((a, b) => {
        if (a.k === null || b.k === null) return a.k === b.k ? a.i - b.i : a.k === null ? 1 : -1; // empty last
        const d = typeof a.k === "number" && typeof b.k === "number" ? a.k - b.k : coll.compare(String(a.k), String(b.k));
        return d !== 0 ? sign * d : a.i - b.i;
      }).map((x) => x.r);
    }
    return out;
  }, [rows, columns, q, search, sort, locale, lang]);

  const click = (i: number) => setSort((s) => (s && s.col === i ? { col: i, dir: s.dir === "asc" ? "desc" : "asc" } : { col: i, dir: "asc" }));
  const ariaSort = (i: number) => (sort?.col === i ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
  const hasTools = search || sortable.length > 0;

  const table = (
    <table className={`stack-table ${className}`}>
      <thead><tr>{columns.map((c, i) => c.sortable
        ? <th key={i} className={c.className} aria-sort={ariaSort(i)}>
            <button type="button" className="st-sort" onClick={() => click(i)}>
              {c.label}<span className="st-arrow" aria-hidden="true">{sort?.col === i ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}</span>
            </button>
          </th>
        : <th key={i} className={c.className}>{c.label}</th>)}</tr></thead>
      <tbody>
        {shown.map((r) => (
          <tr key={r.key}>
            {r.cells.map((cell, i) => {
              const c = columns[i];
              return <td key={i} data-label={c.label} className={[c.role ? `st-${c.role}` : "st-more", c.className].filter(Boolean).join(" ")}>{cell}</td>;
            })}
            {more.length > 0 && (
              <td className="st-more-cell">
                <details><summary>{t("template.moreDetails")}</summary>
                  <dl>{more.map(({ c, i }) => <div key={i} className="contents"><dt>{c.label}</dt><dd>{r.cells[i]}</dd></div>)}</dl>
                </details>
              </td>
            )}
          </tr>
        ))}
      </tbody>
      {footer && (
        <tfoot>
          <tr>
            {footer.map((cell, i) => {
              const c = columns[i];
              return <td key={i} data-label={c.label} className={[c.role ? `st-${c.role}` : "st-more", c.className].filter(Boolean).join(" ")}>{cell}</td>;
            })}
          </tr>
        </tfoot>
      )}
    </table>
  );
  if (!hasTools) return table;

  return (
    <div className="st-wrap">
      <div className="st-tools">
        {search && (
          <label className="st-search" htmlFor={`${id}-q`}>
            <span>{searchLabel ?? t("stackTable.search")}</span>
            <input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
          </label>
        )}
        {sortable.length > 0 && (
          <label className="st-sort-select" htmlFor={`${id}-s`}>
            <span>{t("stackTable.sortBy")}</span>
            <select id={`${id}-s`} value={sort ? `${sort.col}:${sort.dir}` : ""} onChange={(e) => { const [c, d] = e.target.value.split(":"); setSort(e.target.value ? { col: Number(c), dir: d as "asc" | "desc" } : null); }}>
              {!sort && <option value="">{t("stackTable.sortNone")}</option>}
              {sortable.flatMap(({ c, i }) => [
                <option key={`${i}a`} value={`${i}:asc`}>{t(`stackTable.asc.${c.sortable}`, { col: c.label })}</option>,
                <option key={`${i}d`} value={`${i}:desc`}>{t(`stackTable.desc.${c.sortable}`, { col: c.label })}</option>,
              ])}
            </select>
          </label>
        )}
        {search && <p className="st-count" aria-live="polite">{t("stackTable.shown", { n: formatInt(shown.length, locale), m: formatInt(rows.length, locale) })}</p>}
      </div>
      {table}
      {search && shown.length === 0 && (
        <div className="st-empty" role="status">
          <p>{t("stackTable.noMatch", { q: q.trim() })}</p>
          <button type="button" className="mini" onClick={() => setQ("")}>{t("stackTable.clear")}</button>
        </div>
      )}
    </div>
  );
}
