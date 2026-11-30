import type { ClientId } from "@/lib/clients";
import type { Decisions, LogAction } from "@/module-template/useDecisions";
import { ratePct, rulesFor, vatOn, type AppliedRules, type BoxSlot, type CountryCode, type CountryRules, type VatCategory } from "@/lib/country-rules";
import type { VatData } from "@/lib/contracts";
import type { Box, Diff, DiffType, Pair, VatClient } from "./data";

/** The screen's reference data from GET /api/vat-readiness; the screen binds it before rendering and the helpers below read it. */
export let D: VatData;
export const bindData = (d: VatData) => { D = d; };

export const vatClient = (id: ClientId) => D.VAT_CLIENTS.find((c) => c.id === id)!;
export const diffsOf = (cid: ClientId) => D.DIFFS.filter((d) => d.client === cid);
const count = (cid: ClientId, types: DiffType[]) => diffsOf(cid).filter((d) => types.includes(d.type)).length;
export const sefN = (c: VatClient) => c.matched + count(c.id, ["ml", "mm", "wp", "dup"]);
export const ledN = (c: VatClient) => c.matched + count(c.id, ["ms", "mm", "wp", "rc"]) + 2 * count(c.id, ["dup"]);
export const totalN = (c: VatClient) => c.matched + diffsOf(c.id).length;
export const openOf = (cid: ClientId, dec: Decisions) => diffsOf(cid).filter((d) => dec[d.id]?.action !== "confirmed");
export const ready = (c: VatClient, dec: Decisions) => Math.floor(((totalN(c) - openOf(c.id, dec).length) / totalN(c)) * 100);
export const manualMin = (c: VatClient) => totalN(c) * 2.5;
export const autoMin = (c: VatClient) => Math.round(totalN(c) * 0.1 + diffsOf(c.id).length * 3 + 6);
export const avgReady = (dec: Decisions) => Math.floor(D.VAT_CLIENTS.reduce((s, c) => s + ready(c, dec), 0) / D.VAT_CLIENTS.length);

type Boxes = Record<string, Pair>;

/** The return line each box of the draft fills, and the VAT category its figures are taxed at. */
export const SLOT: Record<string, { slot: BoxSlot; cat?: VatCategory }> = {
  b32: { slot: "salesStd", cat: "standard" }, b34: { slot: "salesRed", cat: "reduced" }, b36: { slot: "outTotal" }, b3a: { slot: "rcOut", cat: "standard" },
  b8a: { slot: "purStd", cat: "standard" }, b8g: { slot: "purRed", cat: "reduced" }, b8e: { slot: "rcIn", cat: "standard" }, b9: { slot: "inTotal" },
};
/** Order of the boxes in the draft. */
export const BOX_ORDER = ["b32", "b34", "b36", "b3a", "b8a", "b8g", "b8e", "b9"] as const;
/** The Serbian rate a figure in data.ts was booked at (reverse charge at the standard rate). */
const booked = (k: string) => (k in D.RATE ? D.RATE[k as keyof typeof D.RATE] : 0.2);

/** The rules for one client in `country`: the country pack plus the client's override, if it has one. */
export const rulesOf = (cid: ClientId, country: CountryCode): AppliedRules => rulesFor(country, D.OVERRIDES?.[cid]);
/** Rate (percent) of a box under `r`. */
export const boxPct = (r: CountryRules, k: string) => ratePct(r, SLOT[k].cat ?? "standard");
/** A VAT amount booked at the Serbian rate, re-cast at the rate of `r` (rounded as the pack says). */
const recast = (r: CountryRules, k: string, vat: number) => vatOn([vat / booked(k)], boxPct(r, k), r.rounding);

