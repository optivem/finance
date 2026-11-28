import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

interface HelpText {
  title: string; lead: string; open: string; backLink: string; stepsTitle: string; steps: [string, string][];
  cheatTitle: string; print: string; cheat: [string, string][]; faqTitle: string; faq: [string, string][];
}

/** How to use this demo: steps that open the matching screen, a one-page cheat sheet that prints alone, and common questions. */
export function Help() {
  const { t } = useTranslation("vat-readiness");
  const L = t("help", { returnObjects: true }) as HelpText;
  const print = () => {
    document.body.classList.add("print-cheat");
    window.print();
    document.body.classList.remove("print-cheat");
  };
  return (
    <>
      <main className="vr-help">
        <p className="helpbar noprint"><Link className="helplink" to="/vat-readiness/">{L.backLink}</Link></p>
        <h1 className="vr-help-title">{L.title}</h1>
        <p className="lead">{L.lead}</p>
        <section className="card noprint" aria-labelledby="hSteps">
          <h2 className="as-h3" id="hSteps">{L.stepsTitle}</h2>
          <ol className="vh-steps">
            {L.steps.map(([title, d], i) => (
              <li key={i}>
                <div><b>{title}</b><p>{d}</p></div>
                <Link className="vh-go" to={{ pathname: "/vat-readiness/", hash: `#step-${Math.min(i + 1, 5)}` }}>{L.open} →</Link>
              </li>
            ))}
          </ol>
        </section>
        <section className="card" id="cheatCard" aria-labelledby="hCheat">
          <div className="vh-cheat-head">
            <h2 className="as-h3" id="hCheat">{L.cheatTitle}</h2>
            <Button className="noprint" onClick={print}>{L.print}</Button>
          </div>
          <dl className="vh-cheat-list">{L.cheat.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
        <section className="card noprint" aria-labelledby="hFaq">
          <h2 className="as-h3" id="hFaq">{L.faqTitle}</h2>
          {L.faq.map(([q, a]) => <details className="vh-faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
