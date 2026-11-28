import type { ClientId } from "@/lib/clients";
import type { Decisions } from "@/module-template/useDecisions";
import { DIFFS, RATE, VAT_CLIENTS, type Box, type Diff, type DiffType, type Pair, type VatClient } from "./data";

export const vatClient = (id: ClientId) => VAT_CLIENTS.find((c) => c.id === id)!;
export const diffsOf = (cid: ClientId) => DIFFS.filter((d) => d.client === cid);
const count = (cid: ClientId, types: DiffType[]) => diffsOf(cid).filter((d) => types.includes(d.type)).length;
export const sefN = (c: VatClient) => c.matched + count(c.id, ["ml", "mm", "wp", "dup"]);
export const ledN = (c: VatClient) => c.matched + count(c.id, ["ms", "mm", "wp", "rc"]) + 2 * count(c.id, ["dup"]);
export const totalN = (c: VatClient) => c.matched + diffsOf(c.id).length;
export const openOf = (cid: ClientId, dec: Decisions) => diffsOf(cid).filter((d) => dec[d.id]?.action !== "confirmed");
export const ready = (c: VatClient, dec: Decisions) => Math.floor(((totalN(c) - openOf(c.id, dec).length) / totalN(c)) * 100);
export const manualMin = (c: VatClient) => totalN(c) * 2.5;
export const autoMin = (c: VatClient) => Math.round(totalN(c) * 0.1 + diffsOf(c.id).length * 3 + 6);
export const avgReady = (dec: Decisions) => Math.floor(VAT_CLIENTS.reduce((s, c) => s + ready(c, dec), 0) / VAT_CLIENTS.length);

type Boxes = Record<string, Pair>;

/** Draft return: ledger as booked, plus the delta of every approved suggestion (when `applied`). */
export function calc(cid: ClientId, applied: boolean, dec: Decisions) {
  const c = vatClient(cid);
  const b: Boxes = {};
  (Object.keys(RATE) as (keyof typeof RATE)[]).forEach((k) => { b[k] = [c.base[k], Math.round(c.base[k] * RATE[k])]; });
  b.b3a = [0, 0]; b.b8e = [0, 0];
  if (applied) {
    diffsOf(cid).filter((d) => dec[d.id]?.action === "confirmed").forEach((d) => {
      (Object.entries(d.delta) as [Box, Pair][]).forEach(([k, [x, y]]) => { b[k][0] += x; b[k][1] += y; });
    });
  }
  const sum = (ks: string[], i: 0 | 1) => ks.reduce((s, k) => s + b[k][i], 0);
  b.b36 = [sum(["b32", "b34", "b3a"], 0), sum(["b32", "b34", "b3a"], 1)];
  b.b9 = [sum(["b8a", "b8g", "b8e"], 0), sum(["b8a", "b8g", "b8e"], 1)];
  return { b, out: b.b36[1], inp: b.b9[1], net: b.b36[1] - b.b9[1] };
}

/** Effect of one approved suggestion on output and input VAT. */
export function effectOf(d: Diff) {
  const inp = (["b8a", "b8g", "b8e"] as Box[]).reduce((s, k) => s + (d.delta[k] ? d.delta[k]![1] : 0), 0);
  const out = (["b32", "b34", "b3a"] as Box[]).reduce((s, k) => s + (d.delta[k] ? d.delta[k]![1] : 0), 0);
  return { inp, out };
}
