// Shapes sent over /api/... Shared by the client (src/lib/api.ts), the mock handlers (src/mocks/) and, later, the real backend.
import type { Decision, DecisionsState, LogEntry } from "@/module-template/useDecisions";

/**
 * POST /api/<slug>/decisions: one decision (or undo, `action: "undone"`) and its audit entry; the response is the screen's new state.
 * `id`/`action`/`note` describe the main decision; `meta` carries what the server stores: the decisions that changed
 * (`null` = taken back), the audit entries to put in front of the log, and other state keys to set (e.g. a queue's clearAt).
 */
export interface DecisionRequest {
  id: string;
  action: string;
  note?: string;
  meta?: { decisions?: Record<string, unknown>; entries?: unknown[]; patch?: Record<string, unknown> };
}

/** Month-end close: what a decision changes in the forecast close day (shown in the audit log). */
export interface CloseMeta { before: number; after: number }

// ---- Screens moved over in #60: reference data (read-only) plus the viewer's saved state ----
import type { ScreenDto } from "./wire";
import type { State as QueueState } from "@/screens/supplier-invoices/queue/entries";
import type { AiItem as BankAiItem } from "@/screens/bank-reconciliation/data";
import type { AiItem as InvoiceAiItem } from "@/screens/supplier-invoices/data";
import type { Decision as CfoDecision, LogEntry as CfoLogEntry } from "@/screens/cfo-dashboard/logic";
import type { Dec as ExpenseDec, LogRow as ExpenseLogRow } from "@/screens/expense-checks/logic";
import type { Dec as JournalDec, LogRow as JournalLogRow } from "@/screens/journal-entry-testing/logic";
import type { Process } from "@/screens/automation-map/data";
import type { Order, Line, Flag as ExpenseFlag } from "@/screens/expense-checks/data";
import type { Entry, Flag as JournalFlag } from "@/screens/journal-entry-testing/data";
import type { RoleOrAi, Action as RoleAction } from "@/screens/roles/roles";
import type { VatExtra, VatLog } from "@/screens/vat-readiness/logic";
import type { Dec as ClientViewDec, Extra as ClientViewExtra, LogRow as ClientViewLogRow } from "@/screens/client-view/logic";
import type { Dec as ReminderDec, Extra as ReminderExtra, LogRow as ReminderLogRow } from "@/screens/payment-reminders/logic";
import type { SetupState } from "@/screens/client-setup/logic";
import type { OnbState } from "@/screens/client-onboarding/logic";
import type { Dec as FsDec, LogRow as FsLogRow } from "@/screens/financial-statements/logic";

/** The constants of a data module (functions are left out: they are not sent over the wire). */
type DataOf<M> = { [K in keyof M as M[K] extends (...a: never[]) => unknown ? never : K]: M[K] };

export type BankData = DataOf<typeof import("@/screens/bank-reconciliation/data")>;
export type InvoiceData = DataOf<typeof import("@/screens/supplier-invoices/data")>;
export type CfoData = DataOf<typeof import("@/screens/cfo-dashboard/data")>;
export type VatData = DataOf<typeof import("@/screens/vat-readiness/data")>;
/** Payment reminders: customers and open invoices of the clients; also read by the client view (#83). */
export type ReminderData = DataOf<typeof import("@/screens/payment-reminders/data")>;
/** Client view: the made-up firm, the client's document requests, questions, bills to approve and figures. */
export type ClientViewData = DataOf<typeof import("@/screens/client-view/data")>;
/** Client setup (#84): systems, mapping templates, scripted connection tests and the prepared setups. */
export type SetupData = DataOf<typeof import("@/screens/client-setup/data")>;
/** Client onboarding (#86): the stage template, the new clients and the firm's people. */
export type OnbData = DataOf<typeof import("@/screens/client-onboarding/data")>;

