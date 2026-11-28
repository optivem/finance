import { LEGACY_SCREENS } from "./legacy-screens";

// Every module of the workspace, once, grouped by business area (sidebar and home follow this order).
// Titles live in common.json under modules.<slug>, explainer text in topics.json under items.<slug>.
// Whether a module is still a vanilla page or already a React screen is not stored here:
// it is legacy while it is in legacy-screens.ts, otherwise src/screens/<slug>/ serves it.
export type Area = "pay" | "cash" | "tax" | "close" | "ctrl";

export interface ModuleEntry { slug: string; area: Area }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "supplier-invoices", area: "pay" },
  { slug: "expense-checks", area: "pay" },
  { slug: "bank-reconciliation", area: "cash" },
  { slug: "vat-readiness", area: "tax" },
  { slug: "month-end-close", area: "close" },
  { slug: "journal-entry-testing", area: "close" },
  { slug: "cfo-dashboard", area: "ctrl" },
  { slug: "roles", area: "ctrl" },
  { slug: "automation-map", area: "ctrl" },
];

export const AREAS: readonly Area[] = ["pay", "cash", "tax", "close", "ctrl"];

export const isLegacy = (slug: string) => LEGACY_SCREENS.includes(slug);
