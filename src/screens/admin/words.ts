// Shared wording helpers of the admin tabs (#115, #112): effects of a change, cells and limits, in the admin namespace.
import type { TFunction } from "i18next";
import type { Cell, Effect, ModuleId, PermRole } from "@/lib/permissions";
import { limitOf } from "@/lib/permissions";

export interface Words { t: TFunction; money: (n: number) => string }

/** "Marko Ilić loses approve on Supplier invoices above 500,000 RSD". */
export function effectText({ t, money }: Words, name: string, mod: ModuleId, e: Effect): string {
  const module = t(`perm.mod.${mod}`);
  const was = e.was === undefined ? "" : e.was === null ? t("admin:perm.noLimit") : money(e.was);
  if (e.kind === "gainsApprove" && typeof e.limit === "number") return t("admin:perm.fx.gainsApproveUpTo", { name, module, limit: money(e.limit) });
  return t(`perm.fx.${e.kind}`, { name, module, limit: typeof e.limit === "number" ? money(e.limit) : "", was });
}

/** The words of a cell: level and, for an approval, the limit. */
export function cellText({ t, money }: Words, c: Cell): { level: string; limit?: string } {
  const lim = limitOf(c);
  return { level: t(`perm.level.${c.level}`), ...(typeof lim === "number" ? { limit: t("admin:perm.upTo", { limit: money(lim) }) } : {}) };
}

export const roleText = (t: TFunction, r: PermRole) => t(`perm.role.${r}`);
export const GLYPH: Record<Cell["level"], string> = { none: "–", view: "◯", edit: "✎", approve: "✓", administer: "★" };
