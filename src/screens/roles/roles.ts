// Invented roles and approval limits (#27). The chosen "Try it as" role lives in localStorage under "demo-role"
// (the plain role id, same key and value as the vanilla app/shared/roles.js), defaults to owner so the demos work
// unchanged, and is read by supplier invoices and bank reconciliation. Names and descriptions live in
// src/screens/roles/i18n (namespace "roles"), under names.<role>, acts.<action> and desc.<role>.

import { DEFAULT_MATRIX, PAYMENT_LIMIT, allows, limitOf, type Matrix, type PermRole } from "@/lib/permissions";

export const ROLE_KEY = "demo-role";
export const LIMIT = PAYMENT_LIMIT; // RSD per payment for an approver; above it a second approver is needed

export type Role = "owner" | "accountant" | "approver" | "advisor";
/** "admin": the super administrator (#89), shown in the matrix but not a "Try it as" role (it is a sign-in of its own). */
export type RoleOrAi = Role | "admin" | "ai";
export type Action = "post" | "approve" | "vat" | "export";

export const ROLES: readonly Role[] = ["owner", "accountant", "approver", "advisor"]; // selectable
export const ALL: readonly RoleOrAi[] = [...ROLES, "admin", "ai"];
export const ACTIONS: readonly Action[] = ["post", "approve", "vat", "export"];

/** The role of the shared matrix (src/lib/permissions.ts, #115) each row of this screen reads. */
export const MATRIX_ROLE: Record<Exclude<RoleOrAi, "ai">, PermRole> = { owner: "partner", accountant: "accountant", approver: "reviewer", advisor: "cfo", admin: "admin" };

/** This screen's four actions read from the matrix: post = edit bookkeeping, approve = approve payments (with the limit),
 *  VAT = edit VAT, export = view reports. approve: 0 = no right, number = limit per payment (Infinity = none); the others 1 / 0.
 *  The AI assistant is not in the matrix: it never holds a right. */
export function permsFrom(m: Matrix): Record<RoleOrAi, Record<Action, number>> {
  const one = (r: PermRole): Record<Action, number> => {
    const lim = limitOf(m[r].payments);
    return {
      post: allows(m[r].bookkeeping.level, "edit") ? 1 : 0,
      approve: lim === undefined ? 0 : lim === null ? Infinity : lim,
      vat: allows(m[r].vat.level, "edit") ? 1 : 0,
      export: allows(m[r].reports.level, "view") ? 1 : 0,
    };
  };
  return {
    ...(Object.fromEntries(Object.entries(MATRIX_ROLE).map(([k, r]) => [k, one(r)])) as Record<Exclude<RoleOrAi, "ai">, Record<Action, number>>),
    ai: { post: 0, approve: 0, vat: 0, export: 0 },
  };
}
export const PERMS: Record<RoleOrAi, Record<Action, number>> = permsFrom(DEFAULT_MATRIX);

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
