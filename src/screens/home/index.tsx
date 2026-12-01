import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { FIRM_NAME, actingWho, landingOf, useSession } from "@/lib/session";
import { DemoNotice } from "@/shell/DemoNotice";
import { TourButton } from "@/shell/Tour";
import { whoParts } from "@/shell/SessionChip";
import { StartScreen } from "@/screens/start";
import { CLIENTS } from "@/lib/clients";
import { AREAS, MODULES } from "@/registry/modules";
import { ClientStrip } from "@/shell/ClientStrip";
import { ModuleLink } from "@/shell/ModuleLink";
import { KpiTiles } from "@/module-template/KpiTiles";
import { AgencyImpact } from "./AgencyImpact";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { IntegrationsInfo } from "./IntegrationsInfo";
import { DEADLINE, TODAY } from "./data";
import { daysLeft } from "./logic";
import "./style.css";

/** "/": the start screen until somebody signs in (#88); a client goes to their own page; the firm sees today's home. */
export default function Home() {
  const who = actingWho(useSession());
  if (!who) return <StartScreen />;
  if (who.side === "client") return <Navigate to={landingOf(who)} replace />;
  return <FirmHome />;
}

function FirmHome() {
  const { t } = useTranslation("home");
  const common = useTranslation().t;
  const { tx } = useTx();
  const who = actingWho(useSession())!;
  const p = whoParts(who, common, tx);
  const topics = useTranslation("topics").t;
  const facts: [string, string | number][] = [[t("period"), t("periodValue")], [t("deadline"), t("deadlineValue")], [t("daysLeft"), daysLeft(TODAY, DEADLINE)], [t("clients"), CLIENTS.length]];
  return (
    <>
      <main>
        <header className="page-head home-title">
          <div className="page-head-text"><h1 className="page-title">{t("title")}</h1><p className="lead">{t("lead")}</p></div>
          <div className="page-head-actions"><TourButton /><IntegrationsInfo /></div>
        </header>
        <p className="home-who" data-home-who>{t("signedIn", { name: tx(who.name), role: p.role, firm: tx(FIRM_NAME) })}</p>
        <DemoNotice />
        <KpiTiles items={facts.map(([label, value]) => ({ label, value }))} />
        <NeedsAttention />
        <div className="card"><h2 className="as-h3">{common("strip.title")}</h2><ClientStrip /></div>
        <AgencyImpact />
        <div className="card">
          <h2 className="as-h3">{t("modulesTitle")}</h2>
          <p className="lead tight">{t("modulesLead")}</p>
          {AREAS.map((a) => (
            <section key={a}>
              <h3 className="area-h">{common(`areas.${a}`)}</h3>
              <ul className="mods">
                {MODULES.filter((m) => m.area === a).map((m) => (
                  <li key={m.slug}>
                    <ModuleLink slug={m.slug}><strong>{common(`modules.${m.slug}`)}</strong><small>{topics(`items.${m.slug}.what.0`)}</small></ModuleLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
      <footer>{common("footer")}</footer>
    </>
  );
}
