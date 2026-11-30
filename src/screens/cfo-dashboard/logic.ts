import type { ClientId } from "@/lib/clients";
import type { CfoData } from "@/lib/contracts";
import type { BaseLine, ClientData, Pl } from "./data";

/** The screen's reference data from GET /api/cfo-dashboard; the screen binds it before rendering and the helpers below read it. */
export let D: CfoData;
export const bindData = (d: CfoData) => { D = d; };
export const dataOf = (id: ClientId) => D.DATA.find((c) => c.id === id)!;

export type Line = BaseLine | "gp" | "ebitda";
export const BASE: BaseLine[] = ["rev", "cogs", "staff", "other"];
export const LINES: Line[] = ["rev", "cogs", "gp", "staff", "other", "ebitda"];
export const COST: Partial<Record<Line, true>> = { cogs: true, staff: true, other: true };

export type Status = "pending" | "accepted" | "edited" | "rejected";
export type Action = "accepted" | "edited" | "rejected" | "undone";
export interface Decision { status: Exclude<Status, "pending">; text?: string }
export type Decisions = Record<string, Decision>;
export interface LogEntry { at: Date; id: string; action: Action; before: Status; after: Status }

export const lineVal = (o: Pl, l: Line) => (l === "gp" ? o.rev - o.cogs : l === "ebitda" ? o.rev - o.cogs - o.staff - o.other : o[l]);

export interface Flag { id: string; c: ClientData; line: BaseLine; bud: number; act: number; diff: number; pct: number }

/** Variances above both thresholds, per client. */
export function flags(c: ClientData): Flag[] {
  return BASE.map((line) => {
    const bud = c.bud[line], act = c.act[line], diff = act - bud;
    return { id: `${c.id}-${line}`, c, line, bud, act, diff, pct: (diff / bud) * 100 };
  }).filter((f) => Math.abs(f.pct) > D.THR.pct && Math.abs(f.diff) > D.THR.rsd);
}
export const allFlags = () => D.DATA.flatMap(flags);
export const confOf = (id: string) => D.CONF[id];
export const stOf = (dec: Decisions, id: string): Status => dec[id]?.status ?? "pending";

export function counts(dec: Decisions) {
  const fl = allFlags(), n = (s: Status) => fl.filter((f) => stOf(dec, f.id) === s).length;
  return { total: fl.length, accepted: n("accepted"), edited: n("edited"), rejected: n("rejected"), pending: n("pending") };
}

export type Light = "g" | "a" | "r";
export interface Kpi { key: "rev" | "gm" | "ebitda" | "cash" | "dso" | "dpo"; kind: "pct" | "pp" | "d"; act: number; bud: number; oct: number; light: Light }

/** Headline KPIs with a traffic light against budget. */
export function kpis(c: ClientData): Kpi[] {
  const gm = (o: Pl) => ((o.rev - o.cogs) / o.rev) * 100;
  const rel = (a: number, b: number) => (a - b) / Math.abs(b);
  const lightRel = (a: number, b: number): Light => { const r = rel(a, b); return r >= -0.03 ? "g" : r >= -0.1 ? "a" : "r"; };
  const lightDays = (worse: number): Light => (worse <= 2 ? "g" : worse <= 5 ? "a" : "r");
  const eb = (o: Pl) => lineVal(o, "ebitda");
  const gmA = gm(c.act), gmB = gm(c.bud);
  return [
    { key: "rev", kind: "pct", act: c.act.rev, bud: c.bud.rev, oct: c.oct.rev, light: lightRel(c.act.rev, c.bud.rev) },
    { key: "gm", kind: "pp", act: gmA, bud: gmB, oct: c.oct.gm, light: gmA - gmB >= -1 ? "g" : gmA - gmB >= -3 ? "a" : "r" },
    { key: "ebitda", kind: "pct", act: eb(c.act), bud: eb(c.bud), oct: c.oct.ebitda, light: lightRel(eb(c.act), eb(c.bud)) },
    { key: "cash", kind: "pct", act: c.cash[0], bud: c.cash[1], oct: c.oct.cash, light: lightRel(c.cash[0], c.cash[1]) },
    { key: "dso", kind: "d", act: c.dso[0], bud: c.dso[1], oct: c.oct.dso, light: lightDays(c.dso[0] - c.dso[1]) },
    { key: "dpo", kind: "d", act: c.dpo[0], bud: c.dpo[1], oct: c.oct.dpo, light: lightDays(c.dpo[1] - c.dpo[0]) },
  ];
}

/** Hours to prepare the pack: fixed review time + 15 min per comment + 30 min more per rejected comment. */
export function hours(c: ClientData, dec: Decisions) {
  const fl = flags(c), rej = fl.filter((f) => stOf(dec, f.id) === "rejected").length;
  const before = c.hrs[0], after = c.hrs[1] + 0.25 * fl.length + 0.5 * rej;
  return { before, after, saved: before - after };
}
export const totalHours = (dec: Decisions) => D.DATA.reduce((s, c) => { const h = hours(c, dec); return { before: s.before + h.before, after: s.after + h.after, saved: s.saved + h.saved }; }, { before: 0, after: 0, saved: 0 });

export const findFlag = (id: string) => allFlags().find((f) => f.id === id)!;
export const clientData = (id: ClientId) => dataOf(id);
