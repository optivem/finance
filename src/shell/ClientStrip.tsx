import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { CLIENTS, type ClientId } from "@/lib/clients";

const initials = (n: string) => n.split(" ").map((w) => w[0]).join("");

/** Per-client status strip: status, hours against budget, assignee. Shared by the home page and the screens. */
export function ClientStrip({ ids, showName = true }: { ids?: ClientId[]; showName?: boolean }) {
  const { t } = useTranslation();
  const { tx: cy } = useTx();
  const list = CLIENTS.filter((c) => !ids || ids.includes(c.id));
  return (
    <ul className="cs-list">
      {list.map((c) => {
        const d = c.work, pct = (d.actual / d.budget) * 100;
        const state = pct > 100 ? "over" : pct >= 90 ? "near" : "";
        const flag = state === "over" ? t("strip.over", { h: d.actual - d.budget }) : state === "near" ? t("strip.near") : "";
        return (
          <li key={c.id} className={`cs ${state}`}>
            {showName && <span className="cs-name">{cy(c.name)}</span>}
            <span className="cs-chip">{t(`strip.st.${d.status}`)}</span>
            <div className="cs-hours">
              <div className="cs-line">
                <span className="cs-num">{d.actual} / {d.budget} {t("strip.h")}</span>
                <span>{Math.round(pct)}% {t("strip.budget")}</span>
                {flag && <span className="cs-flag">{flag}</span>}
              </div>
              <span className="cs-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.round(pct))}%` }} /></span>
            </div>
            <div className="cs-who"><span className="cs-av" aria-hidden="true">{cy(initials(d.who))}</span><span>{cy(d.who)}</span></div>
          </li>
        );
      })}
    </ul>
  );
}
