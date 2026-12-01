import { useTranslation } from "react-i18next";
import { buildCsv, csvTable, downloadCsv, type CsvColumn } from "@/lib/csv";
import { langOf } from "@/i18n";
import { Button } from "@/components/ui/button";

type Common = {
  /** Button text; "Export to Excel (CSV)" (`common:actions.export`) when omitted. */
  label?: string;
  filename: string;
  variant?: "primary" | "default" | "mini";
  className?: string;
};
/** Rows given as-is (older screens): `rows()` returns the header row and the data rows, written unchanged. */
type RowsProps = Common & { rows: () => (string | number)[][]; columns?: never; data?: never };
/** Typed columns (#131): headers are translated texts, numbers use the language's decimal mark, dates are ISO. */
type ColumnsProps<T> = Common & { columns: CsvColumn<T>[]; data: T[] | (() => T[]); rows?: never };

/** Export button for a page head or step actions: the file is UTF-8 with BOM, `;` separated, in the active language. */
export function CsvExportButton<T>(props: RowsProps | ColumnsProps<T>) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const run = () => {
    const csv = props.columns
      ? buildCsv(csvTable(props.columns, typeof props.data === "function" ? props.data() : props.data, lang))
      : buildCsv(props.rows!());
    downloadCsv(props.filename, csv);
  };
  return <Button variant={props.variant ?? "primary"} className={props.className} onClick={run}>{props.label ?? t("common:actions.export")}</Button>;
}
