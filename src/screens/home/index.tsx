import { useTranslation } from "react-i18next";
import { CLIENTS } from "@/lib/clients";
import { AREAS, MODULES } from "@/registry/modules";
import { ClientStrip } from "@/shell/ClientStrip";
import { ModuleLink } from "@/shell/ModuleLink";
import { AgencyImpact } from "./AgencyImpact";
import { IntegrationsInfo } from "./IntegrationsInfo";
import { DAYS_LEFT } from "./data";
import "./style.css";

export default function Home() {
  const { t } = useTranslation("home");
  const common = useTranslation().t;
  const topics = useTranslation("topics").t;
  const facts: [string, string | number][] = [[t("period"), t("periodValue")], [t("deadline"), t("deadlineValue")], [t("daysLeft"), DAYS_LEFT], [t("clients"), CLIENTS.length]];
  return (
    <>
      <main>
        <div className="home-title"><h1 className="page-title">{t("title")}</h1><IntegrationsInfo /></div>
        <p className="lead">{t("lead")}</p>
        <div className="facts">{facts.map(([k, v]) => <div className="fact" key={k}><b>{v}</b><small>{k}</small></div>)}</div>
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
