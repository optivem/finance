import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { actingWho, landingOf, useSession } from "@/lib/session";
import { DemoNotice } from "@/shell/DemoNotice";
import { TourButton } from "@/shell/Tour";
import { StartScreen } from "@/screens/start";
import { CLIENTS } from "@/lib/clients";
import { AREAS, MODULES } from "@/registry/modules";
import { ClientStrip } from "@/shell/ClientStrip";
import { clientLink } from "@/lib/clientChoice";
import { ModuleLink } from "@/shell/ModuleLink";
import { KpiTiles } from "@/module-template/KpiTiles";
import { AgencyImpact } from "./AgencyImpact";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { IntegrationsInfo } from "./IntegrationsInfo";
import { DEADLINE, PORTFOLIO, TODAY } from "./data";
import { useFormat } from "@/lib/format";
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
  const topics = useTranslation("topics").t;
  const f = useFormat();
  // Tiles lead with money (#130): whole RSD with the unit shown. Overdue receivables need a look when any client has some (#136).
  const sum = (k: "cash" | "overdue" | "vat") => CLIENTS.reduce((s, c) => s + PORTFOLIO[c.id][k], 0);
  const lateClients = CLIENTS.filter((c) => PORTFOLIO[c.id].overdue > 0).length;
  const rsd = (n: number) => f.money(n, undefined, { whole: true });
  return (
    <>
      <main>
        <header className="page-head home-title">
          <div className="page-head-text"><h1 className="page-title">{t("title")}</h1><p className="lead">{t("lead")}</p></div>
          <div className="page-head-actions"><TourButton /><IntegrationsInfo /></div>
        </header>
        <DemoNotice />
        <KpiTiles items={[
          { label: t("cash"), value: rsd(sum("cash")), unit: t("rsd") },
          { label: t("overdue", { n: lateClients }), value: rsd(sum("overdue")), unit: t("rsd"), state: { done: 0, total: 0, attention: lateClients } },
          { label: t("vatDue", { date: f.date(DEADLINE) }), value: rsd(sum("vat")), unit: t("rsd") },
          { label: t("daysLeft"), value: f.int(daysLeft(TODAY, DEADLINE)) },
          { label: t("clients"), value: f.int(CLIENTS.length) },
        ]} />
        <NeedsAttention />
        <div className="card"><h2 className="as-h3">{common("strip.title")}</h2><ClientStrip linkTo={(id) => clientLink("/month-end-close/", id, "#step-2")} /></div>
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
