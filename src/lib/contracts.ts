// Shapes sent over /api/... Shared by the client (src/lib/api.ts), the mock handlers (src/mocks/) and, later, the real backend.
import type { Decisions, LogAction } from "@/module-template/useDecisions";

/** Month-end close: the decisions made on blockers plus the audit log (newest first). Timestamps are ISO strings on the wire. */
export interface CloseLogEntryDto { at: string; id: string; action: LogAction; reason?: number; meta: { before: number; after: number } }
export interface CloseStateDto { decisions: Decisions; log: CloseLogEntryDto[] }
export interface CloseDecisionRequest { id: string; action: LogAction; reason?: number; meta: { before: number; after: number } }

// ---- Screens moved over in #60: reference data (read-only) plus the viewer's saved state ----
import type { ScreenDto } from "./wire";
import type { State as QueueState } from "@/screens/supplier-invoices/queue/useQueue";
import type { AiItem as BankAiItem } from "@/screens/bank-reconciliation/data";
import type { AiItem as InvoiceAiItem } from "@/screens/supplier-invoices/data";
import type { Decisions as CfoDecisions, LogEntry as CfoLogEntry } from "@/screens/cfo-dashboard/logic";
import type { Decs as ExpenseDecs, LogRow as ExpenseLogRow } from "@/screens/expense-checks/logic";
import type { Decs as JournalDecs, LogRow as JournalLogRow } from "@/screens/journal-entry-testing/logic";
import type { Decisions as VatDecisions, LogEntry as VatLogEntry } from "@/module-template/useDecisions";
import type { Process } from "@/screens/automation-map/data";
import type { Order, Line, Flag as ExpenseFlag } from "@/screens/expense-checks/data";
import type { Entry, Flag as JournalFlag } from "@/screens/journal-entry-testing/data";
import type { RoleOrAi, Action as RoleAction } from "@/screens/roles/roles";

/** The constants of a data module (functions are left out: they are not sent over the wire). */
type DataOf<M> = { [K in keyof M as M[K] extends (...a: never[]) => unknown ? never : K]: M[K] };

export type BankData = DataOf<typeof import("@/screens/bank-reconciliation/data")>;
export type InvoiceData = DataOf<typeof import("@/screens/supplier-invoices/data")>;
export type CfoData = DataOf<typeof import("@/screens/cfo-dashboard/data")>;
export type VatData = DataOf<typeof import("@/screens/vat-readiness/data")>;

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
export type CfoDto = ScreenDto<CfoData, { dec: CfoDecisions; log: CfoLogEntry[] }>;
export type VatDto = ScreenDto<VatData, { decisions: VatDecisions; log: VatLogEntry[] }>;
export type ExpenseDto = ScreenDto<ExpenseData, { decs: ExpenseDecs; log: ExpenseLogRow[] }>;
export type JournalDto = ScreenDto<JournalData, { decs: JournalDecs; log: JournalLogRow[] }>;
export type AutomationMapDto = ScreenDto<AutomationMapData>;
export type RolesDto = ScreenDto<RolesData>;
