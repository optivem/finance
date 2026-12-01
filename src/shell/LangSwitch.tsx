import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LANGS, setLang, type Lang } from "@/i18n";
import { FlagDE, FlagEN, FlagFR, FlagSR } from "./Flags";

// Each language is named in itself; lang is the BCP 47 tag of that name (Serbian is shown in Cyrillic).
export const LANG_OPTIONS: Record<Lang, { code: string; name: string; lang: string; flag: React.ReactNode }> = {
  en: { code: "EN", name: "English", lang: "en", flag: <FlagEN /> },
  de: { code: "DE", name: "Deutsch", lang: "de", flag: <FlagDE /> },
  fr: { code: "FR", name: "Français", lang: "fr", flag: <FlagFR /> },
  sr: { code: "SR", name: "Српски", lang: "sr-Cyrl", flag: <FlagSR /> },
};

/** Language dropdown: the button shows the current flag and code ("DE ▾"), the menu lists every language in its own name. */
export function LangSwitch({ className = "" }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const lang = (LANGS as string[]).includes(i18n.language) ? (i18n.language as Lang) : "en";
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();
  const cur = LANG_OPTIONS[lang];

  // Close on a click outside or on Escape (focus goes back to the button).
  useEffect(() => {
    if (!open) return;
    items.current[LANGS.indexOf(lang)]?.focus();
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open, lang]);

  const pick = (l: Lang) => { setLang(l); setOpen(false); button.current?.focus(); };
  const move = (e: React.KeyboardEvent, i: number) => {
    const n = LANGS.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) { e.preventDefault(); items.current[to]?.focus(); }
    if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={root} className={`shell-lang ${className}`}>
      <button ref={button} type="button" className="shell-lang-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={menuId}
        aria-label={`${t("shell.language")}: ${cur.name}`} onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}>
        {cur.flag}<span>{cur.code}</span><span className="shell-lang-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="shell-lang-menu" role="menu" id={menuId} aria-label={t("shell.language")}>
          {LANGS.map((l, i) => {
            const o = LANG_OPTIONS[l];
            return (
              <button key={l} ref={(el) => { items.current[i] = el; }} type="button" role="menuitemradio" aria-checked={l === lang} lang={o.lang}
                className={l === lang ? "on" : undefined} onClick={() => pick(l)} onKeyDown={(e) => move(e, i)}>
                {o.flag}<span className="shell-lang-code">{o.code}</span><span>{o.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
