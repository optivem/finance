import { localeOf } from "@/i18n";
// Invented roles and approval limits (#27). Port of app/shared/roles.js: the chosen "Try it as" role lives in
// localStorage under the same key ("demo-role"), so the vanilla roles page and these screens agree.
import { useEffect, useState } from "react";
import { q, roleName, verbOf, type Lang } from "./text";

export const ROLE_KEY = "demo-role";
export const LIMIT = 200000; // RSD per payment for an approver; above it a second approver is needed
export const ROLES = ["owner", "accountant", "approver", "advisor"] as const;
export type Role = (typeof ROLES)[number];
export type RefusalWhy = "role" | "limit" | "decide";
export type RefusedAction = "approve" | "reject" | "undo" | "bulk";

// approve: 0 = no right, number = limit per payment (Infinity = none)
const P: Record<Role, { post: number; approve: number }> = {
  owner: { post: 1, approve: Infinity },
  accountant: { post: 1, approve: 0 },
  approver: { post: 0, approve: LIMIT },
  advisor: { post: 0, approve: 0 },
};

export function getRole(): Role {
  try { const v = localStorage.getItem(ROLE_KEY); return (ROLES as readonly string[]).includes(v ?? "") ? (v as Role) : "owner"; } catch { return "owner"; }
}
export function setRole(r: Role) {
  try { localStorage.setItem(ROLE_KEY, r); } catch { /* ignore */ }
  document.dispatchEvent(new CustomEvent("roles-change", { detail: r }));
}
/** Current role; re-renders when it changes here or in another tab. */
export function useRole(): Role {
  const [role, set] = useState<Role>(getRole);
  useEffect(() => {
    const f = () => set(getRole());
    document.addEventListener("roles-change", f);
    window.addEventListener("storage", f);
    return () => { document.removeEventListener("roles-change", f); window.removeEventListener("storage", f); };
  }, []);
  return role;
}

/** check(role, "approve", amountRsd) / check(role, "decide") -> { ok, why } */
export function check(role: Role, action: "approve" | "decide", amount = 0): { ok: boolean; why: RefusalWhy | null } {
  const p = P[role];
  if (action === "approve") {
    if (!p.approve) return { ok: false, why: "role" };
    return amount > p.approve ? { ok: false, why: "limit" } : { ok: true, why: null };
  }
  return p.post || p.approve ? { ok: true, why: null } : { ok: false, why: "decide" };
}

const money = (n: number, lang: Lang) => new Intl.NumberFormat(localeOf(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Visible reason for a failed check. */
export function reason(role: Role, why: RefusalWhy | null, lang: Lang): string {
  if (why === "limit") return q(lang, "limitText", money(LIMIT, lang));
  return q(lang, why === "decide" ? "noDecide" : "noApprove", roleName(lang, role));
}

export interface RefusedEntry { role: Role; action: RefusedAction; why: RefusalWhy; label: string }
/** Audit line text for a refused attempt. */
export function refusedText(e: RefusedEntry, lang: Lang): string {
  return q(lang, "refusedLine", roleName(lang, e.role), verbOf(lang, e.action), e.label || "", reason(e.role, e.why, lang));
}
