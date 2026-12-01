import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

/** "Print / Save as PDF" (#132): the browser's own print dialog; src/styles/print.css lays the page out as A4 portrait. */
export function PrintButton({ label, variant = "default", className }: { label?: string; variant?: "primary" | "default" | "mini"; className?: string }) {
  const { t } = useTranslation();
  return <Button variant={variant} className={["print-btn", className].filter(Boolean).join(" ")} onClick={() => window.print()}>{label ?? t("common:printDoc.button")}</Button>;
}

/** Shown only on paper (#132): the document title, client, period and "Data as of". Put it first in the printed screen. */
export function PrintHeader({ title, client, period, asOf }: { title?: string; client: string; period: string; asOf: string }) {
  const { t } = useTranslation();
  return (
    <div className="print-only print-header">
      {title && <p className="print-title">{title}</p>}
      <dl>
        <div><dt>{t("common:printDoc.client")}</dt><dd>{client}</dd></div>
        <div><dt>{t("common:printDoc.period")}</dt><dd>{period}</dd></div>
        <div><dt>{t("common:printDoc.asOf")}</dt><dd>{asOf}</dd></div>
      </dl>
    </div>
  );
}
