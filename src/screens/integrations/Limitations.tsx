import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import type { AdminDto, AdminLogRow } from "@/lib/contracts";
import { ADMIN_PERSON, useSession } from "@/lib/session";
import { SEF_BATCH } from "@/lib/connectors";
import { Button } from "@/components/ui/button";
import { useDecisionStore } from "@/module-template/useDecisions";
import { LIMIT_CARDS } from "./data";

/**
 * "Limitations and fallbacks" (#100): one card per external system with what it cannot do and what the system does about it.
 * Each card has a simulated fallback that leaves a line in the system audit log (admin page); nothing is sent anywhere.
 */
export function Limitations({ adm }: { adm: AdminDto }) {
  const { t } = useTranslation("integrations");
  const session = useSession();
  const me = session?.who.side === "admin" ? session.who.name : ADMIN_PERSON;
  const { update } = useDecisionStore<unknown, AdminLogRow>({ saved: adm.state, save: api.admin.save });
  const [said, setSaid] = useState<{ id: string; text: string } | null>(null);

  const simulate = (id: string, key: string) => {
    update((s) => ({ ...s, log: [{ at: new Date(), by: me, id: `fb:${key}`, action: "fallback", subject: key, detail: id }, ...s.log] }));
    setSaid({ id, text: t("lim.logged") });
  };

  return (
    <section className="card lim" aria-labelledby="lim-h" data-limitations>
      <h2 id="lim-h">{t("lim.title")}</h2>
      <p className="muted">{t("lim.lead")}</p>
      <ul className="lim-cards">
        {LIMIT_CARDS.map((c) => {
          const items = t(`lim.cards.${c.id}.items`, { returnObjects: true, n: SEF_BATCH }) as { l: string; f: string }[];
          return (
            <li key={c.id} className="lim-card" data-limit-card={c.id}>
              <h3>{t(`lim.cards.${c.id}.name`)}</h3>
              <dl className="lim-dl">
                {items.map((it, i) => (
                  <div key={i}>
                    <dt><span className="lim-k">{t("lim.limit")}</span> {it.l}</dt>
                    <dd><span className="lim-k">{t("lim.fallback")}</span> {it.f}</dd>
                  </div>
                ))}
              </dl>
              <div className="lim-act">
                <Button className="lim-btn" onClick={() => simulate(c.id, c.log)} data-simulate={c.id}>{t("lim.simulate")}</Button>
                {c.link && <Link className="lim-link" to={c.link}>{t(`lim.cards.${c.id}.link`)}</Link>}
              </div>
              <p className="small muted">{t("lim.simNote")}</p>
              <p className="small lim-flash" role="status" aria-live="polite">{said?.id === c.id ? said.text : ""}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
