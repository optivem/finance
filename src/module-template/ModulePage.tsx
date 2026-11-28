import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

// The module page template. Every screen follows the same flow (overview, import, rule checks, AI suggestions,
// a person decides, audit log, CSV export), so a screen is typed data plus a list of steps rendered with these parts.

export interface StepNav { step: number; count: number; go: (n: number) => void }
const StepContext = createContext<StepNav>({ step: 0, count: 1, go: () => {} });
export const useStepNav = () => useContext(StepContext);

export interface StepDef { label: string; render: (nav: StepNav) => ReactNode }

const fromHash = () => { const m = /^#step-([1-9])$/.exec(location.hash); return m ? +m[1] - 1 : null; };

export function ModulePage({ title, steps, helpTo }: { title: string; steps: StepDef[]; helpTo?: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(() => Math.min(fromHash() ?? 0, steps.length - 1));
  const nav = useRef<HTMLElement>(null);

  const go = (n: number) => { setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useEffect(() => {
    const onHash = () => { const h = fromHash(); if (h !== null && h < steps.length) { setStep(h); window.scrollTo(0, 0); } };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [steps.length]);

  // Step tabs: edge fades while more tabs are off-screen; the active tab is kept in view (horizontal only).
  useEffect(() => {
    const el = nav.current; if (!el) return;
    const fades = () => {
      const max = el.scrollWidth - el.clientWidth;
      el.classList.toggle("fade-l", el.scrollLeft > 2);
      el.classList.toggle("fade-r", el.scrollLeft < max - 2);
    };
    const on = el.querySelector<HTMLElement>("button.on");
    if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    fades();
    el.addEventListener("scroll", fades, { passive: true });
    window.addEventListener("resize", fades);
    return () => { el.removeEventListener("scroll", fades); window.removeEventListener("resize", fades); };
  }, [step, steps.length]);

  return (
    <StepContext.Provider value={{ step, count: steps.length, go }}>
      <nav className="steps" id="steps" ref={nav} aria-label={t("shell.steps")}>
        {steps.map((s, i) => (
          <button key={i} type="button" className={i === step ? "on" : i < step ? "done" : undefined} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
            <i>{i + 1}</i>{s.label}
          </button>
        ))}
      </nav>
      <main>
        <h1 className="sr-only">{title}</h1>
        {helpTo && <p className="helpbar"><Link className="helplink" to={helpTo}>{t("template.helpLink")}</Link></p>}
        <section className="screen on" key={step}>{steps[step].render({ step, count: steps.length, go })}</section>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </StepContext.Provider>
  );
}

/** Step heading in the hero band plus its lead paragraph. */
export function StepHeading({ title, lead }: { title: string; lead: string }) {
  return <><h2 className="hero">{title}</h2><p className="lead">{lead}</p></>;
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
