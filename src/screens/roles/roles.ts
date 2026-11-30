// Invented roles and approval limits (#27). The chosen "Try it as" role lives in localStorage under "demo-role"
// (the plain role id, same key and value as the vanilla app/shared/roles.js), defaults to owner so the demos work
// unchanged, and is read by supplier invoices and bank reconciliation. Names and descriptions live in
// src/screens/roles/i18n (namespace "roles"), under names.<role>, acts.<action> and desc.<role>.

export const ROLE_KEY = "demo-role";
export const LIMIT = 200000; // RSD per payment for an approver; above it a second approver is needed

export type Role = "owner" | "accountant" | "approver" | "advisor";
/** "admin": the super administrator (#89), shown in the matrix but not a "Try it as" role (it is a sign-in of its own). */
export type RoleOrAi = Role | "admin" | "ai";
export type Action = "post" | "approve" | "vat" | "export";

export const ROLES: readonly Role[] = ["owner", "accountant", "approver", "advisor"]; // selectable
export const ALL: readonly RoleOrAi[] = [...ROLES, "admin", "ai"];
export const ACTIONS: readonly Action[] = ["post", "approve", "vat", "export"];

// approve: 0 = no right, number = limit per payment (Infinity = none); the others: 1 = may, 0 = may not
export const PERMS: Record<RoleOrAi, Record<Action, number>> = {
  owner: { post: 1, approve: Infinity, vat: 1, export: 1 },
  accountant: { post: 1, approve: 0, vat: 1, export: 1 },
  approver: { post: 0, approve: LIMIT, vat: 0, export: 1 },
  advisor: { post: 0, approve: 0, vat: 0, export: 0 },
  // Runs users, clients and connections; approves nothing and posts nothing, so there is no approval limit to set.
  admin: { post: 0, approve: 0, vat: 0, export: 1 },
  ai: { post: 0, approve: 0, vat: 0, export: 0 },
};

export function getRole(): Role {
  try { const v = localStorage.getItem(ROLE_KEY); return (ROLES as readonly string[]).includes(v ?? "") ? (v as Role) : "owner"; } catch { return "owner"; }
}

/** Stores the role and tells other listeners (the vanilla screens listen to the same "roles-change" event). */
export function setRole(r: Role) {
  try { localStorage.setItem(ROLE_KEY, r); } catch { /* ignore */ }
  document.dispatchEvent(new CustomEvent("roles-change", { detail: r }));
}

/** check(role, "approve", amountRsd) -> { ok, why: "role" | "limit" | null }; "decide" asks whether the role may decide on suggestions at all. */
export function check(role: RoleOrAi, action: Action | "decide", amount = 0): { ok: boolean; why: "role" | "limit" | "decide" | null } {
  const p = PERMS[role];
  if (action === "approve") {
    if (!p.approve) return { ok: false, why: "role" };
    return amount > p.approve ? { ok: false, why: "limit" } : { ok: true, why: null };
  }
  if (action === "decide") return p.post || p.approve ? { ok: true, why: null } : { ok: false, why: "decide" };
  return p[action] ? { ok: true, why: null } : { ok: false, why: "role" };
}
