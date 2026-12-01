// Month-end close tracker: typed data. All data is invented. Text lives in i18n/{en,de,fr,sr}.json.
// Clients come from src/lib/clients.ts and are referred to by id.
import type { ClientId } from "@/lib/clients";

export const BASE_DAY = 4;   // forecast close day with no open blocker
export const BEFORE_DAY = 9; // close day before automation
export const TARGET_DAY = 5;
export const AI_LOW = 70;    // below this the suggestion is flagged
export const USER = "Ana Petrović"; // invented accountant

export type AreaKey = "bank" | "sup" | "cus" | "acc" | "fa" | "vat" | "ic" | "rep";
export const AREAS: AreaKey[] = ["bank", "sup", "cus", "acc", "fa", "vat", "ic", "rep"];
export type OwnerKey = "accA" | "accB" | "senior" | "controller";
export type TaskStatus = "done" | "progress" | "todo" | "blocked";
export type Link = "br" | "si" | "vat";

// Tasks with a link take their status from that module's data (see LINKED); the others carry a static status
// for the six clients c1..c6 (d done, p in progress, t waiting).
export interface Task { id: string; area: AreaKey; wd: number; owner: OwnerKey; link?: Link; st?: string }
export const TASKS: Task[] = [
  { id: "b1", area: "bank", wd: 2, link: "br", owner: "accA" },
  { id: "b2", area: "bank", wd: 3, st: "ptdttt", owner: "accA" },
  { id: "s1", area: "sup", wd: 2, link: "si", owner: "accB" },
  { id: "s2", area: "sup", wd: 4, st: "tpdptt", owner: "accB" },
  { id: "u1", area: "cus", wd: 3, st: "ppdttt", owner: "accA" },
  { id: "u2", area: "cus", wd: 5, st: "ttdttt", owner: "senior" },
  { id: "a1", area: "acc", wd: 4, st: "ptdtpt", owner: "accB" },
  { id: "a2", area: "acc", wd: 4, st: "dpdptd", owner: "accB" },
  { id: "f1", area: "fa", wd: 5, st: "tptttt", owner: "accB" },
  { id: "f2", area: "fa", wd: 4, st: "dtdtpt", owner: "accA" },
  { id: "v1", area: "vat", wd: 5, link: "vat", owner: "senior" },
  { id: "v2", area: "vat", wd: 6, st: "tttttt", owner: "senior" },
  { id: "i1", area: "ic", wd: 4, st: "ttdtpt", owner: "controller" },
  { id: "r1", area: "rep", wd: 5, st: "tttttt", owner: "senior" },
  { id: "r2", area: "rep", wd: 8, st: "tttttt", owner: "controller" },
];

/** Module slug behind a linked task (the "Open module" link). */
export const MODULE_SLUG: Record<Link, string> = { br: "bank-reconciliation", si: "supplier-invoices", vat: "vat-readiness" };

// Base status of the linked tasks per client. Derived once from the bank reconciliation, supplier invoices and VAT
// readiness data of the still-vanilla modules (so the story matches); fixed here until those modules are ported.
export const LINKED: Record<ClientId, Record<"b1" | "s1" | "v1", TaskStatus>> = {
  c1: { b1: "progress", s1: "progress", v1: "progress" },
  c2: { b1: "done", s1: "progress", v1: "progress" },
  c3: { b1: "done", s1: "progress", v1: "progress" },
  c4: { b1: "progress", s1: "progress", v1: "progress" },
  c5: { b1: "todo", s1: "progress", v1: "progress" },
  c6: { b1: "done", s1: "progress", v1: "progress" },
};

export type ActionKey = "chase" | "reassign" | "accrual";
export type TplKey = "bank_wait" | "bank_open" | "si_client" | "si_advisor" | "vat_low" | "accrual" | "ic" | "fa";

// Blocker templates. slip = days a blocker adds to the forecast close while it is open; conf = AI confidence.
export const BLK_TPL: Record<TplKey, { action: ActionKey; slip: number; conf: number; task: string }> = {
  bank_wait: { action: "chase", slip: 2, conf: 92, task: "b1" },
  bank_open: { action: "reassign", slip: 1, conf: 78, task: "b1" },
  si_client: { action: "chase", slip: 1, conf: 90, task: "s1" },
  si_advisor: { action: "chase", slip: 1, conf: 71, task: "s1" },
  vat_low: { action: "reassign", slip: 1, conf: 66, task: "v1" },
  accrual: { action: "accrual", slip: 1, conf: 74, task: "a1" },
  ic: { action: "chase", slip: 1, conf: 58, task: "i1" },
  fa: { action: "reassign", slip: 1, conf: 83, task: "f1" },
};

/** The intercompany blocker (c5): the balance with the sister company in our ledger and in the counterparty's confirmation, RSD. */
export const IC_BALANCE = { ours: 1840000, theirs: 1600000 };

export interface Blocker { id: string; client: ClientId; tpl: TplKey; ctx: { n?: number; bank?: string } }
const b = (client: ClientId, tpl: TplKey, ctx: Blocker["ctx"] = {}): Blocker => ({ id: `${client}-${tpl}`, client, tpl, ctx });

// Open blockers: the first nine follow from the other modules' data (counts and bank name), the last three are fixed.
export const BLOCKERS: Blocker[] = [
  b("c1", "si_client", { n: 1 }), b("c1", "vat_low", { n: 2 }),
  b("c3", "si_client", { n: 1 }),
  b("c4", "bank_open", { n: 14 }), b("c4", "si_advisor"), b("c4", "vat_low", { n: 1 }),
  b("c5", "bank_wait", { bank: "Banka B" }), b("c5", "vat_low", { n: 1 }),
  b("c6", "vat_low", { n: 1 }),
  b("c4", "accrual"), b("c5", "ic"), b("c6", "fa"),
];