/** Expense checks and journal entry testing link their records to each other; on the wire the links are ids. */
export type ExpenseData = Omit<DataOf<typeof import("@/screens/expense-checks/data")>, "ORDERS" | "LINES" | "FLAGS"> & {
  ORDERS: (Omit<Order, "lines"> & { lines: string[] })[];
  LINES: (Omit<Line, "order" | "rflags"> & { order: string; rflags: string[] })[];
  FLAGS: (Omit<ExpenseFlag, "line"> & { line: string })[];
};
export type JournalData = Omit<DataOf<typeof import("@/screens/journal-entry-testing/data")>, "ENTRIES" | "FLAGS"> & {
  ENTRIES: (Omit<Entry, "flags"> & { flags: string[] })[];
  FLAGS: (Omit<JournalFlag, "entry"> & { entry: string })[];
};
export interface AutomationMapData { processes: Process[] }
/** Approval limits per role; `null` = no limit. */
export interface RolesData { limit: number; perms: Record<RoleOrAi, Record<RoleAction, number | null>> }

export type BankDto = ScreenDto<BankData, QueueState<BankAiItem>>;
export type InvoiceDto = ScreenDto<InvoiceData, QueueState<InvoiceAiItem>>;
export type CfoDto = ScreenDto<CfoData, DecisionsState<CfoDecision, CfoLogEntry>>;
export type VatDto = ScreenDto<VatData, DecisionsState<Decision, VatLog, VatExtra>>;
export type ExpenseDto = ScreenDto<ExpenseData, DecisionsState<ExpenseDec, ExpenseLogRow>>;
export type JournalDto = ScreenDto<JournalData, DecisionsState<JournalDec, JournalLogRow>>;
export type CloseDto = ScreenDto<Record<string, never>, DecisionsState<Decision, LogEntry<CloseMeta>>>;
export type ReminderState = DecisionsState<ReminderDec, ReminderLogRow, ReminderExtra>;
export type ReminderDto = ScreenDto<ReminderData, ReminderState>;
/** Client view: uploads, approvals, messages and "done" marks of both sides, with one decision log. */
export type ClientViewState = DecisionsState<ClientViewDec, ClientViewLogRow, ClientViewExtra>;
export type ClientViewDto = ScreenDto<ClientViewData, ClientViewState>;
export type AutomationMapDto = ScreenDto<AutomationMapData>;
export type RolesDto = ScreenDto<RolesData>;
/** Client setup: one saved setup per client (keyed by client id) and the decision log. */
export type SetupDto = ScreenDto<SetupData, SetupState>;
/** Client onboarding: task changes, KYC answers and onboarded marks per client, with one decision log. */
export type OnbDto = ScreenDto<OnbData, OnbState>;

// ---- Super administrator (#89): users, connectors and the access log (sign-ins, company switches, view-as, user and connector changes) ----
import type { User } from "./users";
import type { Connection } from "./connectors";
export interface AdminData { users: User[]; connections: Connection[]; statuses: typeof import("@/screens/admin/data").CLIENT_STATUS }
/** One line of the admin log. `subject` is raw data (an id, a name, "name|sign-in"); the screen words it. */
export interface AdminLogRow { at: Date; id: string; action: string; by: string; client?: string; subject: string; detail?: string }
/** Decisions: `user:<id>` (a UserChange) and `conn:<id>` (a ConnState). */
export type AdminState = DecisionsState<unknown, AdminLogRow>;
export type AdminDto = ScreenDto<AdminData, AdminState>;
// ---- SEF e-invoice lifecycle (#94) ----
import type { Dec as SefDec, LogRow as SefLogRow } from "@/screens/sef/logic";
/** SEF: e-invoicing systems and their status mapping, the clients' ERPs, outgoing and incoming invoices. */
export type SefData = DataOf<typeof import("@/screens/sef/data")>;
export type SefDto = ScreenDto<SefData, DecisionsState<SefDec, SefLogRow>>;

