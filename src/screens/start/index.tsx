import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import {
  ADMIN_PERSON, CLIENT_PEOPLE, CLIENT_ROLES, COMPANIES, FIRM_PEOPLE, FIRM_ROLES, actingWho, landingOf, signIn, useSession,
  type CompanyId, type Who,
} from "@/lib/session";
import { MODULES, matrixNow, permRoleOf, useAdminDecisions, visibleModules } from "@/lib/permissions";
import { brandOf, brandStyle } from "@/lib/brand";
import { DemoNotice } from "@/shell/DemoNotice";
import { TourButton } from "@/shell/Tour";
import { useWhoText } from "@/shell/SessionChip";
import { Intro } from "./Intro";
import "./style.css";

type Card = "firm" | "client" | "admin";

/**
 * "Sign in as" (#88, #89): the accounting firm (four roles), a client (company, then person) or the super administrator.
 * Simulated: no password, no e-mail, made-up people. The choice is kept like the language; each choice lands on its own page.
 */
export function StartScreen() {
  const { t } = useTranslation("start");
  const common = useTranslation().t;
  const { tx } = useTx();
  const nav = useNavigate();
  const session = useSession();
  const whoText = useWhoText();
  const now = actingWho(session);
  const [open, setOpen] = useState<Card | null>(null);
  const [company, setCompany] = useState<CompanyId>(now?.side === "client" ? now.company : "c1");
  // The roles offered and what each may see come from the shared roles and rights (#115), with the admin's changes.
  const adminDecs = useAdminDecisions();
  const matrix = matrixNow(adminDecs);
  // The firm's own brand (#113) on the client choice: monogram, accent and the portal address the clients see.
  const brand = brandOf(adminDecs);

  const go = (w: Who) => { signIn(w); nav(landingOf(w)); };
  const head = (c: Card, title: string, sub: string, logo: string) => (
    <button type="button" className="st-head" aria-expanded={open === c} aria-controls={`st-${c}`} onClick={() => setOpen(open === c ? null : c)} data-card={c}>
      <span className={`st-logo st-${c}-logo`} aria-hidden="true">{logo}</span>
      <span className="st-txt"><strong>{title}</strong><small>{sub}</small></span>
      <span className="st-caret" aria-hidden="true">{open === c ? "▴" : "▾"}</span>
    </button>
  );
  const person = (w: Who, role: string, hint: string, key: string) => (
    <li key={key}>
      <button type="button" className="st-person" onClick={() => go(w)} data-person={key}>
        <strong>{tx(w.name)}</strong><small>{role} · {hint}</small>
        <small className="st-areas" data-areas={visibleModules(matrix, permRoleOf(w)).length}>{t("areas", { count: visibleModules(matrix, permRoleOf(w)).length, total: MODULES.length })}</small>
      </button>
    </li>
  );

  return (
    <>
      <main className="st">
        <h1 className="page-title">{t("title")}</h1>
        <p className="lead st-lead">{t("lead")}</p>
        <p className="st-note st-top-note">{t("noLogin")}</p>
        <p className="st-tour"><TourButton /> <span className="muted small">{common("tour.takeHint")}</span></p>
        {now && (
          <p className="st-now" data-now>
            {t("current", { who: whoText(now) })} <button type="button" className="st-cont" onClick={() => nav(landingOf(now))}>{t("continue")}</button>
          </p>
        )}
        <Intro onTry={() => { setOpen("firm"); requestAnimationFrame(() => document.querySelector(".st-cards")?.scrollIntoView({ block: "start" })); }} />
        <div className="st-cards">
          <section className={`st-card${open === "firm" ? " on" : ""}`} aria-label={t("firm.title")}>
            {head("firm", t("firm.title"), t("firm.sub", { firm: tx(brand.name) }), brand.monogram)}
            {open === "firm" && (
              <div className="st-panel" id="st-firm">
                <p className="st-q">{t("firm.pick")}</p>
                <ul className="st-people">
                  {FIRM_ROLES.map((r) => person({ side: "firm", role: r, name: FIRM_PEOPLE[r] }, common(`access.firmRole.${r}`), t(`hint.firm.${r}`), `firm-${r}`))}
                </ul>
                <p className="st-note">{t("noLogin")}</p>
              </div>
            )}
          </section>
          <section className={`st-card st-branded${open === "client" ? " on" : ""}`} aria-label={t("client.title")} style={brandStyle(brand)} data-brand={brand.accent}>
            {head("client", t("client.title"), t("client.sub"), brand.monogram)}
            {open === "client" && (
              <div className="st-panel" id="st-client">
                <p className="st-portal small" data-brand-portal>{t("client.portal", { firm: tx(brand.name) })} · <span translate="no">{brand.domain}</span></p>
                <p className="st-q" id="st-co-l">{t("client.company")}</p>
                <div className="st-cos" role="group" aria-labelledby="st-co-l">
                  {COMPANIES.map((c) => (
                    <button key={c} type="button" aria-pressed={company === c} className={company === c ? "on" : ""} onClick={() => setCompany(c)} data-company={c}>
                      <span className="st-ini" aria-hidden="true">{clientById(c).name[0]}</span>{tx(clientById(c).name)}
                    </button>
                  ))}
                </div>
                <p className="st-q">{t("client.person", { company: tx(clientById(company).name) })}</p>
                <ul className="st-people">
                  {CLIENT_ROLES.map((r) => person({ side: "client", role: r, company, name: CLIENT_PEOPLE[company][r] }, t(`client.role.${r}`), t(`hint.client.${r}`), `client-${r}`))}
                </ul>
                <p className="st-note">{t("noLogin")}</p>
              </div>
            )}
          </section>
          <section className={`st-card${open === "admin" ? " on" : ""}`} aria-label={t("admin.title")}>
            {head("admin", t("admin.title"), t("admin.sub"), "⚙")}
            {open === "admin" && (
              <div className="st-panel" id="st-admin">
                <ul className="st-people">{person({ side: "admin", name: ADMIN_PERSON }, common("access.admin"), t("hint.admin"), "admin")}</ul>
                <p className="st-note">{t("noLogin")}</p>
              </div>
            )}
          </section>
        </div>
        {/* The notice follows the choices so all three fit on a phone screen without scrolling (#88); it is never hidden (#114). */}
        <div className="st-notice" data-tour="demo-notice"><DemoNotice /></div>
        <p className="muted small st-deep">{t("deepLinks")}</p>
      </main>
      <footer>{common("footer")}</footer>
    </>
  );
}

export default StartScreen;
