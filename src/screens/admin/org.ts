// Organisation chart (#115): the firm's partners, managers and teams with the clients each team handles, and the people
// who are in the chart without a demo sign-in. Everyone is made up. A person's role or team change is saved in the admin
// state: a user's role as `user:<id>` (same record as the Users tab), anything else as `org:<id>`.
import type { AnyClientId } from "@/lib/clients";
import { PACKAGE_CLIENTS, includes, packageOf } from "@/lib/packages";
import { conflictsOf, effectsOf, MODULES, type Effect, type Matrix, type ModuleId, type PermRole } from "@/lib/permissions";
import { isCompany, type CompanyId } from "@/lib/session";
import type { User } from "@/lib/users";

export const TEAM_IDS = ["t1", "onboarding", "t2", "payroll"] as const;
export type TeamId = (typeof TEAM_IDS)[number];
export interface Team { id: TeamId; kind: "accounting" | "onboarding" | "payroll"; partner: string; manager: string }
export const TEAMS: Team[] = [
  { id: "t1", kind: "accounting", partner: "u-partner", manager: "o-nd" },
  { id: "onboarding", kind: "onboarding", partner: "u-partner", manager: "o-nd" },
  { id: "t2", kind: "accounting", partner: "o-gv", manager: "o-tv" },
  { id: "payroll", kind: "payroll", partner: "o-gv", manager: "o-tv" },
];
/** Clients of the accounting and onboarding teams; the payroll team handles every client whose package has payroll (#112). */
const TEAM_CLIENTS: Record<Exclude<TeamId, "payroll">, AnyClientId[]> = { t1: ["c1", "c2", "c4", "c5"], onboarding: ["n1", "n2", "n3"], t2: ["c3", "c6"] };
export function teamClients(id: TeamId, decisions: Record<string, unknown> | undefined): AnyClientId[] {
  if (id !== "payroll") return TEAM_CLIENTS[id];
  return PACKAGE_CLIENTS.filter((c) => includes(packageOf(c, decisions), "payroll"));
}

/** People in the chart who have no demo sign-in (a second partner, the managers, payroll and onboarding staff). */
export const ORG_ONLY: { id: string; name: string; role: PermRole; team?: TeamId }[] = [
  { id: "o-gv", name: "Gordana Vasić", role: "partner" },
  { id: "o-nd", name: "Nemanja Đukić", role: "manager" },
  { id: "o-tv", name: "Tamara Vuković", role: "manager" },
  { id: "o-ib", name: "Ivan Babić", role: "accountant", team: "payroll" },
  { id: "o-ms", name: "Milica Stojković", role: "accountant", team: "onboarding" },
];
/** Teams of the firm users at the start. */
const USER_TEAM: Record<string, TeamId> = { "u-accountant": "t1", "u-reviewer": "t1", "u-js": "t2" };

export interface OrgChange { role?: PermRole; team?: TeamId | "" }
export const orgKey = (id: string) => `org:${id}`;

export interface Person {
  id: string; name: string; side: "firm" | "admin" | "client"; role: PermRole; active: boolean;
  team?: TeamId; company?: CompanyId; user?: User;
}
const isTeam = (v: unknown): v is TeamId => (TEAM_IDS as readonly unknown[]).includes(v);

/** Everyone in the chart with the saved changes applied: firm users, the people without a sign-in, client users. */
export function peopleNow(users: User[], decisions: Record<string, unknown> | undefined): Person[] {
  const ch = (id: string) => (decisions?.[orgKey(id)] ?? {}) as OrgChange;
  const teamOf = (id: string, dflt?: TeamId) => { const t = ch(id).team; return t === "" ? undefined : isTeam(t) ? t : dflt; };
  const fromUsers = users.map((u): Person => ({
    id: u.id, name: u.name, side: u.side, role: u.role as PermRole, active: u.active, user: u,
    ...(u.side === "firm" ? { team: teamOf(u.id, USER_TEAM[u.id]) } : {}),
    ...(u.side === "client" && isCompany(u.company) ? { company: u.company } : {}),
  }));
  const extra = ORG_ONLY.map((p): Person => ({ id: p.id, name: p.name, side: "firm", role: ch(p.id).role ?? p.role, active: true, team: teamOf(p.id, p.team) }));
  return [...fromUsers.filter((p) => p.side !== "client"), ...extra, ...fromUsers.filter((p) => p.side === "client")];
}
export const personById = (people: Person[], id: string) => people.find((p) => p.id === id);

/** What changes for a person moving from role a to role b, module by module. */
export function roleChangeEffects(m: Matrix, a: PermRole, b: PermRole): { module: ModuleId; effects: Effect[] }[] {
  return MODULES.map((mod) => ({ module: mod, effects: effectsOf(m[a][mod], m[b][mod]) })).filter((x) => x.effects.length > 0);
}
/** Separation-of-duties conflicts a person would have with a role. */
export const personConflicts = (m: Matrix, r: PermRole) => conflictsOf(m, [r]);
