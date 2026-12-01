// Typed client for the demo API. Screens call /api/...; in the demo the requests are answered in the browser by
// Mock Service Worker (src/mocks/), later by a real backend behind the same paths.
import type {
  AdminDto, AutomationMapDto, BankDto, CfoDto, ClientViewDto, CloseDto, DecisionRequest, ExpenseDto, InvoiceDto, JournalDto, OnbDto, ReminderDto, RolesDto, SetupDto, VatDto,
} from "./contracts";
import type { SefDto } from "./contracts";
import type { ComplianceDto, BankAccountDto } from "./contracts";
import type { FsDto } from "./contracts";
import type { IntakeDto } from "./contracts";

import type { PayrollDto } from "./contracts";
import type { ConnectorsDto } from "./contracts";
import type { GroupDto } from "./contracts";
import type { BillingDto } from "./contracts";
import type { ErpDto } from "./contracts";
import type { MappingHubDto } from "./contracts";
import type { TimeSavedDto } from "./contracts";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/**
 * A decision screen's endpoints: GET /api/<slug> (data + saved state) and POST /api/<slug>/decisions (record a decision or
 * undo with its audit entry; returns the new state). `save` is that POST, the name the decision hooks take as `persist.save`.
 */
const stateful = <Dto extends { state: unknown }>(slug: string) => ({
  get: () => request<Dto>("GET", `/api/${slug}`),
  save: async (d: DecisionRequest) => {
    const state = await request<NonNullable<Dto["state"]>>("POST", `/api/${slug}/decisions`, d);
    window.dispatchEvent(new CustomEvent(DECISION_SAVED_EVENT, { detail: slug }));
    return state;
  },
});
const readOnly = <Dto>(slug: string) => ({ get: () => request<Dto>("GET", `/api/${slug}`) });

/** One method per endpoint. Add the next screen's endpoints here (and the matching handlers in src/mocks/handlers.ts). */
export const api = {
  monthEndClose: stateful<CloseDto>("month-end-close"),
  bankReconciliation: stateful<BankDto>("bank-reconciliation"),
  supplierInvoices: stateful<InvoiceDto>("supplier-invoices"),
  cfoDashboard: stateful<CfoDto>("cfo-dashboard"),
  vatReadiness: stateful<VatDto>("vat-readiness"),
  expenseChecks: stateful<ExpenseDto>("expense-checks"),
  journalEntryTesting: stateful<JournalDto>("journal-entry-testing"),
  paymentReminders: stateful<ReminderDto>("payment-reminders"),
  clientView: stateful<ClientViewDto>("client-view"),
  clientSetup: stateful<SetupDto>("client-setup"),
  clientOnboarding: stateful<OnbDto>("client-onboarding"),
  admin: stateful<AdminDto>("admin"),
  automationMap: readOnly<AutomationMapDto>("automation-map"),
  roles: readOnly<RolesDto>("roles"),
  sef: stateful<SefDto>("sef"),
  complianceCalendar: stateful<ComplianceDto>("compliance-calendar"),
  /** Every screen's saved decision log, keyed by screen slug (read-only; the admin's system audit log, #89). */
  systemLog: { get: () => request<Record<string, unknown[]>>("GET", "/api/system-log") },
  financialStatements: stateful<FsDto>("financial-statements"),
  documentIntake: stateful<IntakeDto>("document-intake"),
  payroll: stateful<PayrollDto>("payroll"),
  connectors: stateful<ConnectorsDto>("connectors"),
  groupReporting: stateful<GroupDto>("group-reporting"),
  firmBilling: stateful<BillingDto>("firm-billing"),
  erpPosting: stateful<ErpDto>("erp-posting"),
  codeMapping: stateful<MappingHubDto>("code-mapping"),
  bankAccountCheck: stateful<BankAccountDto>("bank-account-check"),
  timeSaved: stateful<TimeSavedDto>("time-saved"),
  demo: {
    reset: () => request<{ ok: true }>("POST", "/api/demo/reset"),
  },
};

/** Fired after a decision was saved (detail: the screen slug); the needs-attention counts listen and reload. */
export const DECISION_SAVED_EVENT = "finance-demo:decision-saved";

/** Fired after the demo data was reset; data hooks (useApi) listen and reload. */
export const DEMO_RESET_EVENT = "finance-demo:reset";

export async function resetDemoData(): Promise<void> {
  await api.demo.reset();
  window.dispatchEvent(new Event(DEMO_RESET_EVENT));
}
