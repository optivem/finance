import { useTranslation } from "react-i18next";

/** "Data protection: what the AI sees" panel (port of app/shared/privacy.js). */
export function Privacy({ fields }: { fields: string[] }) {
  const { t } = useTranslation("vat-readiness");
  const k = (s: string) => t(`privacy.${s}`);
  return (
    <details className="privacy">
      <summary>{k("title")}</summary>
      <div className="privacy-body">
        <dl className="privacy-list">
          <div><dt>{k("leaves")}</dt><dd>{k("leavesText")}</dd></div>
          <div><dt>{k("masked")}</dt><dd><ul>{fields.map((f) => <li key={f}>{k(`f.${f}`)}</li>)}</ul></dd></div>
          <div><dt>{k("where")}</dt><dd>{k("whereText")}</dd></div>
          <div><dt>{k("retention")}</dt><dd>{k("retentionText")}</dd></div>
          <div><dt>{k("access")}</dt><dd>{k("accessText")}</dd></div>
        </dl>
        <p className="privacy-rule">{k("rule")}</p>
      </div>
    </details>
  );
}
