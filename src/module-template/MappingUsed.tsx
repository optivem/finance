import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { hubLink, missingOf, type Theirs, type UsedField } from "@/lib/mapping";
import { ValidationIssue } from "./ValidationIssue";
import "./mapping-used.css";

/** A translated text with [1], [2] ... replaced by values kept as they are (codes, product names stay Latin in Serbian). */
export function Named({ text, names }: { text: string; names: ReactNode[] }) {
  return <>{text.split(/\[(\d)\]/).map((p, i) => (i % 2 ? <span key={i} className="mu-name">{names[Number(p) - 1]}</span> : <Fragment key={i}>{p}</Fragment>))}</>;
}

/**
 * "Mapping used" (#109): which of our codes a generated document translated, to what value, by which rule of the code
 * mapping hub, and the mapping version at that time. A field without an outbound mapping blocks the document: the panel
 * opens, says what was seen and what was expected (#108) and links straight to that cell in the hub. Strings: common mapping.*.
 * `frozen`: the fields were saved with the document when it was generated (an old document stays explainable).
 */
export function MappingUsed({ fields, target, client, frozen, open, nameOf }: {
  fields: UsedField[]; target: string; client: string; frozen?: boolean; open?: boolean;
  /** Display name of a value sent (default: its name in the script of the display). */
  nameOf?: (f: UsedField, th: Theirs) => string | undefined;
}) {
  const { t } = useTranslation();
  const { tx } = useTx();
  const miss = missingOf(fields);
  const version = fields.reduce((v, f) => Math.max(v, f.version), 1);
  const rule = (f: UsedField) => (f.rule === "ai" ? t("mapping.rule.ai", { conf: f.conf ?? 0 }) : f.rule === "person" ? t("mapping.rule.person", { by: tx(f.by ?? "") }) : t("mapping.rule.seed"));
  const label = (f: UsedField, th: Theirs) => (nameOf ? nameOf(f, th) : th.name ? tx(th.name) : undefined);
  return (
    <details className="mu" data-mapping-used open={open || miss.length > 0 || undefined}>
      <summary>
        <b>{t("mapping.title")}</b>
        <span className="mu-sum">{t("mapping.summary", { target, v: version, n: fields.length })}</span>
        {miss.length > 0 && <span className="tag rejected" data-missing-count={miss.length}>{t("mapping.missingN", { n: miss.length })}</span>}
      </summary>
      <div className="mu-body">
        <p className="mu-note">{t(frozen ? "mapping.frozen" : "mapping.live", { v: version })}</p>
        <ul className="mu-list">
          {fields.map((f) => (
            <li key={f.key} className={`mu-item ${f.sent ? "" : "mu-miss"}`} data-field={f.key}>
              <span className="mu-type">{t(`mapping.type.${f.type}`)}</span>
              <span className="mu-pair">
                <code>{f.ours}</code>{f.oursName && <> {tx(f.oursName)}</>}
                <span className="mu-arrow" aria-label={t("mapping.sentAs")}>→</span>
                {f.sent ? f.sent.map((th, i) => <Fragment key={th.code}>{i > 0 && ", "}<code>{th.code}</code>{label(f, th) && <> {label(f, th)}</>}</Fragment>)
                  : <span className="mu-bad">{t("mapping.notMapped")}</span>}
              </span>
              {f.sent && <small className="mu-rule">{rule(f)} · {t("mapping.cellV", { v: f.v })}</small>}
            </li>
          ))}
        </ul>
        {miss.map((f) => (
          <div key={f.key} className="mu-block" role="alert" data-missing={f.key}>
            <ValidationIssue issue={`mapping_${f.type}`} mono={false} field={<>{t(`mapping.type.${f.type}`)} <span className="mu-name">{f.ours}</span> → {target}</>}
              seen={t("mapping.notMapped")} expected={f.expected.length ? <span className="mu-name">{f.expected.join(", ")}</span> : <Named text={t("mapping.expAny")} names={[target]} />}
              reason={<Named text={t("mapping.missing", { type: t(`mapping.type.${f.type}`) })} names={[f.ours, target, client]} />}
              fix={{ text: <Link to={hubLink(f.entity, f.target, f.type, f.ours)} data-hub-link={f.key}>{t("mapping.fix")} →</Link> }} />
          </div>
        ))}
        {miss.length > 0 && <p className="small mu-bad" data-blocked>{t("mapping.blocked")}</p>}
      </div>
    </details>
  );
}
