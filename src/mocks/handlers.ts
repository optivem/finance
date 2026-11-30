import { http, HttpResponse } from "msw";
import { DATA, STATE_SLUGS, type StateSlug } from "./seed";
import { resetDb, slice } from "./storage";
import { applyDecision } from "./decisions";
import type { DecisionRequest } from "@/lib/contracts";

// GET /api/<screen> returns { data, state }; POST /api/<screen>/decisions records a decision (or undo) and its audit entry and returns the new state.
const screenHandlers = (Object.keys(DATA) as (keyof typeof DATA)[]).flatMap((slug) => {
  if (!(STATE_SLUGS as readonly string[]).includes(slug)) return [http.get(`/api/${slug}`, () => HttpResponse.json({ data: DATA[slug](), state: null }))];
  const key = slug as StateSlug;
  return [
    http.get(`/api/${slug}`, () => HttpResponse.json({ data: DATA[slug](), state: slice.get(key) })),
    http.post(`/api/${slug}/decisions`, async ({ request }) => {
      const req = (await request.json()) as DecisionRequest;
      return HttpResponse.json(slice.update(key, (s) => applyDecision(s, req)));
    }),
  ];
});

export const handlers = [
  ...screenHandlers,

  // Super administrator (#89): every saved screen's decision log, read-only, for the system audit log.
  http.get("/api/system-log", () => HttpResponse.json(Object.fromEntries(STATE_SLUGS.map((k) => {
    const st = slice.get(k) as { log?: unknown } | null;
    return [k, Array.isArray(st?.log) ? st.log : []];
  })))),

  http.post("/api/demo/reset", () => { resetDb(); return HttpResponse.json({ ok: true }); }),

  // Anything else under /api is a mistake in the client: answer 404 instead of letting MSW warn about an unhandled request.
  http.all("/api/*", ({ request }) => HttpResponse.json({ error: `No mock for ${request.method} ${new URL(request.url).pathname}` }, { status: 404 })),
];
