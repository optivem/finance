import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { api, DEMO_RESET_EVENT } from "@/lib/api";
import { clientName, isAnyClient } from "@/lib/clients";
import { CONN_NOW, configPath, connViews, schemaOf, sefOutageOn, type ConnView } from "@/lib/connectors";
import "./data-as-of.css";

/** The kinds of external data a screen can read; each is a group of connector schemas. */
export type DataSource = "bank" | "sef" | "erp" | "excel";
const SCHEMAS: Record<DataSource, string[]> = {
  bank: ["bank"], sef: ["sef"], excel: ["excel"],
  erp: ["sap-s4", "sap-b1", "dynamics", "odoo", "pantheon", "bmd", "rzl", "datev"],
};
/** A source is late when its last good run is older than one and a half times its interval (a paused one is on hold, not late). */
export const isLate = (v: ConnView) => {
  if (v.state === "paused" || v.every <= 0) return false;
  if (!v.lastOk) return !v.fresh;
  return Date.parse(CONN_NOW) - Date.parse(v.lastOk) > 1.5 * v.every * 60000;
};

/** The connector statuses and the SEF outage switch, read from the admin state (reloads after "Reset demo data"). null while loading. */
export function useSourceStatus(): { views: ConnView[]; outage: boolean } | null {
  const [s, setS] = useState<{ views: ConnView[]; outage: boolean } | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => api.admin.get()
      .then((dto) => { const d = (dto.state?.decisions ?? {}) as Record<string, unknown>; if (on) setS({ views: connViews(d, dto.data.connections), outage: sefOutageOn(d) }); })
      .catch(() => { /* the stamp stays hidden */ });
    void load();
    window.addEventListener(DEMO_RESET_EVENT, load);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, load); };
  }, []);
  return s;
}

/**
 * "Data as of" (#100): for every external source a screen reads, the time of its last good import (the oldest one across the
 * connections), and a banner when a source is late or SEF is in an outage. `client` limits it to one client's connections.
 * Strings: integrations namespace, asof.*. Everything is simulated; the times come from the connector store's demo clock.
 */
export function DataAsOf({ sources, client, outage = true }: { sources: DataSource[]; client?: string; outage?: boolean }) {
  const { t } = useTranslation("integrations");
  const { locale, tx } = useTx();
  const st = useSourceStatus();
  if (!st) return null;
  const stamp = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }).format(new Date(d));
  const rows = sources.map((src) => {
    const vs = st.views.filter((v) => SCHEMAS[src].includes(schemaOf(v.system)) && (!client || v.client === client));
    const withData = vs.filter((v) => v.lastOk);
    const oldest = withData.reduce<string | null>((o, v) => (!o || v.lastOk! < o ? v.lastOk : o), null);
    return { src, count: vs.length, at: oldest, late: vs.filter(isLate) };
  }).filter((r) => r.count > 0);
  const name = (c: string) => (isAnyClient(c) ? tx(clientName(c)) : c);
  return (
    <div className="dao card" data-asof>
      {outage && sources.includes("sef") && st.outage && <p className="dao-banner bad" role="alert" data-banner="outage">{t("asof.outage")}</p>}
      <ul className="dao-list">
        {rows.map((r) => (
          <li key={r.src} data-asof-source={r.src}>
            <b>{t(`asof.src.${r.src}`)}</b>: {r.at ? t("asof.line", { at: stamp(r.at) }) : t("asof.noData")}{" "}
            <small className="muted">{t("asof.of", { count: r.count })}</small>{" "}
            {r.late.length > 0 && <span className="tag warn" data-late>{t("asof.lateTag")}</span>}
          </li>
        ))}
      </ul>
      {rows.filter((r) => r.late.length > 0).map((r) => (
        <p key={r.src} className="dao-banner warn" role="status" data-banner="late" data-late-source={r.src}>
          {t("asof.late", { src: t(`asof.src.${r.src}`), clients: r.late.map((v) => name(v.client)).join(", "), at: r.late[0].lastOk ? stamp(r.late[0].lastOk) : "-" })}{" "}
          <Link to={configPath(r.late[0].client, r.late[0].system)}>{t("asof.open")}</Link>
        </p>
      ))}
      <p className="small muted dao-sim">{t("asof.sim")}</p>
    </div>
  );
}
