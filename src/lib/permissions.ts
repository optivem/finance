// Roles, modules, actions and approval limits (#115): the one definition the whole demo reads. The admin's Permissions
// tab changes cells (saved in the admin state as `perm:<role>:<module>`), and the Roles screen (#27), the sign-in roles
// (#88, src/lib/session.ts and the start screen) and the client view's sections all read the matrix with those changes
// applied, so a change here really changes what a signed-in role sees. Every role and amount is made up.
// Words live in the admin namespace: perm.role.<role>, perm.mod.<module>, perm.level.<level>.
import { useEffect, useState } from "react";
import { api, DEMO_RESET_EVENT } from "./api";
import type { Who } from "./session";

/** The rights in one cell. `edit` = prepare (post, create, enter), `approve` = approve what others prepared,
 *  `administer` = both plus settings. Edit and approve are separate on purpose (separation of duties). */
export const LEVELS = ["none", "view", "edit", "approve", "administer"] as const;
export type Level = (typeof LEVELS)[number];
export type PermAction = "view" | "edit" | "approve" | "administer";

export const MODULES = ["bookkeeping", "vat", "documents", "supplierInvoices", "payments", "reports", "payroll", "reminders", "portal", "group", "users"] as const;
export type ModuleId = (typeof MODULES)[number];
/** Modules whose approvals carry an amount: the approve cell holds a limit per item in RSD (null = no limit). */
export const LIMIT_MODULES: readonly ModuleId[] = ["supplierInvoices", "payments", "payroll"];

/** Firm roles, then client roles. Ids match the users' roles (src/lib/users.ts) plus the manager. */
export const PERM_ROLES = ["partner", "manager", "accountant", "reviewer", "cfo", "admin", "client-admin", "client-cfo", "client-user"] as const;
export type PermRole = (typeof PERM_ROLES)[number];
export const ROLE_SIDE: Record<PermRole, "firm" | "admin" | "client"> = {
  partner: "firm", manager: "firm", accountant: "firm", reviewer: "firm", cfo: "firm", admin: "admin",
  "client-admin": "client", "client-cfo": "client", "client-user": "client",
};
/** The roles offered on the start screen (#88). The manager is in the org chart and the matrix but has no demo sign-in. */
export const SIGNIN_FIRM_ROLES = ["accountant", "reviewer", "partner", "cfo"] as const;
export const SIGNIN_CLIENT_ROLES = ["admin", "cfo", "user"] as const;

/** Approval limit per payment of a reviewer (the Roles screen's approver, #27); above it a second approver signs. */
export const PAYMENT_LIMIT = 200000;

export interface Cell { level: Level; /** RSD per item for an approve or administer cell of a limit module; null = no limit. */ limit?: number | null }
export type Matrix = Record<PermRole, Record<ModuleId, Cell>>;

type RowSpec = Partial<Record<ModuleId, Level | [Level, number | null]>>;
const row = (spec: RowSpec): Record<ModuleId, Cell> =>
  Object.fromEntries(MODULES.map((m) => {
    const v = spec[m] ?? "none";
    return [m, Array.isArray(v) ? { level: v[0], limit: v[1] } : { level: v }];
  })) as Record<ModuleId, Cell>;

/** The starting matrix (made up). */
export const DEFAULT_MATRIX: Matrix = {
  partner: row({ bookkeeping: "approve", vat: "administer", documents: "edit", supplierInvoices: ["approve", null], payments: ["approve", null], reports: "approve", payroll: ["approve", null], reminders: "approve", portal: "edit", group: "approve", users: "view" }),
  manager: row({ bookkeeping: "approve", vat: "approve", documents: "edit", supplierInvoices: ["approve", 1000000], payments: ["approve", 1000000], reports: "approve", payroll: ["approve", 5000000], reminders: "approve", portal: "edit", group: "view", users: "view" }),
  accountant: row({ bookkeeping: "edit", vat: "edit", documents: "edit", supplierInvoices: "edit", payments: "edit", reports: "view", payroll: "edit", reminders: "edit", portal: "edit" }),
  reviewer: row({ bookkeeping: "approve", vat: "approve", documents: "view", supplierInvoices: ["approve", 500000], payments: ["approve", PAYMENT_LIMIT], reports: "view", payroll: "view", reminders: "approve", portal: "view" }),
  cfo: row({ bookkeeping: "view", vat: "view", documents: "view", supplierInvoices: "view", payments: "view", reports: "view", payroll: "view", reminders: "view", portal: "view", group: "view" }),
  admin: row({ reports: "view", users: "administer" }),
  "client-admin": row({ bookkeeping: "view", vat: "view", documents: "edit", supplierInvoices: ["approve", null], payments: ["approve", null], reports: "view", payroll: "view", reminders: "approve", portal: "edit", group: "view", users: "administer" }),
  "client-cfo": row({ bookkeeping: "view", vat: "view", documents: "edit", supplierInvoices: ["approve", 1000000], payments: ["approve", 1000000], reports: "view", payroll: "view", reminders: "approve", portal: "edit", group: "view" }),
  "client-user": row({ documents: "edit", portal: "edit" }),
};

// ---- Saved changes (admin state) ----
export const permKey = (r: PermRole, m: ModuleId) => `perm:${r}:${m}`;
const isLevel = (v: unknown): v is Level => (LEVELS as readonly unknown[]).includes(v);
export const isPermRole = (v: unknown): v is PermRole => (PERM_ROLES as readonly unknown[]).includes(v);
export const isModule = (v: unknown): v is ModuleId => (MODULES as readonly unknown[]).includes(v);

