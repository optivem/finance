import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { clientName } from "@/lib/clients";
import type { AdminLogRow } from "@/lib/contracts";
import { PERM_ROLES, ROLE_SIDE, type Matrix, type PermRole } from "@/lib/permissions";
import { COMPANIES } from "@/lib/session";
import { ROLE_CHOICES, userKey, type UserChange, type UserRole } from "@/lib/users";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StepActions, StepHeading } from "@/module-template/ModulePage";
import { ORG_ONLY, TEAMS, TEAM_IDS, orgKey, personConflicts, roleChangeEffects, teamClients, type OrgChange, type Person, type TeamId } from "./org";
import { effectText, roleText, type Words } from "./words";

type Put = (key: string | null, value: unknown, entry: Omit<AdminLogRow, "at" | "by">) => void;

/**
 * Organisation tab (#115): partners, managers and teams of the firm with the clients each team handles, as a tree of
 * collapsible branches, and the people of each client company. A person's role or team can be changed (simulated):
 * the effect is previewed and the change is logged.
 */
export function OrganisationTab({ people, decisions, matrix, put, words }: {
  people: Person[]; decisions: Record<string, unknown>; matrix: Matrix; put: Put; words: Words;
}) {
  const { t } = useTranslation("admin");
  const { tx } = useTx();
  const [edit, setEdit] = useState<string | null>(null);
  const [role, setRole] = useState<PermRole>("accountant");
  const [team, setTeam] = useState<TeamId | "">("");
  const [said, setSaid] = useState("");

  const byId = (id: string) => people.find((p) => p.id === id);
  const firm = people.filter((p) => p.side !== "client");
  const clientsText = (id: TeamId) => teamClients(id, decisions).map((c) => tx(clientName(c))).join(", ") || t("org.noClients");

  // ---- Editing one person ----
  const choicesOf = (p: Person): PermRole[] => (p.user
    ? (ROLE_CHOICES[p.user.side] as PermRole[])
    : PERM_ROLES.filter((r) => ROLE_SIDE[r] === "firm"));
  const startEdit = (p: Person) => { setEdit(p.id); setRole(p.role); setTeam(p.team ?? ""); setSaid(""); };
  const editor = (p: Person) => {
    const fx = role !== p.role ? roleChangeEffects(matrix, p.role, role) : [];
    const conf = role !== p.role ? personConflicts(matrix, role) : [];
    const teamChanged = p.side === "firm" && (p.team ?? "") !== team;
    const unchanged = role === p.role && !teamChanged;
    const apply = () => {
      if (role !== p.role) {
        if (p.user) {
          const prev = (decisions[userKey(p.id)] ?? {}) as UserChange;
          put(userKey(p.id), { ...prev, role: role as UserRole }, { id: p.id, action: "roleChanged", subject: p.name, client: p.company, detail: `${p.role}>${role}` });
        } else {
          const prev = (decisions[orgKey(p.id)] ?? {}) as OrgChange;
          put(orgKey(p.id), { ...prev, role }, { id: p.id, action: "roleChanged", subject: p.name, detail: `${p.role}>${role}` });
        }
      }
      if (teamChanged) {
        const prev = (decisions[orgKey(p.id)] ?? {}) as OrgChange;
        put(orgKey(p.id), { ...prev, ...(role !== p.role && !p.user ? { role } : {}), team }, { id: p.id, action: "teamChanged", subject: p.name, detail: `${p.team ?? ""}>${team}` });
      }
      setSaid(t("org.saved", { name: tx(p.name) }));
      setEdit(null);
    };
    return (
      <div className="ad-ed card" data-org-editor={p.id}>
        <div className="ad-fields">
          <div className="ad-field">
            <label htmlFor={`org-r-${p.id}`}>{t("users.role")}</label>
            <select id={`org-r-${p.id}`} value={role} onChange={(e) => setRole(e.target.value as PermRole)} data-org-role>
              {choicesOf(p).map((r) => <option key={r} value={r}>{roleText(t, r)}</option>)}
            </select>
          </div>
          {p.side === "firm" && (
            <div className="ad-field">
              <label htmlFor={`org-t-${p.id}`}>{t("org.team")}</label>
              <select id={`org-t-${p.id}`} value={team} onChange={(e) => setTeam(e.target.value as TeamId | "")} data-org-team>
                <option value="">{t("org.noTeam")}</option>
                {TEAM_IDS.map((id) => <option key={id} value={id}>{t(`org.teams.${id}`)}</option>)}
              </select>
            </div>
          )}
        </div>
        <h4 className="ad-h4">{t("perm.preview")}</h4>
        <ul className="ad-fx" data-preview>
          {unchanged && <li className="muted">{t("perm.noChange")}</li>}
          {fx.flatMap((x) => x.effects.map((e, i) => <li key={`${x.module}-${i}`}>{effectText(words, tx(p.name), x.module, e)}</li>))}
          {teamChanged && <li>{team ? t("org.fxTeam", { name: tx(p.name), team: t(`org.teams.${team}`), clients: clientsText(team) }) : t("org.fxNoTeam", { name: tx(p.name) })}</li>}
        </ul>
        {conf.map((c) => <p key={c.module} className="ad-err" role="alert" data-sod>{t("perm.sod.text", { role: roleText(t, c.role), module: t(`perm.mod.${c.module}`), duty: t(`perm.sod.duty.${c.duty}`), level: t(`perm.level.${c.level}`) })}</p>)}
        <div className="ad-ctl">
          <Button variant="primary" className="ad-mini" disabled={unchanged} onClick={apply} data-org-apply>{t("perm.apply")}</Button>
          <Button className="ad-mini" onClick={() => setEdit(null)}>{t("perm.cancel")}</Button>
        </div>
        <p className="muted small">{t("perm.simulated")}</p>
      </div>
    );
  };

  const node = (p: Person | undefined, extra?: string) => p && (
    <div className="ad-node" data-node={p.id}>
      <span className="ad-node-txt"><strong>{tx(p.name)}</strong> <small className="muted">{roleText(t, p.role)}{extra ? ` · ${extra}` : ""}</small>{!p.active && <> <span className="tag rejected">{t("users.disabled")}</span></>}</span>
      {p.side !== "admin" && <Button className="ad-mini" aria-expanded={edit === p.id} onClick={() => (edit === p.id ? setEdit(null) : startEdit(p))} data-org-change={p.id}>{t("org.change")}</Button>}
    </div>
  );
  const withEditor = (p: Person | undefined, extra?: string) => p && <>{node(p, extra)}{edit === p.id && editor(p)}</>;

  // Partners → managers → teams → members. Staff outside the teams (firm CFO, super administrator, people without a team) under the managing partner.
  const partners = [...new Set(TEAMS.map((x) => x.partner))];
  const outside = firm.filter((p) => !p.team && !partners.includes(p.id) && !TEAMS.some((x) => x.manager === p.id));
  const tree = (
    <ul className="ad-tree" data-org-tree>
      {partners.map((pid, i) => {
        const teams = TEAMS.filter((x) => x.partner === pid);
        const managers = [...new Set(teams.map((x) => x.manager))];
        return (
          <li key={pid}>
            <details open>
              <summary>{t("org.partnerBranch", { name: tx(byId(pid)?.name ?? "") })}</summary>
              {withEditor(byId(pid))}
              <ul>
                {managers.map((mid) => (
                  <li key={mid}>
                    <details open>
                      <summary>{t("org.managerBranch", { name: tx(byId(mid)?.name ?? "") })}</summary>
                      {withEditor(byId(mid))}
                      <ul>
                        {teams.filter((x) => x.manager === mid).map((x) => {
                          const members = firm.filter((p) => p.team === x.id);
                          return (
                            <li key={x.id} data-team={x.id}>
                              <details open>
                                <summary>{t(`org.teams.${x.id}`)} <small className="muted">· {t("org.members", { count: members.length })}</small></summary>
                                <p className="small ad-team-cl">{t("org.clients")}: {clientsText(x.id)}</p>
                                <ul className="ad-members">
                                  {members.length === 0 && <li className="muted small">{t("org.empty")}</li>}
                                  {members.map((p) => <li key={p.id}>{withEditor(p)}</li>)}
                                </ul>
                              </details>
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  </li>
                ))}
                {i === 0 && outside.length > 0 && (
                  <li>
                    <details open>
                      <summary>{t("org.staff")}</summary>
                      <ul className="ad-members">{outside.map((p) => <li key={p.id}>{withEditor(p)}</li>)}</ul>
                    </details>
                  </li>
                )}
              </ul>
            </details>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <StepHeading title={t("org.title")} lead={t("org.lead")} />
      <p className="ad-flash" role="status" aria-live="polite">{said}</p>
      <KpiTiles items={[
        { label: t("org.kStaff"), value: firm.filter((p) => p.active).length },
        { label: t("org.kTeams"), value: TEAMS.length, tone: "ai" },
        { label: t("org.kNoSignIn"), value: ORG_ONLY.length },
      ]} />
      <div className="card">{tree}</div>
      <h3 className="ad-h3">{t("org.clientsTitle")}</h3>
      <p className="muted small">{t("org.clientsLead")}</p>
      <ul className="ad-cards" data-client-people>
        {COMPANIES.map((c) => (
          <li key={c} className="ad-card" data-company={c}>
            <div className="ad-card-top"><strong>{tx(clientName(c))}</strong></div>
            <ul className="ad-members">
              {people.filter((p) => p.company === c).map((p) => <li key={p.id}>{withEditor(p)}</li>)}
            </ul>
          </li>
        ))}
      </ul>
      <StepActions />
    </>
  );
}
