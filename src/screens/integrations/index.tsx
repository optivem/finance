import { useTranslation } from "react-i18next";
import { IntegrationsDiagram } from "./IntegrationsDiagram";

/** Integrations (#81): how the demo plugs into what a client already runs. Static content, no API data. */
export default function Integrations() {
  const { t } = useTranslation("integrations");
  return (
    <>
      <main className="integrations">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <div className="card"><IntegrationsDiagram idBase="ig-page" /></div>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
