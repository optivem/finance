import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { toCyrillic } from "./cyrillic";

export type Lang = "en" | "de" | "fr" | "sr";
export const LANGS: Lang[] = ["en", "de", "fr", "sr"];
const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const LANG_KEY = "demo-lang"; // same localStorage key as the vanilla shell

export const store = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Namespaces are discovered, so adding a screen needs no edit here:
//   src/locales/<ns>/{en,de,fr,sr}.json             shared namespaces (common, topics)
//   src/screens/<screen>/i18n/{en,de,fr,sr}.json    one namespace per screen, named after its folder
const resources: Record<string, Record<string, Record<string, unknown>>> = { en: {}, de: {}, fr: {}, sr: {} };
const add = (files: Record<string, unknown>, re: RegExp) => {
  for (const [path, mod] of Object.entries(files)) {
    const m = re.exec(path);
    if (m) resources[m[2]][m[1]] = (mod as { default: Record<string, unknown> }).default;
  }
};
add(import.meta.glob("../locales/*/*.json", { eager: true }), /locales\/([^/]+)\/(en|de|fr|sr)\.json$/);
add(import.meta.glob("../screens/*/i18n/*.json", { eager: true }), /screens\/([^/]+)\/i18n\/(en|de|fr|sr)\.json$/);

// Serbian is stored in Latin and shown in Cyrillic, exactly like the vanilla demos.
i18n.use({
  type: "postProcessor",
  name: "cyrillic",
  process: (value: string, _key: unknown, options: { lng?: string }) => ((options?.lng ?? i18n.language) === "sr" ? toCyrillic(value) : value),
});
i18n.use(initReactI18next);

/** A language given by link (?lang=de or ?language=de, any case): used and stored like a manual switch, then removed from the address bar (other params and the hash stay). */
function takeLangParam(): Lang | null {
  try {
    const url = new URL(window.location.href);
    let found: Lang | null = null;
    for (const name of ["lang", "language"]) {
      const v = url.searchParams.get(name)?.toLowerCase();
      if (v && isLang(v) && !found) found = v;
      if (url.searchParams.has(name)) url.searchParams.delete(name);
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    return found;
  } catch { return null; }
}

const fromLink = takeLangParam();
if (fromLink) store.set(LANG_KEY, fromLink);
const saved = store.get(LANG_KEY);
const initial: Lang = isLang(saved) ? saved : "en";
void i18n.init({
  resources,
  lng: initial,
  fallbackLng: "en",
  defaultNS: "common",
  ns: ["common"],
  interpolation: { escapeValue: false },
  postProcess: ["cyrillic"],
  returnNull: false,
});

/** BCP 47 tag of the text shown (Serbian is shown in Cyrillic). */
export const htmlLangOf = (lng: string) => (lng === "sr" ? "sr-Cyrl" : isLang(lng) ? lng : "en");
const syncDocument = (lng: string) => { document.documentElement.lang = htmlLangOf(lng); };
syncDocument(initial);
i18n.on("languageChanged", syncDocument);

export function setLang(lng: Lang) {
  store.set(LANG_KEY, lng);
  void i18n.changeLanguage(lng);
}

/** Locale for number and date formatting. */
const LOCALE: Record<Lang, string> = { en: "en-GB", de: "de-DE", fr: "fr-FR", sr: "sr-Cyrl-RS" };
export const localeOf = (lng: string) => (isLang(lng) ? LOCALE[lng] : LOCALE.en);
/** The active language as a Lang (English for anything unknown). */
export const langOf = (lng: string): Lang => (isLang(lng) ? lng : "en");

export default i18n;

/** A day (or "3–5") in November 2026, the demo month: "3 Nov 2026", "3. Nov. 2026", "3 nov. 2026", "3.11.2026.". */
export const novDate = (d: number | string, lng: Lang) =>
  ({ en: `${d} Nov 2026`, de: `${d}. Nov. 2026`, fr: `${d} nov. 2026`, sr: `${d}.11.2026.` })[lng];
