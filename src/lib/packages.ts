// Service packages per client (#112): what the firm sells each client. A client has one base package and any add-ons;
// the modules they include decide what the client view shows (#83, #88), which connectors the client setup (#84)
// offers, and the monthly fee the firm's billing (#92) will charge (`packageFee`, `feeOf`). Names and prices are made up.
// Changes are saved in the admin state as `pkg:<client>` (a list of changes, each with its effective date) and logged.
// Words live in the admin namespace under pkg.name.<id>.
import { CLIENT_IDS, NEW_CLIENT_IDS, type AnyClientId } from "./clients";
import { CONN_NOW } from "./connectors";
import type { ModuleId } from "./permissions";
import type { Who } from "./session";

export const BASES = ["basic", "plus"] as const;
export type BaseId = (typeof BASES)[number];
export const ADDONS = ["payroll", "reminders", "portal", "group"] as const;
export type AddonId = (typeof ADDONS)[number];
export type PackageId = BaseId | AddonId;

/** Modules each package brings; monthly fee in RSD, without VAT (made up). */
export const PACKAGES: Record<PackageId, { kind: "base" | "addon"; modules: ModuleId[]; fee: number }> = {
  basic: { kind: "base", modules: ["bookkeeping", "vat", "documents", "users"], fee: 45000 },
  plus: { kind: "base", modules: ["bookkeeping", "vat", "documents", "users", "supplierInvoices", "payments", "reports"], fee: 78000 },
  payroll: { kind: "addon", modules: ["payroll"], fee: 18000 },
  reminders: { kind: "addon", modules: ["reminders"], fee: 9000 },
  portal: { kind: "addon", modules: ["portal"], fee: 12000 },
  group: { kind: "addon", modules: ["group"], fee: 24000 },
};

export interface Subscription { base: BaseId; addons: AddonId[] }
/** One change of a client's package, effective from `from` (ISO date). */
export interface PackageChange extends Subscription { from: string }
export interface ClientPackage extends Subscription { /** Start of the first package. */ start: string; /** Effective date of the package in force. */ since: string; /** A change waiting for its date. */ next?: PackageChange }

/** The demo's today (the connectors' clock). */
export const TODAY = CONN_NOW.slice(0, 10);

/** Each client's package at the start of the demo (made up). */
export const SEED_PACKAGES: Record<AnyClientId, PackageChange> = {
  c1: { base: "plus", addons: ["payroll", "reminders", "portal"], from: "2024-01-01" },
  c2: { base: "plus", addons: ["portal"], from: "2024-03-01" },
  c3: { base: "plus", addons: ["payroll", "portal"], from: "2025-02-01" },
  c4: { base: "basic", addons: [], from: "2023-09-01" },
  c5: { base: "plus", addons: ["payroll", "reminders", "portal", "group"], from: "2022-05-01" },
  c6: { base: "plus", addons: ["portal"], from: "2025-06-01" },
  n1: { base: "basic", addons: ["portal"], from: "2026-12-01" },
  n2: { base: "basic", addons: [], from: "2026-12-01" },
  n3: { base: "plus", addons: ["portal"], from: "2027-01-01" },
};
export const PACKAGE_CLIENTS: AnyClientId[] = [...CLIENT_IDS, ...NEW_CLIENT_IDS];

export const pkgKey = (c: AnyClientId) => `pkg:${c}`;
const isBase = (v: unknown): v is BaseId => (BASES as readonly unknown[]).includes(v);
const isAddon = (v: unknown): v is AddonId => (ADDONS as readonly unknown[]).includes(v);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** The saved changes of a client, oldest first (anything of the wrong shape is ignored). */
export function changesOf(c: AnyClientId, decisions: Record<string, unknown> | null | undefined): PackageChange[] {
  const v = decisions?.[pkgKey(c)];
  const list = Array.isArray(v) ? v : [];
  const ok = list.filter((x): x is PackageChange => typeof x === "object" && x !== null && isBase(x.base) && Array.isArray(x.addons) && x.addons.every(isAddon) && isDate(x.from));
  return [SEED_PACKAGES[c], ...ok];
}

/** The package in force on `day` (default the demo's today), and the next change waiting for its date. */
export function packageOf(c: AnyClientId, decisions: Record<string, unknown> | null | undefined, day = TODAY): ClientPackage {
  const all = changesOf(c, decisions);
  // A later change with the same or an earlier date replaces an earlier one: the last one saved wins.
  const due = all.filter((x) => x.from <= day);
  const cur = due.length ? due.reduce((a, b) => (b.from >= a.from ? b : a)) : all[0];
  const waiting = all.filter((x) => x.from > day && x !== cur).sort((a, b) => a.from.localeCompare(b.from));
  return { base: cur.base, addons: ADDONS.filter((a) => cur.addons.includes(a)), start: all[0].from, since: cur.from, ...(waiting.length ? { next: waiting[waiting.length - 1] } : {}) };
}

/** Modules of a package. */
export const modulesOf = (s: Subscription): ModuleId[] => [...new Set([...PACKAGES[s.base].modules, ...s.addons.flatMap((a) => PACKAGES[a].modules)])];
export const includes = (s: Subscription, m: ModuleId) => modulesOf(s).includes(m);
/** Monthly fee of a package in RSD (base plus add-ons): what the firm's billing (#92) charges. */
export const packageFee = (s: Subscription): number => PACKAGES[s.base].fee + s.addons.reduce((n, a) => n + PACKAGES[a].fee, 0);
/** The monthly fee of a client on a day (for billing, #92). */
export const feeOf = (c: AnyClientId, decisions: Record<string, unknown> | null | undefined, day = TODAY) => packageFee(packageOf(c, decisions, day));
/** The cheapest package (base or add-on) that brings a module: the "available in …" hint. */
export function packageWith(m: ModuleId): PackageId | null {
  const all = (Object.keys(PACKAGES) as PackageId[]).filter((p) => PACKAGES[p].modules.includes(m));
  return all.sort((a, b) => PACKAGES[a].fee - PACKAGES[b].fee)[0] ?? null;
}

/** The module a connector of the client setup serves: the ERP feeds bookkeeping, SEF the VAT, the bank the payments. */
export const SYSTEM_MODULE: Record<"erp" | "bank" | "sef", ModuleId> = { erp: "bookkeeping", bank: "payments", sef: "vat" };
/** Does the client's package offer a connector of this kind? A system already chosen stays listed so it can be removed. */
export function offersSystem(c: AnyClientId, kind: string, decisions: Record<string, unknown> | null | undefined, chosen = false): boolean {
  if (chosen) return true;
  const m = SYSTEM_MODULE[kind as keyof typeof SYSTEM_MODULE];
  return !m || includes(packageOf(c, decisions), m);
}

/** Who may change packages: the super administrator and partners (and a visitor who has not signed in, to explore). */
export const mayChangePackages = (w: Who | null) => !w || w.side === "admin" || (w.side === "firm" && w.role === "partner");

/** Checks a change; returns null or what was seen and what was expected (#108). */
export function changeProblem(c: AnyClientId, next: PackageChange, decisions: Record<string, unknown> | null | undefined):
  { key: "errDate" | "errBefore" | "errSame"; got: string; min?: string } | null {
  if (!isDate(next.from)) return { key: "errDate", got: next.from };
  const p = packageOf(c, decisions, next.from);
  if (next.from < p.start) return { key: "errBefore", got: next.from, min: p.start };
  if (p.base === next.base && p.addons.length === next.addons.length && p.addons.every((a) => next.addons.includes(a))) return { key: "errSame", got: next.from };
  return null;
}
