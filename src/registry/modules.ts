// Every module of the workspace, once, grouped by business area (sidebar and home follow this order).
// Titles live in common.json under modules.<slug>, explainer text in topics.json under items.<slug>.
// Every module is a React screen served from src/screens/<slug>/.
export type Area = "pay" | "cash" | "tax" | "close" | "ctrl";

/** `area`: its business area, or "overview" for a screen that sits next to Overview at the top of the sidebar, outside the
 *  area groups (#123: the Time saved calculator is the case for adopting the system, not day-to-day accounting work).
 *  `help`: the module has a "How to use this" page (the generic HelpPage, fed by the module's help.* keys). */
export interface ModuleEntry { slug: string; area: Area | "overview"; help: boolean }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "supplier-invoices", area: "pay", help: true },
  { slug: "expense-checks", area: "pay", help: true },
  { slug: "bank-reconciliation", area: "cash", help: true },
  { slug: "payment-reminders", area: "cash", help: true },
  { slug: "vat-readiness", area: "tax", help: true },
  { slug: "month-end-close", area: "close", help: true },
  { slug: "journal-entry-testing", area: "close", help: true },
  { slug: "cfo-dashboard", area: "ctrl", help: true },
  { slug: "roles", area: "ctrl", help: false },
  { slug: "automation-map", area: "ctrl", help: false },
  { slug: "integrations", area: "ctrl", help: false },
  { slug: "client-view", area: "ctrl", help: false },
  { slug: "client-setup", area: "ctrl", help: false },
  { slug: "client-onboarding", area: "ctrl", help: false },
  { slug: "sef", area: "pay", help: true },
  { slug: "compliance-calendar", area: "tax", help: true },
  { slug: "financial-statements", area: "close", help: true },
  { slug: "document-intake", area: "pay", help: true },
  { slug: "payroll", area: "pay", help: true },
  { slug: "connectors", area: "ctrl", help: false },
  { slug: "group-reporting", area: "close", help: true },
  { slug: "firm-billing", area: "ctrl", help: true },
  { slug: "erp-posting", area: "close", help: true },
  { slug: "code-mapping", area: "ctrl", help: true },
  { slug: "security", area: "ctrl", help: false },
  { slug: "bank-account-check", area: "pay", help: true },
  { slug: "time-saved", area: "overview", help: false },
];

export const AREAS: readonly Area[] = ["pay", "cash", "tax", "close", "ctrl"];

/**
 * Screens kept out of the module lists (sidebar groups, home, explainer): the "Sign in as" start screen (#88) and the
 * super administrator's page (#89). The shell links them itself: "Switch" in the header, and an Administration item for the admin.
 */
export const ACCESS_SCREENS: readonly { slug: string }[] = [{ slug: "start" }, { slug: "admin" }];