/** Compliance calendar (#90): VAT registrations, salary days and the starting state of the deadlines; the deadlines are built in logic.ts. */
export type ComplianceData = DataOf<typeof import("@/screens/compliance-calendar/data")>;
export type ComplianceState = DecisionsState<import("@/screens/compliance-calendar/logic").Dec, import("@/screens/compliance-calendar/logic").LogRow>;
export type ComplianceDto = ScreenDto<ComplianceData, ComplianceState>;
/** Financial statements: the mock trial balance of three clients, bank balances and the confidence of the explanation drafts. */
export type FsData = DataOf<typeof import("@/screens/financial-statements/data")>;
export type FsDto = ScreenDto<FsData, DecisionsState<FsDec, FsLogRow>>;

// ---- Document intake by email (#111) ----
/** Document intake: the clients' intake addresses, the scripted emails and documents, and what SEF already holds. */
export type IntakeData = DataOf<typeof import("@/screens/document-intake/data")>;
export type IntakeDto = ScreenDto<IntakeData, DecisionsState<import("@/screens/document-intake/logic").Dec, import("@/screens/document-intake/logic").LogRow>>;
/** Payroll (#91): the employees of two clients with this month's hours; rates come from the country pack. */
export type PayrollData = DataOf<typeof import("@/screens/payroll/data")>;
export type PayrollDto = ScreenDto<PayrollData, DecisionsState<import("@/screens/payroll/logic").Dec, import("@/screens/payroll/logic").LogRow>>;
/** Connector configuration (#93, #110): the system schemas (systems/*.ts); state = saved configurations, checklist ticks and the log. */
export type ConnectorsData = DataOf<typeof import("@/screens/connectors/data")>;
export type ConnectorsDto = ScreenDto<ConnectorsData, DecisionsState<import("@/screens/connectors/logic").Dec, import("@/screens/connectors/logic").LogRow>>;
/** Group reporting (#104): the made-up group, its local accounts, demo FX rates and the intercompany pairs. */
export type GroupData = DataOf<typeof import("@/screens/group-reporting/data")>;
export type GroupDto = ScreenDto<GroupData, DecisionsState<import("@/screens/group-reporting/logic").Dec, import("@/screens/group-reporting/logic").LogRow>>;
/** Firm time and billing (#92): staff, hours split, rates for extra work, trend, prior revenue and the firm's receivables. */
export type BillingData = DataOf<typeof import("@/screens/firm-billing/data")>;
export type BillingDto = ScreenDto<BillingData, DecisionsState<import("@/screens/firm-billing/logic").Dec, import("@/screens/firm-billing/logic").LogRow>>;
/** ERP posting (#97): entries to post into the clients' systems, their charts and cost centres, the scripted replies. */
export type ErpData = DataOf<typeof import("@/screens/erp-posting/data")>;
export type ErpDto = ScreenDto<ErpData, DecisionsState<import("@/screens/erp-posting/logic").Dec, import("@/screens/erp-posting/logic").LogRow>>;
/** Code mapping hub (#109): entities, seeded cells, allowed values, unmapped imports; state = cells a person changed and the log. */
export type MappingHubData = DataOf<typeof import("@/screens/code-mapping/data")>;
export type MappingHubDto = ScreenDto<MappingHubData, DecisionsState<import("@/lib/mapping").Cell, import("@/screens/code-mapping/logic").LogRow>>;
/** Supplier bank-account check (#98): changes found in the clients' ERP supplier master data, the scripted register, the call-back log. */
export type BankAccountData = DataOf<typeof import("@/screens/bank-account-check/data")>;
export type BankAccountDto = ScreenDto<BankAccountData, DecisionsState<import("@/screens/bank-account-check/logic").Dec, import("@/screens/bank-account-check/logic").LogRow>>;

/** Time saved calculator (#106): nothing to send but the saved state (the viewer's changed assumptions). */
export type TimeSavedDto = ScreenDto<Record<string, never>, DecisionsState<import("@/screens/time-saved/logic").Dec, import("@/screens/time-saved/logic").LogRow>>;
