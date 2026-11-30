import { useTranslation } from "react-i18next";
import { setLang, type Lang } from "@/i18n";
import { FlagDE, FlagEN, FlagFR, FlagSR } from "./Flags";

/** Language switch: visible label "EN | DE | FR | SR", accessible names in each language ("DE Deutsch", "SR Српски"). */
export function LangSwitch({ className = "" }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const btn = (code: Lang, label: string, aria: string, htmlLang: string, flag: React.ReactNode) => (
    <button type="button" lang={htmlLang} aria-label={aria} aria-pressed={lang === code} className={lang === code ? "on" : undefined} onClick={() => setLang(code)}>
      {flag}<span>{label}</span>
    </button>
  );
  return (
    <div className={`shell-lang ${className}`} role="group" aria-label={t("shell.language")}>
      {btn("en", "EN", "EN English", "en", <FlagEN />)}
      {btn("de", "DE", "DE Deutsch", "de", <FlagDE />)}
      {btn("fr", "FR", "FR Français", "fr", <FlagFR />)}
      {btn("sr", "SR", "SR Српски", "sr-Cyrl", <FlagSR />)}
    </div>
  );
}
