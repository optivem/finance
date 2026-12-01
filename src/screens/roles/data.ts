// Invented roles and approval limits (#27). The chosen "Try it as" role lives in localStorage under "demo-role"
// (the plain role id, same key and value as the vanilla app/shared/roles.js), defaults to owner so the demos work
// unchanged, and is read by supplier invoices and bank reconciliation. Names and descriptions live in
// src/screens/roles/i18n (namespace "roles"), under names.<role>, acts.<action> and desc.<role>.

import { PAYMENT_LIMIT, type PermRole } from "@/lib/permissions";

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
