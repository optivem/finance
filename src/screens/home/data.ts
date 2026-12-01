// Home: the workspace date and the VAT deadline (invented story, same as the vanilla home).
import { avgPlanned } from "./logic";

export const TODAY = new Date(2026, 10, 28);
export const DEADLINE = new Date(2026, 11, 15);

/** The inputs of "What this means for your agency": default and limits of each field. */
export type Field = "team" | "teamHours" | "clientHours" | "auto" | "fee";
export interface FieldSpec { def: number; min: number; max: number; step: number }
export const FIELDS: Record<Field, FieldSpec> = {
  team: { def: 3, min: 1, max: 50, step: 1 },
  teamHours: { def: 140, min: 20, max: 180, step: 5 },
  clientHours: { def: avgPlanned, min: 1, max: 200, step: 1 },
  auto: { def: 30, min: 0, max: 60, step: 5 },
  fee: { def: 40000, min: 0, max: 1000000, step: 5000 },
};
