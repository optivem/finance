import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { api } from "@/lib/api";
import { IntegrationsDiagram } from "./IntegrationsDiagram";
import { Limitations } from "./Limitations";
import "./style.css";
import "./limitations.css";

/** Integrations (#81): how the demo plugs into what a client already runs, and (#100) what each system cannot do and how we cope. */
export default function Integrations() {
  const { t } = useTranslation("integrations");
  return (
    <>
      <main className="integrations">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <div className="card"><IntegrationsDiagram idBase="ig-page" /></div>
        <ApiScreen load={api.admin.get}>{(adm) => <Limitations adm={adm} />}</ApiScreen>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
