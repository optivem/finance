import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

interface HelpText {
  title: string; lead: string; open: string; back: string; stepsTitle: string; go: string;
  steps: { t: string; d: string }[]; cheatTitle: string; cheat: string[]; faqTitle: string; faq: { q: string; a: string }[]; print: string;
}

/** How to use this demo: four steps, a one-page cheat sheet that prints alone, and common questions. */
export function Help() {
  const { t } = useTranslation("bank-reconciliation");
  const L = t("help", { returnObjects: true }) as HelpText;
  const print = () => {
    document.body.classList.add("print-cheat");
    window.print();
    document.body.classList.remove("print-cheat");
  };
  return (
    <>
      <main className="br-help">
        <p className="helpbar"><Link className="helplink" id="backTop" to="/bank-reconciliation/">{L.back}</Link></p>
        <h1 className="help-title">{L.title}</h1>
        <p className="lead">{L.lead}</p>
        <div className="card noprint">
          <h2 className="as-h3">{L.stepsTitle}</h2>
          <ol className="help-steps">
            {L.steps.map((s, i) => (
              <li key={i}><strong>{s.t}</strong><p>{s.d} <Link to={{ pathname: "/bank-reconciliation/", hash: `#step-${i + 1}` }}>{L.go} {i + 1} →</Link></p></li>
            ))}
          </ol>
        </div>
        <div className="card" id="cheatCard">
          <h2 className="as-h3">{L.cheatTitle}</h2>
          <ul className="cheat">{L.cheat.map((c) => <li key={c}>{c}</li>)}</ul>
          <Button className="printbtn noprint" onClick={print}>{L.print}</Button>
        </div>
        <div className="card noprint">
          <h2 className="as-h3">{L.faqTitle}</h2>
          {L.faq.map((q) => <details className="faq" key={q.q}><summary>{q.q}</summary><p>{q.a}</p></details>)}
        </div>
        <div className="actions noprint"><Link className="btnlink" to="/bank-reconciliation/">{L.open}</Link></div>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
