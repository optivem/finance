// Typed client for the demo API. Screens call /api/...; in the demo the requests are answered in the browser by
// Mock Service Worker (src/mocks/), later by a real backend behind the same paths.
import type {
  AutomationMapDto, BankDto, CfoDto, CloseDecisionRequest, CloseStateDto, ExpenseDto, InvoiceDto, JournalDto, RolesDto, VatDto,
} from "./contracts";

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

/** A screen's endpoints: GET /api/<slug> (data + saved state) and PUT /api/<slug>/state (save the state). */
const stateful = <Dto extends { state: unknown }>(slug: string) => ({
  get: () => request<Dto>("GET", `/api/${slug}`),
  save: (state: NonNullable<Dto["state"]>) => request<{ ok: true }>("PUT", `/api/${slug}/state`, state),
});
const readOnly = <Dto>(slug: string) => ({ get: () => request<Dto>("GET", `/api/${slug}`) });

/** One method per endpoint. Add the next screen's endpoints here (and the matching handlers in src/mocks/handlers.ts). */
export const api = {
  monthEndClose: {
    get: () => request<CloseStateDto>("GET", "/api/month-end-close"),
    decide: (req: CloseDecisionRequest) => request<CloseStateDto>("POST", "/api/month-end-close/decisions", req),
  },
  bankReconciliation: stateful<BankDto>("bank-reconciliation"),
  supplierInvoices: stateful<InvoiceDto>("supplier-invoices"),
  cfoDashboard: stateful<CfoDto>("cfo-dashboard"),
  vatReadiness: stateful<VatDto>("vat-readiness"),
  expenseChecks: stateful<ExpenseDto>("expense-checks"),
  journalEntryTesting: stateful<JournalDto>("journal-entry-testing"),
  automationMap: readOnly<AutomationMapDto>("automation-map"),
  roles: readOnly<RolesDto>("roles"),
  demo: {
    reset: () => request<{ ok: true }>("POST", "/api/demo/reset"),
  },
};

/** Fired after the demo data was reset; data hooks (useApi) listen and reload. */
export const DEMO_RESET_EVENT = "finance-demo:reset";

export async function resetDemoData(): Promise<void> {
  await api.demo.reset();
  window.dispatchEvent(new Event(DEMO_RESET_EVENT));
}
