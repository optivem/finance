// Simulated sign-in (#88, #89, #145): who is using the demo. No password, no e-mail: a visitor starts as the default person
// and switches from the user menu (or the start screen). Kept in localStorage under "demo-signin" like the language, so a
// reload keeps it; "Reset demo data" returns to the default person.
// Every person is made up. The super administrator (#89) can "view as" any user; that adds `viewingAs` and a banner.
import { useSyncExternalStore } from "react";
import type { Role } from "@/screens/roles/data";
import { setRole } from "@/screens/roles/logic";
import { SIGNIN_CLIENT_ROLES, SIGNIN_FIRM_ROLES } from "./permissions";

export const SIGNIN_KEY = "demo-signin";
/** The made-up accounting firm that runs the system (also the client view's branding, #83). */
export const FIRM_NAME = "Lastavica Konto";

/** The sign-in roles come from the one definition of roles and rights (src/lib/permissions.ts, #115). */
export const FIRM_ROLES = SIGNIN_FIRM_ROLES;
export type FirmRole = (typeof FIRM_ROLES)[number];
export const CLIENT_ROLES = SIGNIN_CLIENT_ROLES;
export type ClientRole = (typeof CLIENT_ROLES)[number];
/** The three client companies a client can sign in for (ids from src/lib/clients.ts). */
export const COMPANIES = ["c1", "c3", "c5"] as const;
export type CompanyId = (typeof COMPANIES)[number];
export const isCompany = (v: unknown): v is CompanyId => (COMPANIES as readonly unknown[]).includes(v);

/** Who is signed in. `name` is the person shown in the header chip. */
export type Who =
  | { side: "firm"; role: FirmRole; name: string }
  | { side: "client"; role: ClientRole; company: CompanyId; name: string }
  | { side: "admin"; name: string };
export interface Session { who: Who; /** Set while the super administrator looks at the demo as another user. */ viewingAs?: Who }

// ---- The made-up people of the sign-in ----
export const FIRM_PEOPLE: Record<FirmRole, string> = { accountant: "Ana Petrović", reviewer: "Marko Ilić", partner: "Vesna Kostić", cfo: "Dušan Stojanović" };
export const CLIENT_PEOPLE: Record<CompanyId, Record<ClientRole, string>> = {
  c1: { admin: "Milan Jovanović", cfo: "Jelena Marković", user: "Ivana Tomić" },
  c3: { admin: "Petar Nikolić", cfo: "Sanja Popović", user: "Luka Đorđević" },
  c5: { admin: "Zoran Pavlović", cfo: "Maja Stanković", user: "Nina Ristić" },
};
export const ADMIN_PERSON = "Bojan Lazić";
/** The firm roles on the Roles screen (#27) each sign-in role acts with: reviewer = approver, partner = owner, firm CFO = read-only advisor. */
export const ROLES_SCREEN_ROLE: Record<FirmRole, Role> = { accountant: "accountant", reviewer: "approver", partner: "owner", cfo: "advisor" };

// ---- Reading and checking the stored choice ----
const isWho = (v: unknown): v is Who => {
  if (typeof v !== "object" || v === null) return false;
  const w = v as Record<string, unknown>;
  if (typeof w.name !== "string" || !w.name.trim()) return false;
  if (w.side === "admin") return true;
  if (w.side === "firm") return (FIRM_ROLES as readonly unknown[]).includes(w.role);
  if (w.side === "client") return (CLIENT_ROLES as readonly unknown[]).includes(w.role) && isCompany(w.company);
  return false;
};
/** Parses a stored value; anything of the wrong shape counts as "not signed in". */
export function parseSession(raw: string | null): Session | null {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    if (typeof v !== "object" || v === null || !isWho((v as Session).who)) return null;
    const s = v as Session;
    return { who: s.who, ...(s.who.side === "admin" && isWho(s.viewingAs) ? { viewingAs: s.viewingAs } : {}) };
  } catch { return null; }
}

