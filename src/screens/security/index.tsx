import { useTranslation } from "react-i18next";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ModuleLink } from "@/shell/ModuleLink";
import "./style.css";

// Security and data (#107): a static page. It describes how the product is designed, not what the demo does: the demo
// keeps its data in this browser. No API data, so nothing here can drift from a screen's numbers.

const SECTIONS = [
  { id: "data", glyph: "▤", links: [] },
  { id: "access", glyph: "◉", links: [{ slug: "roles", k: "roles" }, { slug: "admin", k: "admin" }] },
  { id: "vault", glyph: "⚿", links: [{ slug: "connectors", k: "connectors" }] },
  { id: "audit", glyph: "☰", links: [] },
  { id: "ai", glyph: "✦", links: [{ slug: "roles", k: "roles" }] },
  { id: "privacy", glyph: "§", links: [] },
] as const;

// Invented vault entries, shown only to explain the "set / missing" status that the Connections screen uses.
const VAULT = [{ id: "erp", set: true }, { id: "bank", set: true }, { id: "payroll", set: false }] as const;

export default function SecurityScreen() {
  const { t } = useTranslation("security");
  const list = (k: string) => t(k, { returnObjects: true }) as string[];
  return (
    <>
      <main className="sec">
        <h1>{t("title")}</h1>
        <p className="lead">{t("lead")}</p>
        <aside className="sec-mark" data-design-note aria-labelledby="sec-mark-t">
          <b id="sec-mark-t" className="sec-tag">{t("markTag")}</b>
          <p>{t("mark")}</p>
        </aside>
        <nav className="sec-toc" aria-label={t("tocLabel")}>
          {SECTIONS.map((s) => <a key={s.id} href={`#sec-${s.id}`}>{t(`${s.id}.title`)}</a>)}
        </nav>
        {SECTIONS.map((s) => (
          <section key={s.id} id={`sec-${s.id}`} className="card sec-card" aria-labelledby={`sec-${s.id}-h`}>
            <h2 id={`sec-${s.id}-h`}><span className="sec-glyph" aria-hidden="true">{s.glyph}</span>{t(`${s.id}.title`)}</h2>
            <p className="sec-intro">{t(`${s.id}.intro`)}</p>
            <ul className="sec-points">{list(`${s.id}.points`).map((p) => <li key={p}>{p}</li>)}</ul>
            {s.id === "vault" && (
              <div className="sec-vault" aria-label={t("vault.exampleLabel")}>
                {VAULT.map((v) => (
                  <div key={v.id} className="sec-vrow">
                    <span>{t(`vault.sys.${v.id}`)}</span>
                    <span className={`sec-chip ${v.set ? "set" : "missing"}`}><span aria-hidden="true">{v.set ? "✓" : "!"}</span>{t(v.set ? "vault.set" : "vault.missing")}</span>
                  </div>
                ))}
                <small className="muted">{t("vault.exampleNote")}</small>
              </div>
            )}
            {s.id === "ai" && <ResponsibleAiNote small>{t("ai.note")}</ResponsibleAiNote>}
            {s.id === "privacy" && <p className="sec-disclaimer" data-not-advice>{t("privacy.disclaimer")}</p>}
            {s.links.length > 0 && (
              <p className="sec-links">
                {s.links.map((l) => <ModuleLink key={l.slug} slug={l.slug}>{t(`links.${l.k}`)} →</ModuleLink>)}
              </p>
            )}
          </section>
        ))}
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}
