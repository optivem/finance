import { http, HttpResponse } from "msw";
import type { CloseDecisionRequest } from "@/lib/contracts";
import { DATA, STATE_SLUGS, type StateSlug } from "./seed";
import { resetDb, slice } from "./storage";

// GET /api/<screen> returns { data, state }; PUT /api/<screen>/state saves the viewer's state (decisions, audit log, ...).
const screenHandlers = (Object.keys(DATA) as (keyof typeof DATA)[]).flatMap((slug) => {
  if (!(STATE_SLUGS as readonly string[]).includes(slug)) return [http.get(`/api/${slug}`, () => HttpResponse.json({ data: DATA[slug](), state: null }))];
  const key = slug as StateSlug;
  return [
    http.get(`/api/${slug}`, () => HttpResponse.json({ data: DATA[slug](), state: slice.get(key) })),
    http.put(`/api/${slug}/state`, async ({ request }) => {
      const state = (await request.json()) as Record<string, unknown>;
      slice.update(key, () => state);
      return HttpResponse.json({ ok: true });
    }),
  ];
});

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

  ...screenHandlers,

  http.post("/api/demo/reset", () => { resetDb(); return HttpResponse.json({ ok: true }); }),

  // Anything else under /api is a mistake in the client: answer 404 instead of letting MSW warn about an unhandled request.
  http.all("/api/*", ({ request }) => HttpResponse.json({ error: `No mock for ${request.method} ${new URL(request.url).pathname}` }, { status: 404 })),
];