/** Draft return: ledger as booked, plus the delta of every approved suggestion (when `applied`), at the rates of `r`. */
export function calc(cid: ClientId, applied: boolean, dec: Decisions, r: CountryRules) {
  const c = vatClient(cid);
  const b: Boxes = {};
  (Object.keys(D.RATE) as (keyof typeof D.RATE)[]).forEach((k) => { b[k] = [c.base[k], vatOn([c.base[k]], boxPct(r, k), r.rounding)]; });
  b.b3a = [0, 0]; b.b8e = [0, 0];
  if (applied) {
    diffsOf(cid).filter((d) => dec[d.id]?.action === "confirmed").forEach((d) => {
      (Object.entries(d.delta) as [Box, Pair][]).forEach(([k, [x, y]]) => { b[k][0] += x; b[k][1] += recast(r, k, y); });
    });
  }
  const sum = (ks: string[], i: 0 | 1) => ks.reduce((s, k) => s + b[k][i], 0);
  b.b36 = [sum(["b32", "b34", "b3a"], 0), sum(["b32", "b34", "b3a"], 1)];
  b.b9 = [sum(["b8a", "b8g", "b8e"], 0), sum(["b8a", "b8g", "b8e"], 1)];
  return { b, out: b.b36[1], inp: b.b9[1], net: b.b36[1] - b.b9[1] };
}

/** Net VAT (payable, minus = refund) of all clients after the approved suggestions. */
export const netAll = (dec: Decisions, country: CountryCode) => D.VAT_CLIENTS.reduce((s, c) => s + calc(c.id, true, dec, rulesOf(c.id, country)).net, 0);

/** Effect of one approved suggestion on output and input VAT, at the rates of `r`. */
export function effectOf(d: Diff, r: CountryRules) {
  const part = (ks: Box[]) => ks.reduce((s, k) => s + (d.delta[k] ? recast(r, k, d.delta[k]![1]) : 0), 0);
  return { inp: part(["b8a", "b8g", "b8e"]), out: part(["b32", "b34", "b3a"]) };
}

// ---- Audit log: decisions plus country switches ----
export interface VatLog { at: Date; id: string; action: LogAction | "country" | "recSubmit" | "recWithdraw"; reason?: number; meta?: { from: CountryCode; to: CountryCode } }
/** Saved view settings next to the decisions: the country whose rules the screen calculates with, and the VAT records marked as submitted (simulated; key = document id or "sum:<client>"). */
export interface VatExtra { country: CountryCode; rec?: Record<string, boolean> }

// ---- VAT records on SEF (evidencija PDV, Serbia only): built from ledger lines that have no e-invoice ----
/** A ledger line without an e-invoice in SEF (booked from a PDF, an import, a foreign supplier) needs an individual VAT record. */
export const needsRecord = (d: Diff) => d.sef === null && d.led !== null;
export const recordsOf = (cid: ClientId) => diffsOf(cid).filter(needsRecord);
export const sumKey = (cid: ClientId) => `sum:${cid}`;
/** POPDV box of the record: reverse charge goes to the reverse-charge input box, the rest to purchases at the standard rate. */
export const recBox = (d: Diff): Box => (d.type === "rc" ? "b8e" : "b8a");
/** [base, VAT] of an individual record: the ledger figures; reverse charge has no VAT in the ledger, so it takes the calculated VAT at the client's rules. */
export const recAmount = (d: Diff, r: CountryRules): Pair => [d.led![0], d.led![1] > 0 ? d.led![1] : effectOf(d, r).inp];
export const recSummary = (cid: ClientId, r: CountryRules): Pair => recordsOf(cid).reduce<Pair>((s, d) => { const [b, v] = recAmount(d, r); return [s[0] + b, s[1] + v]; }, [0, 0]);
export const recDone = (rec: Record<string, boolean> | undefined, key: string) => !!rec?.[key];
/** Open gap of one document across ledger, SEF and VAT records: a record is missing, or the existing difference is not yet approved. */
export const docGap = (d: Diff, dec: Decisions, rec: Record<string, boolean> | undefined): "record" | "diff" | null =>
  needsRecord(d) ? (recDone(rec, d.id) ? null : "record") : dec[d.id]?.action === "confirmed" ? null : "diff";