/** The matrix with the saved changes applied (anything of the wrong shape is ignored). */
export function matrixNow(decisions: Record<string, unknown> | null | undefined): Matrix {
  const m = Object.fromEntries(PERM_ROLES.map((r) => [r, { ...DEFAULT_MATRIX[r] }])) as Matrix;
  for (const [k, v] of Object.entries(decisions ?? {})) {
    const [p, r, mod] = k.split(":");
    if (p !== "perm" || !isPermRole(r) || !isModule(mod) || typeof v !== "object" || v === null) continue;
    const c = v as Cell;
    if (!isLevel(c.level)) continue;
    m[r][mod] = { level: c.level, ...(LIMIT_MODULES.includes(mod) ? { limit: typeof c.limit === "number" && c.limit >= 0 ? c.limit : null } : {}) };
  }
  return m;
}

/** May a level do an action? Edit and approve are separate; administer holds both. */
export function allows(level: Level, action: PermAction): boolean {
  if (action === "view") return level !== "none";
  if (action === "edit") return level === "edit" || level === "administer";
  if (action === "approve") return level === "approve" || level === "administer";
  return level === "administer";
}
/** may(matrix, role, module, action, amount?) — with an amount, an approval also needs to be within the cell's limit. */
export function may(m: Matrix, r: PermRole, mod: ModuleId, action: PermAction, amount?: number): boolean {
  const c = m[r][mod];
  if (!allows(c.level, action)) return false;
  if (action === "approve" && amount !== undefined && typeof c.limit === "number") return amount <= c.limit;
  return true;
}
/** The approval limit of a cell: a number, null = no limit, undefined = no approval right. */
export const limitOf = (c: Cell): number | null | undefined => (allows(c.level, "approve") ? (typeof c.limit === "number" ? c.limit : null) : undefined);

// ---- Separation of duties ----
/** Who prepares may not approve the same thing: payments (prepare / approve), supplier invoices (create / approve),
 *  journal entries (post / approve). A cell at `administer` on these modules would give one person both. */
export const SOD: readonly { module: ModuleId; duty: "payment" | "supplier" | "journal" }[] = [
  { module: "payments", duty: "payment" }, { module: "supplierInvoices", duty: "supplier" }, { module: "bookkeeping", duty: "journal" },
];
export interface SodConflict { role: PermRole; module: ModuleId; duty: "payment" | "supplier" | "journal"; level: Level }
export function conflictsOf(m: Matrix, roles: readonly PermRole[] = PERM_ROLES): SodConflict[] {
  return roles.flatMap((r) => SOD.filter((s) => allows(m[r][s.module].level, "edit") && allows(m[r][s.module].level, "approve"))
    .map((s) => ({ role: r, module: s.module, duty: s.duty, level: m[r][s.module].level })));
}

// ---- Effect of a change, per person holding the role ----
export type EffectKind = "gainsAccess" | "losesAccess" | "gainsEdit" | "losesEdit" | "gainsApprove" | "losesApprove" | "limitDown" | "limitUp" | "limitNone" | "gainsAdmin" | "losesAdmin";
export interface Effect { kind: EffectKind; limit?: number | null; was?: number | null }
/** What changes for a holder of the role when a cell goes from `a` to `b`. */
export function effectsOf(a: Cell, b: Cell): Effect[] {
  const out: Effect[] = [];
  const pair = (act: PermAction, gain: EffectKind, lose: EffectKind) => {
    const x = allows(a.level, act), y = allows(b.level, act);
    if (!x && y) out.push({ kind: gain }); else if (x && !y) out.push({ kind: lose });
  };
  pair("view", "gainsAccess", "losesAccess");
  pair("edit", "gainsEdit", "losesEdit");
  pair("approve", "gainsApprove", "losesApprove");
  pair("administer", "gainsAdmin", "losesAdmin");
  const la = limitOf(a), lb = limitOf(b);
  if (la !== undefined && lb !== undefined && la !== lb) {
    if (lb === null) out.push({ kind: "limitNone", was: la });
    else if (la === null || lb < la) out.push({ kind: "limitDown", limit: lb, was: la });
    else out.push({ kind: "limitUp", limit: lb, was: la });
  } else if (la === undefined && typeof lb === "number") {
    const i = out.findIndex((e) => e.kind === "gainsApprove");
    if (i >= 0) out[i] = { kind: "gainsApprove", limit: lb };
  }
  return out;
}

/** The matrix role a signed-in person acts with. */
export function permRoleOf(w: Who): PermRole {
  if (w.side === "admin") return "admin";
  if (w.side === "firm") return w.role;
  return `client-${w.role}`;
}

/** Modules a role may at least view. */
export const visibleModules = (m: Matrix, r: PermRole): ModuleId[] => MODULES.filter((mod) => allows(m[r][mod].level, "view"));

/**
 * The admin's saved decisions, loaded from GET /api/admin, for screens that do not load the admin page themselves
 * (start screen, client setup). `null` while loading; reloads after "Reset demo data".
 */
export function useAdminDecisions(): Record<string, unknown> | null {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => api.admin.get().then((dto) => { if (on) setD((dto.state?.decisions as Record<string, unknown> | undefined) ?? {}); }).catch(() => { if (on) setD({}); });
    void load();
    window.addEventListener(DEMO_RESET_EVENT, load);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, load); };
  }, []);
  return d;
}
