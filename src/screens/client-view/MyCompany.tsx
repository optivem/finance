import type { CSSProperties } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useTx } from "@/i18n/useTx";
import { api } from "@/lib/api";
import type { AdminDto, AdminLogRow, ClientViewDto } from "@/lib/contracts";
import { clientById } from "@/lib/clients";
import { connViews, TRANSLATED_SYSTEMS, type ConnStatus } from "@/lib/connectors";
import { CLIENT_PEOPLE, actingWho, useSession, type CompanyId } from "@/lib/session";
import { usersNow, userKey, type UserChange } from "@/lib/users";
import { matrixNow, may } from "@/lib/permissions";
import { useDecisionStore } from "@/module-template/useDecisions";
import { UsersPanel, type UserEdit } from "@/screens/admin/Users";
import "@/screens/admin/style.css";

const TONE: Record<ConnStatus, string> = { ok: "approved", warning: "warn", error: "rejected", paused: "" };

/**
 * "My company" (#88): the client admin's page. Their company's users (invite, change role, disable: simulated, logged in the
 * system audit log), the connected systems and their status (read-only, from the shared connector store, #89) and the company details.
 * A client CFO or user does not get this page: they see where to ask instead.
 */
export function MyCompany({ dto, cv }: { dto: AdminDto; cv: ClientViewDto }) {
  const { t } = useTranslation("client-view");
  const ta = useTranslation("admin").t;
  const common = useTranslation().t;
  const { tx, locale } = useTx();
  const who = actingWho(useSession());
  const signed = who?.side === "client" ? who : null;
  const company: CompanyId = signed?.company ?? "c1";
  const me = signed?.name ?? (who?.name ?? CLIENT_PEOPLE[company].admin);
  const { state, decisions, update } = useDecisionStore<unknown, AdminLogRow>({ saved: dto.state, save: api.admin.save });
  const [said, setSaid] = useState("");
  const client = clientById(company);
  const style = { "--cv-accent": cv.data.FIRM.accent, "--cv-accent-dark": cv.data.FIRM.accentDark } as CSSProperties;

  // Only a role that administers users in the shared matrix (#115) gets this page.
  if (signed && !may(matrixNow(decisions as Record<string, unknown>), `client-${signed.role}`, "users", "administer")) {
    return (
      <main className="cv">
        <h1 className="page-title">{t("company.title")}</h1>
        <div className="card cv-locked" data-locked><p>{t("company.onlyAdmin")} <b>{common("access.noAccess")}</b></p></div>
        <p><Link to="/client-view/">{t("company.back")}</Link></p>
      </main>
    );
  }

  const users = usersNow(decisions, dto.data.users).filter((u) => u.side === "client" && u.company === company);
  const conns = connViews(decisions, dto.data.connections).filter((v) => v.client === company);
  const det = cv.data.DETAILS[company];
  const stamp = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }).format(new Date(d));
  const sysName = (s: string) => ((TRANSLATED_SYSTEMS as readonly string[]).includes(s) ? ta(`conn.sys.${s}`) : s);

  const onEdit = (e: UserEdit) => {
    const prev = (state.decisions[userKey(e.id)] ?? {}) as UserChange;
    update((s) => ({
      ...s, decisions: { ...s.decisions, [userKey(e.id)]: { ...prev, ...e.change } },
      log: [{ at: new Date(), by: me, id: e.id, action: e.action, subject: e.user.name, client: company, detail: e.before ? `${e.before}>${e.user.role}` : e.user.role }, ...s.log],
    }));
    setSaid(ta(`said.${e.action}`, { name: tx(e.user.name) }));
  };

  return (
    <>
      <main className="cv cv-company" style={style}>
        <h1 className="page-title">{t("company.title")}</h1>
        <div className="cv-co" data-company={company}>
          <span className="cv-logo cv-co-logo" aria-hidden="true">{client.name[0]}</span>
          <div><strong>{tx(client.name)}</strong><small>{tx(me)} · {common("access.clientRole.admin")}</small></div>
        </div>
        <p className="lead">{t("company.lead")}</p>
        {!signed && <p className="muted small">{t("company.preview")}</p>}

        <section className="card cv-sec" aria-labelledby="mc-users">
          <h2 id="mc-users" className="as-h3">{t("company.users")}</h2>
          <p className="muted small">{t("company.usersLead")}</p>
          <p className="ad-flash" role="status" aria-live="polite">{said}</p>
          <UsersPanel users={users} scope={company} canManage onEdit={onEdit} meName={me} />
        </section>

        <section className="card cv-sec" aria-labelledby="mc-sys">
          <h2 id="mc-sys" className="as-h3">{t("company.systems")}</h2>
          <p className="muted small">{t("company.systemsLead")}</p>
          <ul className="cv-list" data-systems>
            {conns.map((v) => (
              <li key={v.id} className="cv-item" data-conn={v.id}>
                <p><strong>{sysName(v.system)}</strong> · {ta(`conn.how.${v.method}`)} <span className={`tag ${TONE[v.state]}`} data-status={v.state}>{ta(`conn.st.${v.state}`)}</span></p>
                <p className="small muted">{ta("conn.lastOk")}: {v.lastOk ? stamp(v.lastOk) : "—"}</p>
                {v.code && v.state !== "ok" && <p className="small">{ta(`conn.msg.${v.code}`, { system: sysName(v.system) })}</p>}
              </li>
            ))}
          </ul>
        </section>

        <section className="card cv-sec" aria-labelledby="mc-det">
          <h2 id="mc-det" className="as-h3">{t("company.details")}</h2>
          <dl className="cv-nums">
            <div><dt>{t("company.name")}</dt><dd>{tx(client.name)}</dd></div>
            <div><dt>{t("company.city")}</dt><dd>{tx(det.city)}</dd></div>
            <div><dt>{t("company.since")}</dt><dd>{det.since}</dd></div>
            <div><dt>{t("company.staff")}</dt><dd>{det.staff}</dd></div>
            <div><dt>{t("company.period")}</dt><dd>{t(`company.periods.${det.period}`)}</dd></div>
            <div><dt>{t("company.accountant")}</dt><dd>{tx(client.work.who)}, {tx(cv.data.FIRM.name)}</dd></div>
          </dl>
          <p className="muted small">{t("company.madeUp")}</p>
        </section>
        <p><Link to="/client-view/">{t("company.back")}</Link></p>
      </main>
      <footer><span>{t("footer")}</span></footer>
    </>
  );
}

