import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LangSwitch } from "./LangSwitch";
import { ModuleLink } from "./ModuleLink";
import { GlanceSummary } from "./GlanceSummary";

// "About these topics": a modal with a topic menu and plain-language explainers. Text is in src/locales/topics.
interface Item { title: string; what: string[]; auto?: string[]; value?: string[] }

/** The "At a glance" summary: always the first entry of the menu, and the default outside a module. */
export const SUMMARY = "summary";
/** The glossary of key terms: second entry of the menu. Each term also shows its name in the other language. */
export const GLOSSARY = "glossary";

/** Where the "Open the demo" link of a topic goes (a module slug); topics that are not modules point at one. */
const OPEN: Record<string, string> = { overview: "automation-map", ai: "supplier-invoices" };

export function ExplainerDialog({ topic, onTopic, onClose }: { topic: string | null; onTopic: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation("topics");
  const items = t("items", { returnObjects: true }) as Record<string, Item>;
  const ids = [SUMMARY, GLOSSARY, ...Object.keys(items)];
  const cur = topic && (items[topic] || topic === GLOSSARY) ? topic : SUMMARY;
  const item = items[cur];
  const label = (id: string) => (id === SUMMARY ? t("summary.title") : id === GLOSSARY ? t("glossary.title") : items[id].title);
  const content = useRef<HTMLElement>(null);

  // The address bar carries #topics/<id> while the panel is open, like the vanilla panel.
  useEffect(() => {
    if (topic) { try { history.replaceState(null, "", `#topics/${cur}`); } catch { /* ignore */ } }
    else if (/^#topics\//.test(location.hash)) { try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ } }
  }, [topic, cur]);
  useEffect(() => { content.current?.scrollTo?.({ top: 0 }); }, [cur]);

  return (
    <Dialog open={topic !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined}>
        <div className="tp-head">
          <DialogTitle asChild><h2 id="tpTitle">{t("title")}</h2></DialogTitle>
          <div className="tp-tools">
            <LangSwitch className="tp-lang" />
            <DialogClose className="tp-close" aria-label={t("close")}>✕</DialogClose>
          </div>
        </div>
        <div className="tp-body">
          <nav className="tp-menu" aria-label={t("menu")}>
            {ids.map((id) => (
              <button key={id} type="button" className={id === cur ? "on" : undefined} aria-current={id === cur ? "true" : undefined} onClick={() => onTopic(id)}>
                {label(id)}
              </button>
            ))}
          </nav>
          <article className="tp-content" tabIndex={-1} ref={content}>
            {item ? <>
            <h3>{item.title}</h3>
            <section><h4>{t("what")}</h4>{item.what.map((p, i) => <p key={i}>{p}</p>)}</section>
            {item.auto && <section><h4>{t("auto")}</h4><ul>{item.auto.map((p, i) => <li key={i}>{p}</li>)}</ul></section>}
            {item.value && <section><h4>{t("value")}</h4>{item.value.map((p, i) => <p key={i}>{p}</p>)}</section>}
            <section><h4>{t("ai")}</h4><p>{t("aiCommon")}</p></section>
            <ModuleLink slug={OPEN[cur] ?? cur} className="tp-open" onClick={onClose}>{t("open")} →</ModuleLink>
            </> : cur === GLOSSARY ? <Glossary lang={i18n.language} /> : <GlanceSummary onClose={onClose} />}
          </article>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface Term { term: string; def: string }

/** Key terms with a one-line definition; the name in the other language sits beside each term. */
function Glossary({ lang }: { lang: string }) {
  const { t, i18n } = useTranslation("topics");
  const other = i18n.getFixedT(lang === "sr" ? "en" : "sr", "topics");
  const terms = t("glossary.terms", { returnObjects: true }) as Record<string, Term>;
  const otherTerms = other("glossary.terms", { returnObjects: true }) as Record<string, Term>;
  return <>
    <h3>{t("glossary.title")}</h3>
    <p>{t("glossary.intro")}</p>
    <dl className="tp-gloss">
      {Object.entries(terms).map(([id, x]) => {
        const alt = otherTerms[id]?.term;
        return <div key={id}>
          <dt><b>{x.term}</b>{alt && alt !== x.term && <span lang={lang === "sr" ? "en" : "sr-Cyrl"}>{alt}</span>}</dt>
          <dd>{x.def}</dd>
        </div>;
      })}
    </dl>
  </>;
}

export const topicForPath = (pathname: string, ids: string[]) => {
  const seg = pathname.split("/").filter(Boolean)[0] ?? "";
  return ids.includes(seg) ? seg : SUMMARY;
};
