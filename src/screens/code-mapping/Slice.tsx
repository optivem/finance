// The hub filtered to one client and its systems (#109): client setup's mapping step and the connector configuration show
// this instead of a mapping of their own, so there is one store. Read-only here; "Open in the hub" edits it.
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { cellKey, cellOf, entityOf, hubLink, useMappingBook, type Target } from "@/lib/mapping";
import { ConfidenceChip } from "@/module-template/confidence";
import { counts, stateOf } from "./logic";
import "./style.css";

/** Display names of the hub's columns: product names as-is, the rest translated. */
export function useTargetName() {
  const { t } = useTranslation("code-mapping");
  return (tg: Target | undefined, id?: string) => tg?.name ?? t(`common:mapping.target.${tg?.id ?? id}`);
}

export function MappingSlice({ entity, targets }: { entity: string; /** Schema ids of the systems to show (e.g. "sap-s4", "bank"). */ targets: string[] }) {
  const { t } = useTranslation("code-mapping");
  const { tx } = useTx();
  const tname = useTargetName();
  const book = useMappingBook();
  if (!book) return null;
  const e = entityOf(book, entity);
  const cols = (e?.targets ?? []).filter((x) => targets.includes(x.id));
  if (!e || !cols.length) {
    return (
      <div className="card cm-slice" data-slice={entity} data-slice-empty>
        <h3>{t("sliceTitle")}</h3>
        <p className="small muted">{t("sliceNone")}</p>
        <Link className="cm-hublink" to={hubLink(entity)} data-hub-open>{t("openHub")} →</Link>
      </div>
    );
  }
  const c = counts(book, { ...e, targets: cols });
  return (
    <div className="card cm-slice" data-slice={entity}>
      <h3>{t("sliceTitle")}</h3>
      <p className="small">{t("sliceLead", { ok: c.ok, gap: c.gap, waiting: c.waiting })}</p>
      {cols.map((tg) => {
        const rows = e.rows.filter((r) => stateOf(book, e, tg, r) !== "na");
        return (
          <details key={tg.id} className="cm-slice-sys" data-slice-target={tg.id}>
            <summary><strong>{tname(tg)}</strong> <span className="small muted">{t("sliceCount", { n: rows.length })}</span></summary>
            <ul className="cm-slice-list">
              {rows.map((r) => {
                const st = stateOf(book, e, tg, r), cell = cellOf(book, cellKey(e.id, tg.id, r.type, r.code));
                return (
                  <li key={`${r.type}:${r.code}`} data-state={st}>
                    <span><code>{r.code}</code> {tx(r.name)}</span>
                    <span className="cm-slice-v">
                      {st === "gap" ? <span className="tag rejected">{t("gap")}</span> : <><code>{cell!.theirs.map((x) => x.code).join(", ")}</code> <small className="muted">{t(`common:mapping.dir.${cell!.dir}`)}</small></>}
                      {st === "waiting" && <> <ConfidenceChip value={cell!.conf ?? 0} /> <span className="tag warn">{t("waiting")}</span></>}
                      {st !== "ok" && <> <Link to={hubLink(e.id, tg.id, r.type, r.code)}>{t("edit")}</Link></>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
      <Link className="cm-hublink" to={`${hubLink(entity, cols.length === 1 ? cols[0].id : undefined)}`} data-hub-open>{t("openHub")} →</Link>
    </div>
  );
}
