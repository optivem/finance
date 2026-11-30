import type { Process } from "./data";

// Quadrant split: impact >= 7 is high, effort <= 5 is low.
export const IMPACT_HIGH = 7;
export const EFFORT_LOW = 5;

export const CSV_HEAD = ["rank", "process", "hours_per_month", "hours_score", "error_score", "clarity_score", "data_score", "impact", "effort", "priority", "quadrant", "status", "link"];
export const SITE = "https://finance.optivem.com/";

export type Quadrant = "win" | "bet" | "fill" | "not";
export interface Ranked extends Process { rank: number }

export const impact = (p: Process) => p.hours + p.errors;
export const effort = (p: Process) => 12 - p.clarity - p.data;
export const prio = (p: Process) => impact(p) - effort(p);
export const quad = (p: Process): Quadrant =>
  impact(p) >= IMPACT_HIGH ? (effort(p) <= EFFORT_LOW ? "win" : "bet") : effort(p) <= EFFORT_LOW ? "fill" : "not";

/** Ranks the processes from GET /api/automation-map and sums the hours. */
export function rank(processes: Process[]) {
  const RANKED: Ranked[] = processes.slice()
    .sort((a, b) => prio(b) - prio(a) || b.hrs - a.hrs)
    .map((p, i) => ({ ...p, rank: i + 1 }));
  const BUILT = RANKED.filter((p) => p.status === "built");
  return {
    RANKED, BUILT,
    TOTAL_HOURS: RANKED.reduce((s, p) => s + p.hrs, 0),
    COVERED_HOURS: BUILT.reduce((s, p) => s + p.hrs, 0),
    BIGGEST: RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0],
  };
}
