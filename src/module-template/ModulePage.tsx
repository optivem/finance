import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

// The module page template. Every screen follows the same flow (overview, import, rule checks, AI suggestions,
// a person decides, audit log, CSV export), so a screen is typed data plus a list of steps rendered with these parts.

export interface StepNav { step: number; count: number; go: (n: number) => void; labels?: string[] }
const StepContext = createContext<StepNav>({ step: 0, count: 1, go: () => {} });
export const useStepNav = () => useContext(StepContext);

export interface StepDef { label: string; render: (nav: StepNav) => ReactNode }

const fromHash = () => { const m = /^#step-([1-9])$/.exec(location.hash); return m ? +m[1] - 1 : null; };

export function ModulePage({ title, steps, helpTo }: { title: string; steps: StepDef[]; helpTo?: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(() => Math.min(fromHash() ?? 0, steps.length - 1));

  const labels = steps.map((s) => s.label);
  const go = (n: number) => { setStep(n); history.replaceState(history.state, "", `${location.pathname}${location.search}#step-${n + 1}`); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useEffect(() => {
    const onHash = () => { const h = fromHash(); if (h !== null && h < steps.length) { setStep(h); window.scrollTo(0, 0); } };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [steps.length]);

  return (
    <StepContext.Provider value={{ step, count: steps.length, go, labels }}>
      {/* #79 item 9: a thin segmented progress line with "Step 4 of 6 · Match"; every segment stays a button. */}
      <nav className="steps" id="steps" aria-label={t("shell.steps")}>
        {/* #138: "How to use this demo" sits on the step line, so the step's own content starts higher. */}
        <div className="steps-top">
          <p className="steps-now" aria-live="polite">{t("template.stepOf", { n: step + 1, count: steps.length })} · <b>{steps[step].label}</b></p>
          {helpTo && <p className="helpbar"><Link className="helplink" to={helpTo}>{t("template.helpLink")}</Link></p>}
        </div>
        <ol>
          {steps.map((s, i) => (
            <li key={i}>
              <button type="button" className={i === step ? "on" : i < step ? "done" : undefined} aria-current={i === step ? "step" : undefined} title={s.label} onClick={() => go(i)}>
                <span><i>{i + 1}</i><span className="steps-label"> {s.label}</span></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <main>
        <h1 className="sr-only">{title}</h1>
        <section className="screen on" key={step}>{steps[step].render({ step, count: steps.length, go, labels })}</section>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </StepContext.Provider>
  );
}

/** Page header of a step (#79 item 1): title, lead below it, optional actions on the right (below on phones). */
export function StepHeading({ title, lead, actions }: { title: string; lead: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-head-text"><h2 className="hero">{title}</h2><p className="lead">{lead}</p></div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}

/** Back / Next buttons at the bottom of a step; `extra` replaces Next (for example the CSV export on the last step). */
export function StepActions({ extra }: { extra?: ReactNode }) {
  const { t } = useTranslation();
  const { step, count, go } = useStepNav();
  return (
    <div className="actions">
      {step > 0 && <Button onClick={() => go(step - 1)}>{t("template.back")}</Button>}
      {extra ?? (step < count - 1 && <Button variant="primary" onClick={() => go(step + 1)}>{t("template.next")}</Button>)}
    </div>
  );
}

/** Card with a heading and a primary action beside it (below it on phones). */
export function CardTop({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="card-top"><h3>{title}</h3>{action}</div>;
}
