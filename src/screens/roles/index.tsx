import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { ModuleLink } from "@/shell/ModuleLink";
import { api } from "@/lib/api";
import type { AdminDto, RolesDto } from "@/lib/contracts";
import { matrixNow } from "@/lib/permissions";
import { ApiScreen } from "@/components/ApiScreen";
import { ACTIONS, ALL, ROLES, getRole, permsFrom, setRole, type Action, type Role, type RoleOrAi } from "./roles";
import "./style.css";

function Roles({ dto, adm }: { dto: RolesDto; adm: AdminDto }) {
  // The rights come from the shared matrix (#115) with the super administrator's changes applied; the seed's copy
  // (dto.data.perms) is the same matrix before any change.
  const saved = adm.state?.decisions as Record<string, unknown> | undefined;
  const PERMS = saved ? permsFrom(matrixNow(saved)) : dto.data.perms;
  const { t } = useTranslation("roles");
  const { locale } = useTx();
  const [cur, setCur] = useState<Role>(getRole);
  const money = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

  const pick = (r: Role) => { setRole(r); setCur(r); };
  const cell = (r: RoleOrAi, a: Action) => {
    const p = PERMS[r][a];
    if (a !== "approve") return { ok: !!p, text: t(p ? "yes" : "no") };
    if (p === null || p === Infinity) return { ok: true, text: t("unlimited") };
    if (!p) return { ok: false, text: t("no") };
    return { ok: true, text: t("upTo", { limit: money(p) }), sub: t("second") };
  };
  const yn = (c: { ok: boolean; text: string; sub?: string }) => (
    <>
      <span className={`yn ${c.ok ? "y" : "n"}`}><span aria-hidden="true">{c.ok ? "✓" : "✕"}</span>{c.text}</span>
      {c.sub && <small>{c.sub}</small>}
    </>
  );
  const rowClass = (r: RoleOrAi) => [r === cur ? "cur" : "", r === "ai" ? "ai" : ""].filter(Boolean).join(" ");

  return (
    <>
      <main className="roles">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <div className="role-bar">
          <span className="role-lbl">{t("tryAs")}</span>
          <div className="role-btns" role="group" aria-label={t("tryAs")}>
            {ROLES.map((r) => (
              <button key={r} type="button" aria-pressed={r === cur} className={r === cur ? "on" : ""} onClick={() => pick(r)}>{t(`names.${r}`)}</button>
            ))}
          </div>
        </div>
        <p className="muted small">{t("note")}</p>
        <p className="muted small" data-from-matrix>{t("fromMatrix")} <ModuleLink slug="admin" hash="#step-6">{t("openMatrix")}</ModuleLink></p>
        <details className="panel">
          <summary>{t("helpSum")}</summary>
          <div className="panel-body">
            <ul>{(t("help", { returnObjects: true }) as string[]).map((h) => <li key={h}>{h}</li>)}</ul>
            <ModuleLink slug="supplier-invoices" hash="#step-4">{t("open")}</ModuleLink><br />
            <ModuleLink slug="bank-reconciliation" hash="#step-4">{t("open2")}</ModuleLink>
          </div>
        </details>
        <div className="card">
          <h2>{t("matrixTitle")}</h2>
          <table className="matrix-t">
            <thead><tr><th>{t("role")}</th>{ACTIONS.map((a) => <th key={a}>{t(`acts.${a}`)}</th>)}</tr></thead>
            <tbody>
              {ALL.map((r) => (
                <tr key={r} className={rowClass(r)}>
                  <th scope="row">{t(`names.${r}`)}<small>{t(`desc.${r}`)}</small></th>
                  {ACTIONS.map((a) => <td key={a}>{yn(cell(r, a))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="cards">
            {ALL.map((r) => (
              <article key={r} className={`rcard ${rowClass(r)}`}>
                <h3>{t(`names.${r}`)}</h3>
                <p>{t(`desc.${r}`)}</p>
                <dl>{ACTIONS.map((a) => <div key={a} className="contents"><dt>{t(`acts.${a}`)}</dt><dd>{yn(cell(r, a))}</dd></div>)}</dl>
              </article>
            ))}
          </div>
          <ResponsibleAiNote small>{t("aiNote")}</ResponsibleAiNote>
        </div>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

export default function RolesScreen() {
  return <ApiScreen load={() => Promise.all([api.roles.get(), api.admin.get()])}>{([dto, adm]) => <Roles dto={dto} adm={adm} />}</ApiScreen>;
}
