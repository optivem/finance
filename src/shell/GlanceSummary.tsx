import { useTranslation } from "react-i18next";
import { AREAS, MODULES } from "@/registry/modules";
import { ModuleLink } from "./ModuleLink";

// "At a glance": the first page of the topics panel. One screen with every process, module, benefit and AI rule.
interface Mod { does: string; ai: string; gain: string }
interface Summary {
  title: string; intro: string; hProcesses: string; processes: Record<string, string>;
  lDoes: string; lAi: string; lGain: string; modules: Record<string, Mod>;
  hWhy: string; why: string[]; hAi: string; aiPoints: string[]; hNumbers: string; numbers: string[];
}

export function GlanceSummary({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("topics");
  const { t: tc } = useTranslation();
  const s = t("summary", { returnObjects: true }) as Summary;
  return (
    <>
      <h3>{s.title}</h3>
      <p className="tp-intro">{s.intro}</p>
      <section>
        <h4>{s.hProcesses}</h4>
        {AREAS.map((a) => (
          <div key={a} className="tp-area">
            <h5>{tc(`areas.${a}`)}</h5>
            <p>{s.processes[a]}</p>
            <div className="tp-cards">
              {MODULES.filter((m) => m.area === a).map((m) => {
                const mod = s.modules[m.slug];
                return (
                  <div key={m.slug} className="tp-card">
                    <ModuleLink slug={m.slug} className="tp-card-title" onClick={onClose}>{tc(`modules.${m.slug}`)} →</ModuleLink>
                    <dl>
                      <dt>{s.lDoes}</dt><dd>{mod.does}</dd>
                      <dt>{s.lAi}</dt><dd>{mod.ai}</dd>
                      <dt>{s.lGain}</dt><dd>{mod.gain}</dd>
                    </dl>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <section><h4>{s.hWhy}</h4><ul>{s.why.map((p, i) => <li key={i}>{p}</li>)}</ul></section>
      <section><h4>{s.hAi}</h4><ul>{s.aiPoints.map((p, i) => <li key={i}>{p}</li>)}</ul></section>
      <section><h4>{s.hNumbers}</h4><ul>{s.numbers.map((p, i) => <li key={i}>{p}</li>)}</ul></section>
    </>
  );
}
