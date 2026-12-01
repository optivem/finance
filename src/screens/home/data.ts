// Home: the workspace date and the VAT deadline (invented story, same as the vanilla home).
import type { ClientId } from "@/lib/clients";
import { avgPlanned } from "./logic";

export const TODAY = new Date(2026, 10, 28);
export const DEADLINE = new Date(2026, 11, 15);

/** The portfolio's money on TODAY per client, RSD (invented): cash at the bank, customer invoices past their due date and
 *  the VAT to pay for November. c1, c3 and c5 match the figures in their client view. */
export const PORTFOLIO: Record<ClientId, { cash: number; overdue: number; vat: number }> = {
  c1: { cash: 3418250, overdue: 1146000, vat: 412600 },
  c2: { cash: 2275900, overdue: 0, vat: 264300 },
  c3: { cash: 1162400, overdue: 388500, vat: 186200 },
  c4: { cash: 4930700, overdue: 0, vat: 521900 },
  c5: { cash: 2096300, overdue: 2214800, vat: 958400 },
  c6: { cash: 845600, overdue: 157200, vat: 98700 },
};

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
