import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { clientName, type AnyClientId } from "@/lib/clients";
import { COMPANIES, isCompany, type CompanyId } from "@/lib/session";
import { ROLE_CHOICES, type User, type UserChange, type UserRole } from "@/lib/users";

/** What a user change asks the screen to store and log. */
export interface UserEdit { id: string; change: UserChange; action: "invited" | "roleChanged" | "disabled" | "enabled"; user: User; before?: UserRole }

/** Checks an invited person's name; returns null or the message with the value seen and what was expected (#108). */
export function nameProblem(raw: string, taken: string[]): { key: "errName" | "errTaken"; got: string } | null {
  const v = raw.trim().replace(/\s+/g, " ");
  const words = v.split(" ").filter(Boolean);
  if (words.length < 2 || words.some((w) => !/^\p{L}[\p{L}'-]+$/u.test(w))) return { key: "errName", got: raw };
  if (taken.some((n) => n.toLowerCase() === v.toLowerCase())) return { key: "errTaken", got: v };
  return null;
}

/**
 * The users list with invite, change role and disable (simulated), used by the super administrator for everybody (#89)
 * and by a client admin for their own company (client view, My company, #88). Phone first: one card per user.
 */
export function UsersPanel({ users, scope, canManage, onEdit, onViewAs, meName }: {
  users: User[]; scope: CompanyId | null; canManage: boolean; onEdit: (e: UserEdit) => void; onViewAs?: (u: User) => void; meName?: string;
}) {
  const { t } = useTranslation("admin");
  const { tx } = useTx();
  const fid = useId();
  const [name, setName] = useState("");
  const [side, setSide] = useState<"firm" | "client">(scope ? "client" : "firm");
  const [role, setRole] = useState<UserRole>(scope ? "client-user" : "accountant");
  const [co, setCo] = useState<CompanyId>(scope ?? "c1");
  const [err, setErr] = useState<{ key: string; got: string } | null>(null);
  const [said, setSaid] = useState("");

  const roleLabel = (r: UserRole) => t(`role.${r}`);
  const clientsText = (ids: AnyClientId[]) => (ids.length >= 6 ? t("users.allClients") : ids.map((c) => tx(clientName(c))).join(", "));

  const invite = () => {
    const p = nameProblem(name, users.map((u) => u.name));
    if (p) { setErr(p); return; }
    const clean = name.trim().replace(/\s+/g, " ");
    const company = scope ?? co;
    const u: User = side === "client"
      ? { id: "", name: clean, side: "client", role, clients: [company], company, active: true, invited: true }
      : { id: "", name: clean, side: "firm", role, clients: [], active: true, invited: true };
    const id = `inv-${Date.now().toString(36)}`;
    onEdit({ id, change: { invited: { ...u, id } }, action: "invited", user: { ...u, id } });
    setErr(null); setName(""); setSaid(t("users.invitedNote", { name: clean }));
  };

  return (
    <div className="ad-users">
      <p className="ad-flash" role="status" aria-live="polite">{said}</p>
      <ul className="ad-cards" data-users>
        {users.map((u) => {
          const me = meName && u.name === meName;
          return (
            <li key={u.id} className={`ad-card${u.active ? "" : " off"}`} data-user={u.id}>
              <div className="ad-card-top">
                <strong>{tx(u.name)}</strong>
                <span className={`tag ${u.active ? "approved" : "rejected"}`} data-active={u.active}>{u.active ? t("users.active") : t("users.disabled")}</span>
                {u.invited && <span className="tag">{t("users.invited")}</span>}
              </div>
              <p className="small muted">{roleLabel(u.role)} · {u.side === "client" && isCompany(u.company) ? tx(clientName(u.company)) : t("users.sees", { clients: clientsText(u.clients) })}</p>
              {canManage && u.side !== "admin" && !me && (
                <div className="ad-ctl">
                  <label className="ad-lbl" htmlFor={`${fid}-r-${u.id}`}>{t("users.role")}</label>
                  <select id={`${fid}-r-${u.id}`} value={u.role} data-role-of={u.id} disabled={!u.active}
                    onChange={(e) => onEdit({ id: u.id, change: { role: e.target.value as UserRole }, action: "roleChanged", user: { ...u, role: e.target.value as UserRole }, before: u.role })}>
                    {ROLE_CHOICES[u.side].map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
                  </select>
                  <Button className="ad-mini" data-toggle-user={u.id} onClick={() => onEdit({ id: u.id, change: { active: !u.active }, action: u.active ? "disabled" : "enabled", user: { ...u, active: !u.active } })}>
                    {u.active ? t("users.disable") : t("users.enable")}
                  </Button>
                  {onViewAs && <Button className="ad-mini" data-viewas-user={u.id} disabled={!u.active} title={u.active ? undefined : t("users.noViewAs")} onClick={() => onViewAs(u)}>{t("users.viewAs")}</Button>}
                </div>
              )}
              {me && <p className="small muted">{t("users.you")}</p>}
            </li>
          );
        })}
      </ul>
      {canManage && (
        <form className="ad-invite card" onSubmit={(e) => { e.preventDefault(); invite(); }} noValidate data-invite>
          <h3>{t("users.inviteTitle")}</h3>
          <p className="muted small">{t("users.inviteLead")}</p>
          <div className="ad-fields">
            <div className="ad-field">
              <label htmlFor={`${fid}-n`}>{t("users.name")}</label>
              <input id={`${fid}-n`} value={name} autoComplete="off" aria-invalid={!!err} aria-describedby={err ? `${fid}-e` : undefined} onChange={(e) => setName(e.target.value)} data-invite-name />
            </div>
            {!scope && (
              <div className="ad-field">
                <label htmlFor={`${fid}-s`}>{t("users.side")}</label>
                <select id={`${fid}-s`} value={side} onChange={(e) => { const v = e.target.value as "firm" | "client"; setSide(v); setRole(v === "client" ? "client-user" : "accountant"); }}>
                  <option value="firm">{t("users.sideFirm")}</option><option value="client">{t("users.sideClient")}</option>
                </select>
              </div>
            )}
            {!scope && side === "client" && (
              <div className="ad-field">
                <label htmlFor={`${fid}-c`}>{t("users.company")}</label>
                <select id={`${fid}-c`} value={co} onChange={(e) => setCo(e.target.value as CompanyId)}>
                  {COMPANIES.map((c) => <option key={c} value={c}>{tx(clientName(c))}</option>)}
                </select>
              </div>
            )}
            <div className="ad-field">
              <label htmlFor={`${fid}-ro`}>{t("users.role")}</label>
              <select id={`${fid}-ro`} value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                {ROLE_CHOICES[side].map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
              </select>
            </div>
          </div>
          {err && <p className="ad-err" id={`${fid}-e`} role="alert" data-invite-error>{t(`users.${err.key}`, { got: err.got })}</p>}
          <Button type="submit" variant="primary" data-invite-btn>{t("users.inviteBtn")}</Button>
          <p className="muted small">{t("users.simulated")}</p>
        </form>
      )}
    </div>
  );
}
