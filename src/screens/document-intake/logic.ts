// Document intake: the rules, kept pure. Each document either goes to its queue by itself (high confidence, client known,
// fields valid, no duplicate, one document per file) or waits for a person, who confirms, re-classifies, splits, discards a
// duplicate or asks the client. Every decision goes to the log.
import type { IntakeData } from "@/lib/contracts";
import type { ClientId } from "@/lib/clients";
import { AUTO_CONF, CHECKED_MIN, MANUAL_MIN, QUEUE_OF, TODAY, type Doc, type DocType, type Fields, type Part, type QueueId } from "./data";

/** The screen's reference data from GET /api/document-intake; bound before rendering. */
export let D: IntakeData;
export const bindData = (d: IntakeData) => { D = d; };

// ---- Decisions ----
export type Action = "confirmed" | "reclassified" | "split" | "asked" | "discarded";
export interface Dec { action: Action; at: Date; type?: DocType; client?: ClientId; pib?: string; text?: string }
export type Decs = Record<string, Dec>;
export interface LogRow { at: Date; id: string; action: Action | "undone"; before?: string; after?: string; text?: string }

/** Why a document waits for a person (one or more). */
export type Why = "dupSef" | "dupIntake" | "multi" | "noClient" | "noType" | "pib" | "lowConf";

/** A Serbian PIB has 9 digits. */
export const pibOk = (pib: string) => /^\d{9}$/.test(pib);
/** The PIB check applies to domestic documents (a foreign supplier has no PIB). */
const pibProblem = (f: Fields) => f.pib !== null && !pibOk(f.pib);

/** Where an invoice of this supplier and number already is: in SEF, or earlier in this intake. */
export function duplicateOf(doc: Doc): { where: "sef"; ref: string; received: string } | { where: "intake"; ref: string } | null {
  const { pib, number } = doc.fields;
  if (doc.type !== "invoice" || !pib || !number) return null;
  const s = D.SEF_INVOICES.find((x) => x.pib === pib && x.invoice === number);
  if (s) return { where: "sef", ref: s.invoice, received: s.received };
  const before = D.DOCS.slice(0, D.DOCS.findIndex((x) => x.id === doc.id));
  const earlier = before.find((x) => x.fields.pib === pib && x.fields.number === number);
  return earlier ? { where: "intake", ref: earlier.id } : null;
}

export const reasons = (doc: Doc): Why[] => {
  const out: Why[] = [];
  const dup = duplicateOf(doc);
  if (dup) out.push(dup.where === "sef" ? "dupSef" : "dupIntake");
  if (doc.parts) out.push("multi");
  if (!doc.client) out.push("noClient");
  if (doc.type === "unknown") out.push("noType");
  if (pibProblem(doc.fields)) out.push("pib");
  if (doc.conf < AUTO_CONF && !doc.parts) out.push("lowConf");
  return out;
};

export const queueOf = (type: DocType | undefined): QueueId | null => (!type || type === "unknown" ? null : QUEUE_OF[type]);

export type Status = "auto" | "waiting" | "routed" | "split" | "asked" | "discarded";
export interface Row {
  doc: Doc;
  why: Why[];
  status: Status;
  /** Type and client after a person's decision (else the software's reading). */
  type: DocType;
  client: ClientId | null;
  pib: string | null;
  queue: QueueId | null;
  dec?: Dec;
}

export function rows(decs: Decs): Row[] {
  return D.DOCS.map((doc): Row => {
    const why = reasons(doc), dec = decs[doc.id];
    const type = dec?.type ?? doc.type, client = dec?.client ?? doc.client, pib = dec?.pib ?? doc.fields.pib;
    let status: Status = why.length === 0 ? "auto" : "waiting";
    if (dec) status = dec.action === "confirmed" || dec.action === "reclassified" ? "routed" : dec.action;
    return { doc, why, status, type, client, pib, queue: status === "auto" || status === "routed" ? queueOf(type) : null, dec };
  });
}

/** The parts of a split document, each routed to its own queue. */
export const partsOf = (r: Row): Part[] => (r.status === "split" ? r.doc.parts ?? [] : []);

/** What reached each queue: documents routed by the software or a person, and the parts of split files. */
export function routed(rs: Row[]): { queue: QueueId; doc: Doc; part?: Part; by: "auto" | "person"; client: ClientId }[] {
  const out: ReturnType<typeof routed> = [];
  for (const r of rs) {
    if ((r.status === "auto" || r.status === "routed") && r.queue && r.client) out.push({ queue: r.queue, doc: r.doc, by: r.status === "auto" ? "auto" : "person", client: r.client });
    for (const p of partsOf(r)) out.push({ queue: QUEUE_OF[p.type], doc: r.doc, part: p, by: "person", client: r.client! });
  }
  return out;
}

export const mailOf = (id: string) => D.MAILS.find((m) => m.id === id)!;

export function kpis(rs: Row[]) {
  const today = rs.filter((r) => mailOf(r.doc.mail).at.startsWith(TODAY)).length;
  const auto = rs.filter((r) => r.status === "auto").length;
  const handled = rs.filter((r) => r.status !== "auto" && r.status !== "waiting").length;
  return {
    total: rs.length,
    today,
    auto,
    autoPct: rs.length ? Math.round((auto / rs.length) * 100) : 0,
    waiting: rs.filter((r) => r.status === "waiting").length,
    asked: rs.filter((r) => r.status === "asked").length,
    minutes: auto * MANUAL_MIN + handled * CHECKED_MIN,
  };
}

// ---- Checks of what a person enters (#108: the message shows what was seen and what was expected) ----
export type Problem =
  | { field: "type"; seen: string }
  | { field: "client"; seen: string }
  | { field: "pib"; seen: string }
  | { field: "text"; seen: string; n: number };

/** Checks a confirm or re-classification: a known type, a client and (for a domestic document) a 9-digit PIB. */
export function checkRoute(type: DocType | "", client: ClientId | "", pib: string | null): Problem[] {
  const out: Problem[] = [];
  if (!type || type === "unknown") out.push({ field: "type", seen: type });
  if (!client) out.push({ field: "client", seen: "" });
  if (pib !== null && !pibOk(pib.trim())) out.push({ field: "pib", seen: pib.trim() });
  return out;
}
export const checkText = (text: string, max: number): Problem | null => {
  const s = text.trim();
  return !s || s.length > max ? { field: "text", seen: s, n: s.length } : null;
};
