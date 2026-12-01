import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AREAS, MODULES } from "@/registry/modules";
import { screenSlugs } from "@/router-data";
import { ExplainerDialog, topicForPath } from "./ExplainerDialog";
import { ModuleLink } from "./ModuleLink";
import { UserMenu } from "./UserMenu";
import { useAutoUpdate } from "@/lib/autoUpdate";
import { actingWho, useSession } from "@/lib/session";
import { DemoTag } from "./DemoNotice";
import { Tour } from "./Tour";
import { ViewAsBanner } from "./SessionChip";
import { ATTENTION, useAttention } from "@/module-template/NeedsAttention";
import { formatInt } from "@/lib/format";
import { useTx } from "@/i18n/useTx";
import { adoptClientParam } from "@/lib/clientChoice";
import { ClientSwitch, PeriodChip } from "./ClientSwitch";

/** App shell: sidebar by business area on wide screens, top bar + drawer on phones. */
export function Shell() {
  const { t } = useTranslation();
  const topics = useTranslation("topics").t("items", { returnObjects: true }) as Record<string, unknown>;
  const { pathname, key: locKey } = useLocation();
  useAutoUpdate();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<string | null>(() => /^#topics\/([\w-]+)/.exec(location.hash)?.[1] ?? null); // read before the panel clears the hash
  const menuBtn = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const seg = pathname.split("/").filter(Boolean)[0] ?? "";
  const session = useSession();
  const who = actingWho(session);
  // The start screen (#88) has no sidebar: at /start/, and at / until somebody has signed in.
  const bare = seg === "start" || (seg === "" && !session);
  // A client sees only the client's pages; the firm, the admin and a visitor who has not signed in see every module.
  const clientNav = who?.side === "client" ? ["client-view", ...(who.role === "cfo" ? ["cfo-dashboard"] : [])] : null;
  // Needs-attention counts as sidebar badges (#117): the firm's queues, so not for a client (they see one company only).
  const { locale } = useTx();
  const attention = useAttention(bare || !!clientNav);
  const badge = (slug: string) => {
    const q = ATTENTION.find((x) => x.slug === slug), n = q && attention ? attention[q.key] : 0;
    return n > 0 ? <em className="shell-badge" data-badge={slug}><span aria-hidden="true">{formatInt(n, locale)}</span><span className="sr-only">{t("attention.badge", { n })}</span></em> : null;
  };

  const toggle = useCallback((v: boolean) => {
    setOpen(v);
    if (v) requestAnimationFrame(() => side.current?.querySelector<HTMLElement>("a")?.focus());
    else menuBtn.current?.focus();
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);
  // The chosen client (#128) stays in the address bar across screens; a link that names a client sets it.
  useEffect(() => { adoptClientParam(); }, [locKey]);
  // When the bar wraps, only its first row stays on screen while scrolling (#128, #138): the rows below it scroll away.
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => {
      const kids = [...el.querySelectorAll<HTMLElement>(":scope > *")].filter((k) => k.offsetHeight > 0);
      const top = Math.min(...kids.map((k) => k.offsetTop));
      const first = Math.max(...kids.filter((k) => k.offsetTop < top + 12).map((k) => k.offsetTop + k.offsetHeight));
      el.style.setProperty("--bar-tail", `${Math.max(0, el.offsetHeight - first - 6)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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
    <Link className="shell-brand" to="/"><span className="shell-logo" aria-hidden="true">€</span><span className="shell-word">{t("app")}</span></Link>
  );

  return (
    <div className={`shell${open ? " open" : ""}${bare ? " bare" : ""}`}>
      <header className="shell-bar" ref={bar}>
        <button ref={menuBtn} type="button" className="shell-menu" aria-controls="shellSide" aria-expanded={open} aria-label={t("shell.menu")} onClick={() => toggle(!open)}>☰</button>
        {brand}
        <DemoTag />
        {!bare && !clientNav && <div className="shell-ctx" data-shell-ctx><ClientSwitch /><PeriodChip /></div>}
        <button type="button" className="shell-info" aria-label={t("shell.about")} title={t("shell.about")} onClick={() => setTopic(topicForPath(pathname, Object.keys(topics)))}>
          <i aria-hidden="true">ⓘ</i><span>{t("shell.about")}</span>
        </button>
        <UserMenu />
      </header>
      <aside className="shell-side" id="shellSide" ref={side}>
        {brand}
        <nav className="shell-nav" aria-label={t("shell.modules")}>
          {!clientNav && <NavLink className={({ isActive }) => `shell-item${isActive ? " cur" : ""}`} to="/" end>{t("shell.overview")}</NavLink>}
          {!clientNav && MODULES.filter((m) => m.area === "overview").map((m) => <ModuleLink key={m.slug} slug={m.slug} className={`shell-item${seg === m.slug ? " cur" : ""}`} aria-current={seg === m.slug ? "page" : undefined}>{t(`modules.${m.slug}`)}</ModuleLink>)}
          {who?.side === "client" && who.role === "admin" && <NavLink className={({ isActive }) => `shell-item${isActive ? " cur" : ""}`} to="/client-view/company/">{t("access.myCompany")}</NavLink>}
          {session?.who.side === "admin" && <ModuleLink slug="admin" className={`shell-item${seg === "admin" ? " cur" : ""}`} aria-current={seg === "admin" ? "page" : undefined}>{t("modules.admin")}</ModuleLink>}
          {AREAS.map((a) => clientNav && !MODULES.some((m) => m.area === a && clientNav.includes(m.slug)) ? null : (
            <div key={a}>
              <div className="shell-group">{t(`areas.${a}`)}</div>
              {MODULES.filter((m) => m.area === a && (!clientNav || clientNav.includes(m.slug))).map((m) => {
                const here = seg === m.slug;
                const exists = screenSlugs.includes(m.slug);
                return exists
                  ? <ModuleLink key={m.slug} slug={m.slug} className={`shell-item${here ? " cur" : ""}`} aria-current={here ? "page" : undefined}><span>{t(`modules.${m.slug}`)}</span>{badge(m.slug)}</ModuleLink>
                  : <span key={m.slug} className="shell-item" aria-disabled="true">{t(`modules.${m.slug}`)}<em className="shell-soon">{t("shell.soon")}</em></span>;
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="shell-scrim" onClick={() => setOpen(false)} />
      <div className="shell-main"><ViewAsBanner /><Suspense fallback={null}><Outlet /></Suspense></div>
      <ExplainerDialog topic={topic} onTopic={setTopic} onClose={() => setTopic(null)} />
      <Tour />
    </div>
  );
}
