// Home rules: days left to the VAT deadline, and the agency-impact sums (hours saved by automation -> extra clients and fees).
import { CLIENTS } from "@/lib/clients";

/** Whole days from the workspace date to the deadline. */
export const daysLeft = (today: Date, deadline: Date) => Math.round((deadline.getTime() - today.getTime()) / 86400000);

/** The clients' average planned hours per month: the default for "hours per client". */
export const avgPlanned = Math.round(CLIENTS.reduce((s, c) => s + c.work.budget, 0) / CLIENTS.length);

/** A typed-in value kept within the field's limits; anything that is not a number falls back to the default. */
export const clamp = (f: { def: number; min: number; max: number }, n: number) => Math.min(f.max, Math.max(f.min, Number.isFinite(n) ? n : f.def));

/** Clients a team can carry, and the effect of automating a share of the routine work. Pure, so the card only formats. */
export function impact(v: { team: number; teamHours: number; clientHours: number; auto: number; fee: number }) {
  const hoursAfter = v.clientHours * (1 - v.auto / 100);
  const teamHours = v.team * v.teamHours;
  const now = Math.floor(teamHours / v.clientHours);
  const after = hoursAfter > 0 ? Math.floor(teamHours / hoursAfter) : now;
  const extra = Math.max(0, after - now);
  return { hoursAfter, now, after, extra, month: extra * v.fee, year: extra * v.fee * 12 };
}
