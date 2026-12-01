import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { clientById } from "@/lib/clients";
import { useTx } from "@/i18n/useTx";
import { MODULES } from "@/registry/modules";
import { ModuleLink } from "@/shell/ModuleLink";
import { CONNECTORS, ENTITIES, EXAMPLES, EXTENSIONS, GROUPS, type SystemGroup } from "./data";
import { diagramScreens } from "./logic";
import "./style.css";

const WIDE = "(min-width: 768px)";

/** True at 768 px and wider: three columns, every group open. */
function useWide() {
  const mq = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : null);
  const [wide, setWide] = useState(() => mq()?.matches ?? true);
  useEffect(() => {
    const m = mq();
    if (!m) return;
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

function Arrow() {
  return <div className="ig-arrow" aria-hidden="true"><span className="ig-arrow-w">→</span><span className="ig-arrow-n">↓</span></div>;
}

function Group({ g, wide, idBase }: { g: SystemGroup; wide: boolean; idBase: string }) {
  const { t } = useTranslation("integrations");
  const [open, setOpen] = useState(false);
  const shown = wide || open;
  const listId = `${idBase}-${g.id}`;
  const title = <><span className="ig-gtitle">{t(`groups.${g.id}`)}</span><span className="ig-count">{g.items.length}</span></>;
  return (
    <section className="ig-group">
      {wide ? <h4 className="ig-ghead">{title}</h4> : (
        <h4 className="ig-ghead-wrap">
          <button type="button" className="ig-ghead ig-toggle" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
            {title}<span className="ig-chev" aria-hidden="true">{open ? "▴" : "▾"}</span>
          </button>
        </h4>
      )}
      {shown && (
        <ul className="ig-items" id={listId}>
          {g.items.map((it, i) => (
            <li key={i} className={it.own ? "ig-box own" : "ig-box"}>
              {it.key && <span>{t(`systems.${it.key}`)}</span>}
              {it.names && <span className={it.key ? "ig-names" : "ig-product"}>{it.names}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The integrations diagram: client systems → connectors → one standard data layer → our screens, plus two example clients.
 * Used on the Integrations page and in the (i) dialog on the home screen. `onNavigate` runs when a screen link is followed.
 */
export function IntegrationsDiagram({ onNavigate, idBase = "ig" }: { onNavigate?: () => void; idBase?: string }) {
  const { t } = useTranslation("integrations");
  const common = useTranslation().t;
  const { tx } = useTx();
  const wide = useWide();
  const screens = diagramScreens(MODULES);
  return (
    <div className="ig">
      <div className="ig-grid" role="group" aria-label={t("diagramLabel")}>
        <div className="ig-col ig-client">
          <h3 className="ig-colh"><span className="ig-step">1</span>{t("cols.client")}</h3>
          <p className="ig-sub">{t("cols.clientSub")}</p>
          {GROUPS.map((g) => <Group key={g.id} g={g} wide={wide} idBase={idBase} />)}
        </div>
        <Arrow />
        <div className="ig-col ig-conn">
          <h3 className="ig-colh"><span className="ig-step">2</span>{t("cols.conn")}</h3>
          <p className="ig-sub">{t("cols.connSub")}</p>
          <ul className="ig-items">
            {CONNECTORS.map((c) => (
              <li key={c} className="ig-box ig-connbox"><strong>{t(`connectors.${c}.t`)}</strong><span className="ig-names">{t(`connectors.${c}.d`)}</span></li>
            ))}
          </ul>
          <p className="ig-note">{t("connNote")}</p>
          <p className="ig-cfg"><Link to="/connectors/" onClick={onNavigate} data-catalog>{t("catalogLink")}</Link></p>
        </div>
        <Arrow />
        <div className="ig-col ig-std">
          <h3 className="ig-colh"><span className="ig-step">3</span>{t("cols.std")}</h3>
          <p className="ig-sub">{t("cols.stdSub")}</p>
          <div className="ig-layer">
            <ul className="ig-chips">{ENTITIES.map((e) => <li key={e}>{t(`entities.${e}`)}</li>)}</ul>
            <ul className="ig-items">
              {EXTENSIONS.map((x) => (
                <li key={x} className="ig-box ig-ext">
                  <span className="ig-tag">{t("extTag")}</span>
                  <strong>{t(`ext.${x}.t`)}</strong>
                  <span className="ig-names">{t(`ext.${x}.d`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="ig-down" aria-hidden="true">↓</div>
          <div className="ig-screens">
            <h4>{t("cols.screens")}</h4>
            <p className="ig-sub">{t("cols.screensSub")}</p>
            <ul>
              {screens.map((m) => <li key={m.slug}><ModuleLink slug={m.slug} onClick={onNavigate}>{common(`modules.${m.slug}`)}</ModuleLink></li>)}
            </ul>
          </div>
        </div>
      </div>

      <div className="ig-examples">
        <h3 className="ig-colh">{t("ex.title")}</h3>
        <div className="ig-excards">
          {EXAMPLES.map((ex) => (
            <div key={ex.client} className="ig-excard">
              <strong>{tx(clientById(ex.client).name)}</strong>
              <dl>
                <dt>{t("ex.runs")}</dt><dd className="ig-product">{ex.runs}</dd>
                <dt>{t("ex.conn")}</dt><dd>{ex.connectors.map((c) => t(`connectors.${c}.t`)).join(" · ")}</dd>
                <dt>{t("ex.screens")}</dt><dd>{t("ex.same", { count: screens.length })}</dd>
              </dl>
              <p className="ig-cfg"><Link to={`/connectors/${ex.client}/${ex.config}/`} onClick={onNavigate} data-configure={ex.client}>{t("configure")}</Link></p>
            </div>
          ))}
        </div>
        <p className="ig-note">{t("ex.note")}</p>
      </div>
    </div>
  );
}
