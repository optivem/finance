import { useTranslation } from "react-i18next";
import { toCyrillic } from "./cyrillic";
import { langOf, localeOf } from "./index";

/** Display helpers for raw data strings (client names, people) and numbers: Cyrillic in Serbian, locale formats. */
export function useTx() {
  const { i18n } = useTranslation();
  const sr = i18n.language === "sr";
  return {
    lang: langOf(i18n.language),
    locale: localeOf(i18n.language),
    tx: (s: string) => (sr ? toCyrillic(s) : s),
  };
}
