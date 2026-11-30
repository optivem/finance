import { http, HttpResponse } from "msw";
import type { CloseDecisionRequest } from "@/lib/contracts";
import { resetDb, slice } from "./storage";

export const handlers = [
  http.get("/api/month-end-close", () => HttpResponse.json(slice.get("month-end-close"))),

  http.post("/api/month-end-close/decisions", async ({ request }) => {
    const req = (await request.json()) as CloseDecisionRequest;
    const next = slice.update("month-end-close", (s) => {
      const decisions = { ...s.decisions };
      if (req.action === "undone") delete decisions[req.id];
      else decisions[req.id] = { action: req.action, reason: req.reason };
      return { decisions, log: [{ at: new Date().toISOString(), id: req.id, action: req.action, reason: req.reason, meta: req.meta }, ...s.log] };
    });
    return HttpResponse.json(next);
  }),

  http.post("/api/demo/reset", () => { resetDb(); return HttpResponse.json({ ok: true }); }),

  // Anything else under /api is a mistake in the client: answer 404 instead of letting MSW warn about an unhandled request.
  http.all("/api/*", ({ request }) => HttpResponse.json({ error: `No mock for ${request.method} ${new URL(request.url).pathname}` }, { status: 404 })),
];
