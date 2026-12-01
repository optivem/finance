// Seed data of the mock API, one slice per screen. A slice is what that screen's endpoints read and write.
// The reference data of every screen (the typed modules in src/screens/*/data.ts) is imported here and only here;
// screens get it from GET /api/<screen>. Only the viewer's saved state (decisions, audit log, ...) is stored (storage.ts).
import type {
  AdminData, AutomationMapData, BankData, SetupData, OnbData, CfoData, ClientViewData, ExpenseData, InvoiceData, JournalData, ReminderData, RolesData, VatData,
} from "@/lib/contracts";
import type { FsData } from "@/lib/contracts";
import { LIMIT } from "@/screens/roles/data";
import { PERMS } from "@/screens/roles/logic";
import * as bank from "@/screens/bank-reconciliation/data";
import * as cfo from "@/screens/cfo-dashboard/data";
import * as expense from "@/screens/expense-checks/data";
import * as journal from "@/screens/journal-entry-testing/data";
import * as invoices from "@/screens/supplier-invoices/data";
import * as vat from "@/screens/vat-readiness/data";
import * as reminders from "@/screens/payment-reminders/data";
import * as clientView from "@/screens/client-view/data";
import * as clientSetup from "@/screens/client-setup/data";
import * as clientOnboarding from "@/screens/client-onboarding/data";
import { PROCESSES } from "@/screens/automation-map/data";
import { USERS } from "@/lib/users";
import { CONNECTIONS } from "@/lib/connectors";
import { CLIENT_STATUS } from "@/screens/admin/data";
import * as sef from "@/screens/sef/data";
import type { SefData } from "@/lib/contracts";
import * as compliance from "@/screens/compliance-calendar/data";
import type { ComplianceData } from "@/lib/contracts";
import * as fs from "@/screens/financial-statements/data";
import * as intake from "@/screens/document-intake/data";
import type { IntakeData } from "@/lib/contracts";
import * as payroll from "@/screens/payroll/data";
import type { PayrollData } from "@/lib/contracts";
import * as connectors from "@/screens/connectors/data";
import type { ConnectorsData } from "@/lib/contracts";
import * as group from "@/screens/group-reporting/data";
import type { GroupData } from "@/lib/contracts";
import * as firmBilling from "@/screens/firm-billing/data";
import type { BillingData } from "@/lib/contracts";
import * as erp from "@/screens/erp-posting/data";
import * as bankAccount from "@/screens/bank-account-check/data";
import type { BankAccountData } from "@/lib/contracts";
import type { ErpData } from "@/lib/contracts";
import * as codeMapping from "@/screens/code-mapping/data";
import type { MappingHubData } from "@/lib/contracts";

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Slices that hold a viewer's saved state; `null` = nothing saved yet, the screen starts from its seed. */
export const STATE_SLUGS = ["month-end-close", "bank-reconciliation", "supplier-invoices", "cfo-dashboard", "vat-readiness", "expense-checks", "journal-entry-testing", "payment-reminders", "client-view", "client-setup", "client-onboarding", "admin", "sef", "compliance-calendar", "financial-statements", "document-intake", "payroll", "connectors", "group-reporting", "firm-billing", "erp-posting", "code-mapping", "bank-account-check", "time-saved"] as const;
export type StateSlug = (typeof STATE_SLUGS)[number];

export type Db = { [K in StateSlug]: Record<string, unknown> | null };

/** `seed` builds a fresh copy; `valid` rejects stored data of the wrong shape (then the seed is used). */
export const SLICES: { [K in keyof Db]: { seed: () => Db[K]; valid: (v: unknown) => boolean } } = {
  ...(Object.fromEntries(STATE_SLUGS.map((k) => [k, { seed: () => null, valid: (v: unknown) => v === null || isObj(v) }])) as unknown as {
    [K in StateSlug]: { seed: () => Db[K]; valid: (v: unknown) => boolean };
  }),
};

export const seedDb = (): Db => Object.fromEntries((Object.keys(SLICES) as (keyof Db)[]).map((k) => [k, SLICES[k].seed()])) as Db;

// Records that point at each other (expense checks, journal entries) are sent with ids instead of references.
const expenseData = (): ExpenseData => ({
  ...expense,
  ORDERS: expense.ORDERS.map((o) => ({ ...o, lines: o.lines.map((l) => l.id) })),
  LINES: expense.LINES.map((l) => ({ ...l, order: l.order.id, rflags: l.rflags.map((f) => f.id) })),
  FLAGS: expense.FLAGS.map((f) => ({ ...f, line: f.line.id })),
});
const journalData = (): JournalData => ({
  ...journal,
  ENTRIES: journal.ENTRIES.map((e) => ({ ...e, flags: e.flags.map((f) => f.id) })),
  FLAGS: journal.FLAGS.map((f) => ({ ...f, entry: f.entry.id })),
});

/** Reference data per screen: the same on every request, never stored. JSON has no Infinity, so "no limit" is null. */
export const DATA = {
  // The tracker's tasks and blockers are the typed data in src/screens/month-end-close/data.ts; only its decisions are saved.
  "month-end-close": (): Record<string, never> => ({}),
  "bank-reconciliation": (): BankData => ({ ...bank }),
  "supplier-invoices": (): InvoiceData => ({ ...invoices }),
  "cfo-dashboard": (): CfoData => ({ ...cfo }),
  "vat-readiness": (): VatData => ({ ...vat }),
  "expense-checks": expenseData,
  "journal-entry-testing": journalData,
  "payment-reminders": (): ReminderData => ({ ...reminders }),
  "client-view": (): ClientViewData => ({ ...clientView }),
  "client-setup": (): SetupData => ({ ...clientSetup }),
  "client-onboarding": (): OnbData => ({ ...clientOnboarding }),
  // Super administrator (#89): the users and the client connectors (shared lists in src/lib/users.ts and src/lib/connectors.ts).
  admin: (): AdminData => ({ users: USERS, connections: CONNECTIONS, statuses: CLIENT_STATUS }),
  "automation-map": (): AutomationMapData => ({ processes: PROCESSES }),
  roles: (): RolesData => ({
    limit: LIMIT,
    perms: Object.fromEntries(Object.entries(PERMS).map(([r, p]) => [r, { ...p, approve: Number.isFinite(p.approve) ? p.approve : null }])) as RolesData["perms"],
  }),
  sef: (): SefData => ({ ...sef }),
  "compliance-calendar": (): ComplianceData => ({ ...compliance }),
  "financial-statements": (): FsData => ({ ...fs }),
  "document-intake": (): IntakeData => ({ ...intake }),
  payroll: (): PayrollData => ({ ...payroll }),
  connectors: (): ConnectorsData => ({ ...connectors }),
  "group-reporting": (): GroupData => ({ ...group }),
  "firm-billing": (): BillingData => ({ ...firmBilling }),
  "erp-posting": (): ErpData => ({ ...erp }),
  "code-mapping": (): MappingHubData => ({ ...codeMapping }),
  "bank-account-check": (): BankAccountData => ({ ...bankAccount }),
  // Time saved calculator (#106): the defaults live in the screen's data.ts; only the changed assumptions are saved.
  "time-saved": (): Record<string, never> => ({}),
} as const;
