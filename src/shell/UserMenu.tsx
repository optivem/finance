import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { LANGS, setLang, type Lang } from "@/i18n";
import { actingWho, signOut, useSession } from "@/lib/session";
import { whoParts } from "./SessionChip";
import { LANG_OPTIONS } from "./LangSwitch";
import { useDarkTheme } from "./ThemeToggle";
import { ResetDemoDialog } from "./ResetDemoDialog";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * Top right of the shell bar (#142). Signed in: a round avatar with the initials opens the menu with the name, role and
 * organisation, then language, theme and reset demo data, then "Sign out" (to the start screen, where the next person is
 * picked). Nobody signed in: "Sign in" and a settings button with the same language, theme and reset items.
 */
export function UserMenu() {
  const { t, i18n } = useTranslation();
  const { tx } = useTx();
  const nav = useNavigate();
  const s = useSession();
  const who = actingWho(s);
  const [open, setOpen] = useState(false);
  const [reset, setReset] = useState(false);
  const [dark, flipTheme] = useDarkTheme();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const lang = (LANGS as string[]).includes(i18n.language) ? (i18n.language as Lang) : "en";

  // Close on a click outside or on Escape (focus goes back to the avatar).
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const p = who ? whoParts(who, t, tx) : null;
  const name = who ? tx(who.name) : "";
  const label = who ? t("userMenu.open", { name }) : t("userMenu.settings");

  return (
    <div ref={root} className="um">
      {!who && <Link className="shell-signin" to="/start/" data-signin>{t("access.signIn")}</Link>}
      <button ref={button} type="button" className={who ? "um-avatar" : "um-gear"} aria-haspopup="true" aria-expanded={open} aria-controls={panelId}
        aria-label={label} title={who ? `${name} · ${p!.role} · ${p!.org}` : label} onClick={() => setOpen((o) => !o)} data-user-menu={who ? who.side : "none"}>
        <span aria-hidden="true">{who ? tx(initials(who.name)) : "⚙"}</span>
      </button>
      {open && (
        <div ref={panel} className="um-panel" id={panelId} role="group" aria-label={label} data-user-panel>
          {who && (
            <div className="um-head" data-who={who.side}>
              <span className="um-avatar um-big" aria-hidden="true">{tx(initials(who.name))}</span>
              <div><b>{name}</b><span>{p!.role}</span><span>{p!.org}</span></div>
            </div>
          )}
          <div className="um-sec" role="group" aria-label={t("shell.language")}>
            <span className="um-lbl">{t("shell.language")}</span>
            <div className="um-langs">
              {LANGS.map((l) => {
                const o = LANG_OPTIONS[l];
                return (
                  <button key={l} type="button" lang={o.lang} aria-pressed={l === lang} className={l === lang ? "on" : undefined} onClick={() => setLang(l)}>
                    {o.flag}<span>{o.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="um-sec">
            <button type="button" className="um-item" aria-pressed={dark} onClick={flipTheme}><i aria-hidden="true">{dark ? "☀" : "☾"}</i><span>{t("shell.darkTheme")}</span></button>
            <button type="button" className="um-item" onClick={() => { setOpen(false); setReset(true); }}><i aria-hidden="true">↺</i><span>{t("shell.reset")}</span></button>
          </div>
          {who && (
            <div className="um-sec">
              <button type="button" className="um-item um-out" onClick={() => { setOpen(false); signOut(); nav("/start/"); }} data-signout><i aria-hidden="true">⏻</i><span>{t("userMenu.signOut")}</span></button>
            </div>
          )}
        </div>
      )}
      <ResetDemoDialog open={reset} onOpenChange={(v) => { setReset(v); if (!v) button.current?.focus(); }} />
    </div>
  );
}
