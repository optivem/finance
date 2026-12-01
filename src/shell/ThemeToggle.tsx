import { useState } from "react";
import { useTranslation } from "react-i18next";

// Light is the default (finance software convention); dark is opt-in and kept in localStorage under "demo-theme",
// like the language. index.html applies the stored choice before first paint, so there is no flash.
export const THEME_KEY = "demo-theme";
type Theme = "light" | "dark";

const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage blocked: only this page view knows */ }
}

/** The theme and a flip between light and dark. */
export function useDarkTheme(): [boolean, () => void] {
  const [theme, setTheme] = useState<Theme>(current);
  const dark = theme === "dark";
  return [dark, () => { const next: Theme = dark ? "light" : "dark"; apply(next); setTheme(next); }];
}

/** Top-bar switch between the light and dark theme: a toggle button, pressed when dark is on. */
export function ThemeToggle() {
  const { t } = useTranslation();
  const [dark, flip] = useDarkTheme();

  return (
    <button type="button" className="shell-theme" aria-pressed={dark} aria-label={t("shell.darkTheme")} title={t("shell.darkTheme")} onClick={flip}>
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
    </button>
  );
}
