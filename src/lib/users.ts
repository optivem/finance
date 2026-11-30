// The demo's users (#88, #89): the firm's staff, the super administrator and the client people, all made up.
// The super administrator manages everybody; a client admin manages only their own company's users (client view, My company).
// Changes (invite, change role, disable) are kept in the admin state as decisions `user:<id>` and logged; nothing is sent anywhere.
import { CLIENT_IDS, type AnyClientId } from "./clients";
import {
  ADMIN_PERSON, CLIENT_PEOPLE, CLIENT_ROLES, COMPANIES, FIRM_PEOPLE, FIRM_ROLES, isCompany,
  type ClientRole, type CompanyId, type FirmRole, type Who,
} from "./session";

export type UserRole = FirmRole | `client-${ClientRole}` | "admin";
export interface User {
  id: string; name: string; side: "firm" | "client" | "admin"; role: UserRole;
  /** Client companies the user can see; for a client person their own company. */
  clients: AnyClientId[]; company?: CompanyId; active: boolean; invited?: boolean;
}
/** Saved change of a user: role and/or active flag; a full record for an invited user. */
export type UserChange = Partial<Pick<User, "role" | "active">> & { invited?: User };
export const userKey = (id: string) => `user:${id}`;

const ACCOUNTANT_CLIENTS: Record<string, AnyClientId[]> = { accountant: ["c1", "c4"], reviewer: ["c2", "c5"] };
export const USERS: User[] = [
  { id: "u-admin", name: ADMIN_PERSON, side: "admin", role: "admin", clients: [...CLIENT_IDS], active: true },
  ...FIRM_ROLES.map((r): User => ({ id: `u-${r}`, name: FIRM_PEOPLE[r], side: "firm", role: r, clients: ACCOUNTANT_CLIENTS[r] ?? [...CLIENT_IDS], active: true })),
  // The third accountant (clients.ts names her for Hotel Obala and Farma Lab); a former client user is disabled below.
  { id: "u-js", name: "Jelena Savić", side: "firm", role: "accountant", clients: ["c3", "c6"], active: true },
  ...COMPANIES.flatMap((c) => CLIENT_ROLES.map((r): User => ({ id: `u-${c}-${r}`, name: CLIENT_PEOPLE[c][r], side: "client", role: `client-${r}`, clients: [c], company: c, active: true }))),
  { id: "u-c1-old", name: "Goran Ilić", side: "client", role: "client-user", clients: ["c1"], company: "c1", active: false },
];
export const ROLE_CHOICES: Record<User["side"], UserRole[]> = {
  firm: [...FIRM_ROLES], admin: ["admin"], client: CLIENT_ROLES.map((r) => `client-${r}` as UserRole),
};

/** The users with their saved changes applied, invited ones last. */
export function usersNow(decisions: Record<string, unknown> | undefined, list: User[] = USERS): User[] {
  const ch = (id: string) => (decisions?.[userKey(id)] ?? undefined) as UserChange | undefined;
  const base = list.map((u) => ({ ...u, ...pick(ch(u.id)) }));
  const invited = Object.entries(decisions ?? {})
    .filter(([k, v]) => k.startsWith("user:") && typeof v === "object" && v && (v as UserChange).invited)
    .map(([k, v]) => ({ ...(v as UserChange).invited!, ...pick(v as UserChange), id: k.slice(5) }));
  return [...base, ...invited];
}
const pick = (c: UserChange | undefined) => ({ ...(c?.role ? { role: c.role } : {}), ...(typeof c?.active === "boolean" ? { active: c.active } : {}) });

/** The sign-in a user stands for (used by "View as"). */
export function whoOf(u: User): Who {
  if (u.side === "admin") return { side: "admin", name: u.name };
  if (u.side === "firm") return { side: "firm", role: u.role as FirmRole, name: u.name };
  return { side: "client", role: u.role.replace("client-", "") as ClientRole, company: isCompany(u.company) ? u.company : "c1", name: u.name };
}
