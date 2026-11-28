import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

interface HelpText {
  title: string; lead: string; openStep: string; back: string; stepsTitle: string; steps: { t: string; d: string }[];
  cheatTitle: string; cheat: [string, string][]; faqTitle: string; faq: { q: string; a: string }[]; print: string;
}

/** Demo screen (1-5) each help step opens. */
const DEEP = [1, 2, 3, 4, 5, 5];

/** How to use this demo: six steps that link to the matching screen, a one-page cheat sheet that prints alone, and common questions. */
export function Help() {
  const { t } = useTranslation("supplier-invoices");
  const H = t("help", { returnObjects: true }) as HelpText;
  return (
    <>
      <main className="si-help">
        <Link className="back noprint" to="/supplier-invoices/">{H.back}</Link>
        <h1>{H.title}</h1>
        <p className="lead noprint">{H.lead}</p>
        <section className="noprint">
          <h2>{H.stepsTitle}</h2>
          <ol className="hsteps">
            {H.steps.map((s, i) => (
              <li key={i}><strong>{s.t}</strong><p>{s.d}</p><Link to={{ pathname: "/supplier-invoices/", hash: `#step-${DEEP[i]}` }}>{H.openStep} →</Link></li>
            ))}
          </ol>
        </section>
        <section className="cheat">
          <h2>{H.cheatTitle}</h2>
          <dl>{H.cheat.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <Button className="print noprint" onClick={() => window.print()}>{H.print}</Button>
        </section>
        <section className="noprint">
          <h2>{H.faqTitle}</h2>
          {H.faq.map((f) => <details className="faq" key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
