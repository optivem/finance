import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useTx } from "@/i18n/useTx";
import { clientById } from "@/lib/clients";
import { FIRM_NAME, stopViewAs, useSession, type Who } from "@/lib/session";

/** "Accountant" / "Client admin" / "Super administrator" and the organisation, as words. */
export function whoParts(w: Who, t: TFunction, tx: (s: string) => string) {
  if (w.side === "admin") return { role: t("access.admin"), org: tx(FIRM_NAME) };
  if (w.side === "firm") return { role: t(`access.firmRole.${w.role}`), org: tx(FIRM_NAME) };
  return { role: t(`access.clientRole.${w.role}`), org: tx(clientById(w.company).name) };
}
/** "Milan Jovanović · Client admin · Agro Ravnica d.o.o." */
export function useWhoText() {
  const { t } = useTranslation();
  const { tx } = useTx();
  return (w: Who) => { const p = whoParts(w, t, tx); return `${tx(w.name)} · ${p.role} · ${p.org}`; };
}

/** While the super administrator views the demo as another user: a clear banner with the way back. */
export function ViewAsBanner() {
  const { t } = useTranslation();
  const s = useSession();
  const text = useWhoText();
  const nav = useNavigate();
  if (!s?.viewingAs) return null;
  return (
    <div className="shell-viewas" role="status" data-viewas>
      <p>{t("access.viewingAs", { who: text(s.viewingAs) })}</p>
      <button type="button" className="primary" onClick={() => { stopViewAs(); nav("/admin/"); }} data-return-admin>{t("access.returnToAdmin")}</button>
    </div>
  );
}
