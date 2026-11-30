// Typed client for the demo API. Screens call /api/...; in the demo the requests are answered in the browser by
// Mock Service Worker (src/mocks/), later by a real backend behind the same paths.
import type { CloseDecisionRequest, CloseStateDto } from "./contracts";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** One method per endpoint. Add the next screen's endpoints here (and the matching handlers in src/mocks/handlers.ts). */
export const api = {
  monthEndClose: {
    get: () => request<CloseStateDto>("GET", "/api/month-end-close"),
    decide: (req: CloseDecisionRequest) => request<CloseStateDto>("POST", "/api/month-end-close/decisions", req),
  },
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
