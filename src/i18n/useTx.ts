import { useTranslation } from "react-i18next";
import { toCyrillic } from "./cyrillic";
import { localeOf } from "./index";

/** Display helpers for raw data strings (client names, people) and numbers: Cyrillic in Serbian, locale formats. */
export function useTx() {
  const { i18n } = useTranslation();
  const sr = i18n.language === "sr";
  return {
    lang: sr ? ("sr" as const) : ("en" as const),
    locale: localeOf(i18n.language),
    tx: (s: string) => (sr ? toCyrillic(s) : s),
  };
}
