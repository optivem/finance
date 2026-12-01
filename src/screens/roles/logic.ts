// The rules of the Roles screen: rights read from the shared matrix, the chosen "Try it as" role, and the rights check.

import { DEFAULT_MATRIX, allows, limitOf, type Matrix, type PermRole } from "@/lib/permissions";
import { MATRIX_ROLE, ROLES, ROLE_KEY, type Action, type Role, type RoleOrAi } from "./data";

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

/** One matrix cell, before translation: a yes/no right, no approval limit, or a limit per payment (a second approver above it). */
export type Cell = { kind: "yes" | "no" | "unlimited" } | { kind: "upTo"; limit: number };
export function cellOf(p: number | null, a: Action): Cell {
  if (a !== "approve") return { kind: p ? "yes" : "no" };
  if (p === null || p === Infinity) return { kind: "unlimited" };
  if (!p) return { kind: "no" };
  return { kind: "upTo", limit: p };
}

/** Row classes: the role being tried, and the AI assistant's row. */
export const rowClass = (r: RoleOrAi, cur: Role) => [r === cur ? "cur" : "", r === "ai" ? "ai" : ""].filter(Boolean).join(" ");
