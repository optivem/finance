import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { LANGS, setLang, type Lang } from "@/i18n";
import { clientById } from "@/lib/clients";
import {
  ADMIN_PERSON, CLIENT_PEOPLE, CLIENT_ROLES, COMPANIES, FIRM_NAME, FIRM_PEOPLE, FIRM_ROLES, actingWho, landingOf, switchPerson, useSession,
  type CompanyId, type Who,
} from "@/lib/session";
import { whoParts } from "./SessionChip";
import { LANG_OPTIONS } from "./LangSwitch";
import { useDarkTheme } from "./ThemeToggle";
import { ResetDemoDialog } from "./ResetDemoDialog";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const keyOf = (w: Who) => (w.side === "admin" ? "admin" : w.side === "firm" ? `firm-${w.role}` : `client-${w.company}-${w.role}`);

/** Everybody a visitor can switch to (#145), grouped: the firm, each client company, the administrator. */
const GROUPS: { id: string; people: Who[] }[] = [
  { id: "firm", people: FIRM_ROLES.map((role) => ({ side: "firm", role, name: FIRM_PEOPLE[role] })) },
  ...COMPANIES.map((company) => ({ id: company, people: CLIENT_ROLES.map((role): Who => ({ side: "client", role, company, name: CLIENT_PEOPLE[company][role] })) })),
  { id: "admin", people: [{ side: "admin", name: ADMIN_PERSON }] },
];

/**
 * Top right of the shell bar (#142, #145). A round avatar with the initials (from 900px also "name · role") opens the menu:
 * the name, role and organisation, "Switch person" (one tap to anyone, grouped), then language, theme and reset demo data.
 * There is always somebody signed in (the default person), so there is no "Sign out".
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
    (panel.current?.querySelector<HTMLElement>("[aria-current=true]") ?? panel.current?.querySelector<HTMLElement>("button"))?.focus();
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const p = who ? whoParts(who, t, tx) : null;
  const name = who ? tx(who.name) : "";
  const label = who ? t("userMenu.open", { name }) : t("userMenu.settings");
  const current = s ? keyOf(s.who) : null;
  const pick = (w: Who) => { setOpen(false); switchPerson(w); nav(landingOf(w)); };
  const groupName = (id: string) => (id === "firm" ? tx(FIRM_NAME) : id === "admin" ? t("userMenu.adminGroup") : tx(clientById(id as CompanyId).name));

  return (
    <div ref={root} className="um">
      {!who && <Link className="shell-signin" to="/start/" data-signin>{t("access.signIn")}</Link>}
      <button ref={button} type="button" className={who ? "um-btn" : "um-gear"} aria-haspopup="true" aria-expanded={open} aria-controls={panelId}
        aria-label={label} title={who ? `${name} · ${p!.role} · ${p!.org}` : label} onClick={() => setOpen((o) => !o)} data-user-menu={who ? who.side : "none"}>
        {who ? (
          <>
            <span className="um-avatar" aria-hidden="true">{tx(initials(who.name))}</span>
            <span className="um-who" aria-hidden="true" data-user-chip>{name} · {p!.role}</span>
          </>
        ) : <span aria-hidden="true">⚙</span>}
      </button>
      {open && (
        <div ref={panel} className="um-panel" id={panelId} role="group" aria-label={label} data-user-panel>
          {who && (
            <div className="um-head" data-who={who.side}>
              <span className="um-avatar um-big" aria-hidden="true">{tx(initials(who.name))}</span>
              <div><b>{name}</b><span>{p!.role}</span><span>{p!.org}</span></div>
            </div>
          )}
          <div className="um-sec um-switch" role="group" aria-labelledby={`${panelId}-sw`}>
            <span className="um-lbl" id={`${panelId}-sw`}>{t("userMenu.switchPerson")}</span>
            <div className="um-people" data-switch-list>
              {GROUPS.map((g) => (
                <div key={g.id} role="group" aria-label={groupName(g.id)}>
                  <span className="um-grp" aria-hidden="true">{groupName(g.id)}</span>
                  {g.people.map((w) => {
                    const k = keyOf(w), on = k === current;
                    return (
                      <button key={k} type="button" className={`um-item um-person${on ? " on" : ""}`} aria-current={on ? "true" : undefined} onClick={() => pick(w)} data-switch={k}>
                        <span className="um-avatar um-small" aria-hidden="true">{tx(initials(w.name))}</span>
                        <span className="um-pn"><b>{tx(w.name)}</b><small>{whoParts(w, t, tx).role}</small></span>
                        {on && <i aria-hidden="true">✓</i>}
                        {on && <span className="sr-only">{t("userMenu.current")}</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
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
        </div>
      )}
      <ResetDemoDialog open={reset} onOpenChange={(v) => { setReset(v); if (!v) button.current?.focus(); }} />
    </div>
  );
}
