import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AREAS, MODULES } from "@/registry/modules";
import { screenSlugs } from "@/router-data";
import { ExplainerDialog, topicForPath } from "./ExplainerDialog";
import { LangSwitch } from "./LangSwitch";
import { ModuleLink } from "./ModuleLink";
import { ResetDemoButton } from "./ResetDemoDialog";

/** App shell: sidebar by business area on wide screens, top bar + drawer on phones. */
export function Shell() {
  const { t } = useTranslation();
  const topics = useTranslation("topics").t("items", { returnObjects: true }) as Record<string, unknown>;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<string | null>(() => /^#topics\/([\w-]+)/.exec(location.hash)?.[1] ?? null); // read before the panel clears the hash
  const menuBtn = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);
  const seg = pathname.split("/").filter(Boolean)[0] ?? "";

  const toggle = useCallback((v: boolean) => {
    setOpen(v);
    if (v) requestAnimationFrame(() => side.current?.querySelector<HTMLElement>("a")?.focus());
    else menuBtn.current?.focus();
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && open) toggle(false); };
    const size = () => { if (window.innerWidth > 820) setOpen(false); };
    document.addEventListener("keydown", key);
    window.addEventListener("resize", size);
    return () => { document.removeEventListener("keydown", key); window.removeEventListener("resize", size); };
  }, [open, toggle]);
  // Deep link #topics/<id> opens the panel.
  useEffect(() => {
    const fromHash = () => { const m = /^#topics\/([\w-]+)/.exec(location.hash); if (m) setTopic(m[1]); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const brand = (
    <Link className="shell-brand" to="/"><span className="shell-logo" aria-hidden="true">€</span><span>{t("app")}</span></Link>
  );

  return (
    <div className={`shell${open ? " open" : ""}`}>
      <header className="shell-bar">
        <button ref={menuBtn} type="button" className="shell-menu" aria-controls="shellSide" aria-expanded={open} aria-label={t("shell.menu")} onClick={() => toggle(!open)}>☰</button>
        {brand}
        <button type="button" className="shell-info" aria-label={t("shell.about")} title={t("shell.about")} onClick={() => setTopic(topicForPath(pathname, Object.keys(topics)))}>
          <i aria-hidden="true">ⓘ</i><span>{t("shell.about")}</span>
        </button>
        <ResetDemoButton />
        <LangSwitch className="shell-bar-lang" />
      </header>
      <aside className="shell-side" id="shellSide" ref={side}>
        {brand}
        <LangSwitch className="shell-side-lang" />
        <nav className="shell-nav" aria-label={t("shell.modules")}>
          <NavLink className={({ isActive }) => `shell-item${isActive ? " cur" : ""}`} to="/" end>{t("shell.overview")}</NavLink>
          {AREAS.map((a) => (
            <div key={a}>
              <div className="shell-group">{t(`areas.${a}`)}</div>
              {MODULES.filter((m) => m.area === a).map((m) => {
                const here = seg === m.slug;
                const exists = screenSlugs.includes(m.slug);
                return exists
                  ? <ModuleLink key={m.slug} slug={m.slug} className={`shell-item${here ? " cur" : ""}`} aria-current={here ? "page" : undefined}>{t(`modules.${m.slug}`)}</ModuleLink>
                  : <span key={m.slug} className="shell-item" aria-disabled="true">{t(`modules.${m.slug}`)}<em className="shell-soon">{t("shell.soon")}</em></span>;
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="shell-scrim" onClick={() => setOpen(false)} />
      <div className="shell-main"><Suspense fallback={null}><Outlet /></Suspense></div>
      <ExplainerDialog topic={topic} onTopic={setTopic} onClose={() => setTopic(null)} />
    </div>
  );
}