const EVENT = "demo-signin-change";
let cacheRaw: string | null | undefined, cache: Session | null = null;
const read = (): string | null => { try { return localStorage.getItem(SIGNIN_KEY); } catch { return null; } };
export function getSession(): Session | null {
  const raw = read();
  if (raw !== cacheRaw) { cacheRaw = raw; cache = parseSession(raw); }
  return cache;
}
function write(s: Session | null) {
  try { if (s) localStorage.setItem(SIGNIN_KEY, JSON.stringify(s)); else localStorage.removeItem(SIGNIN_KEY); } catch { /* storage blocked: only this page view knows */ }
  window.dispatchEvent(new Event(EVENT));
}
const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener("storage", fn); };
};
/** The stored session (or null), re-rendering on every change. */
export const useSession = () => useSyncExternalStore(subscribe, getSession, () => null);
/** The person whose eyes the screens use: the viewed-as user while the admin views as someone, else the signed-in user. */
export const actingWho = (s: Session | null): Who | null => s?.viewingAs ?? s?.who ?? null;
/** The client company the acting user belongs to (screens scope to it), or null for the firm, the admin and no sign-in. */
export const companyScope = (s: Session | null): CompanyId | null => { const w = actingWho(s); return w?.side === "client" ? w.company : null; };

/** Where each sign-in lands. Firm CFO: the firm's own time and billing (#92); a client CFO: the CFO dashboard. */
export function landingOf(w: Who): string {
  if (w.side === "admin") return "/admin/";
  if (w.side === "firm") return w.role === "cfo" ? "/firm-billing/" : "/";
  return w.role === "cfo" ? "/cfo-dashboard/" : "/client-view/";
}

// ---- Changing it; each change also goes to the system audit log (POST /api/admin/decisions, entries only) ----
export type AccessAction = "signedIn" | "switchedCompany" | "viewAs" | "viewAsEnd";
export interface AccessEntry { id: string; action: AccessAction; by: string; client?: string; subject: string }
async function logAccess(e: AccessEntry) {
  try {
    await fetch("/api/admin/decisions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: e.id, action: e.action, meta: { entries: [e] } }) });
  } catch { /* the log is best-effort in the demo */ }
}
const subjectOf = (w: Who) => (w.side === "admin" ? "admin" : w.side === "firm" ? `firm:${w.role}` : `client:${w.company}:${w.role}`);

export function signIn(w: Who) {
  const before = getSession();
  const prev = before?.who;
  write({ who: w });
  if (w.side === "firm") setRole(ROLES_SCREEN_ROLE[w.role]);
  // Signing in for another company than before (same or other person) is a company switch.
  const switched = prev?.side === "client" && w.side === "client" && prev.company !== w.company;
  void logAccess({ id: subjectOf(w), action: switched ? "switchedCompany" : "signedIn", by: w.name, subject: subjectOf(w), ...(w.side === "client" ? { client: w.company } : {}) });
}
export function startViewAs(w: Who) {
  const s = getSession();
  const admin = s?.who.side === "admin" ? s.who : { side: "admin" as const, name: ADMIN_PERSON };
  write({ who: admin, viewingAs: w });
  void logAccess({ id: subjectOf(w), action: "viewAs", by: admin.name, subject: `${w.name}|${subjectOf(w)}`, ...(w.side === "client" ? { client: w.company } : {}) });
}
export function stopViewAs() {
  const s = getSession();
  if (!s) return;
  const w = s.viewingAs;
  write({ who: s.who });
  if (w) void logAccess({ id: subjectOf(w), action: "viewAsEnd", by: s.who.name, subject: `${w.name}|${subjectOf(w)}`, ...(w.side === "client" ? { client: w.company } : {}) });
}
/** Switching person from the user menu (#145): ends any "view as" (logged), then signs in as `w` (logged). */
export function switchPerson(w: Who) {
  if (getSession()?.viewingAs) stopViewAs();
  signIn(w);
}

// ---- The default person (#145): there is always somebody signed in ----
/** Ana Petrović, the firm's accountant: she drives the month-end story. */
export const DEFAULT_WHO: Who = { side: "firm", role: "accountant", name: FIRM_PEOPLE.accountant };
/** Signs in as the default person without an access-log entry (no one chose anything): a first visit, a deep link, a reset. */
export function signInDefault() {
  write({ who: DEFAULT_WHO });
  setRole(ROLES_SCREEN_ROLE.accountant);
}
// A first visit or a deep link with no session: sign in before the first screen renders, so no screen sees "nobody".
try {
  if (typeof window !== "undefined" && !getSession()) { localStorage.setItem(SIGNIN_KEY, JSON.stringify({ who: DEFAULT_WHO })); setRole(ROLES_SCREEN_ROLE.accountant); }
} catch { /* storage blocked: the start screen stays the fallback */ }
/** Logs a company switch made inside the client view (firm side or no sign-in). */
export const logCompanySwitch = (by: string, company: string) => logAccess({ id: company, action: "switchedCompany", by, subject: company, client: company });
