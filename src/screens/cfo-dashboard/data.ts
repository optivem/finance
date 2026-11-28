// CFO dashboard: typed data. All data is invented. Amounts are written in millions of RSD and converted to RSD below.
// Text lives in i18n/en.json and i18n/sr.json. Clients come from src/lib/clients.ts and are referred to by id.
import type { ClientId } from "@/lib/clients";

export const THR = { pct: 10, rsd: 500000 }; // a variance gets an AI comment when it is above both
export const LOW_CONF = 70;                  // below this the comment is flagged

export type BaseLine = "rev" | "cogs" | "staff" | "other";
export type Pl = Record<BaseLine, number>;

export interface ClientData {
  id: ClientId;
  bud: Pl; act: Pl;
  oct: { rev: number; gm: number; ebitda: number; cash: number; dso: number; dpo: number };
  /** [actual, budget] */
  cash: [number, number]; dso: [number, number]; dpo: [number, number];
  /** Twelve months December 2025 .. November 2026 (the last month is computed from the November actuals). */
  rev12: number[]; gm12: number[];
  /** Hours to prepare the pack: before (spreadsheets) and the fixed part after (AI draft). */
  hrs: [number, number];
}

const M = (v: number) => Math.round(v * 1e6);
const raw: ClientData[] = [
  { id: "c1", bud: { rev: 62, cogs: 41, staff: 8.2, other: 5.4 }, act: { rev: 71.3, cogs: 47.6, staff: 8.35, other: 5.3 },
    oct: { rev: 58.9, gm: 31.5, ebitda: 7.9, cash: 14.2, dso: 44, dpo: 36 }, cash: [18.4,15], dso: [41,45], dpo: [38,35],
    rev12: [49.5,47.2,44.8,46.1,50.3,53,55.6,52.4,54.9,56.3,58.9], gm12: [31.8,31.2,30.5,30.9,31.4,32,32.5,31,31.8,31.6,31.5], hrs: [11,3] },
  { id: "c2", bud: { rev: 38, cogs: 19.5, staff: 9.8, other: 4.3 }, act: { rev: 37.1, cogs: 19, staff: 10.9, other: 4.25 },
    oct: { rev: 38.4, gm: 47.8, ebitda: 3.7, cash: 9.3, dso: 51, dpo: 34 }, cash: [9.1,9.5], dso: [52,50], dpo: [33,35],
    rev12: [36.2,35.8,36.9,37.4,37,38.1,38.6,36.5,37.2,38,38.4], gm12: [47.6,47.9,48.1,47.5,47.8,48.3,48,47.2,47.7,47.9,47.8], hrs: [8,2.5] },
  { id: "c3", bud: { rev: 29, cogs: 10.4, staff: 9, other: 6.1 }, act: { rev: 24.2, cogs: 8.9, staff: 9.3, other: 7 },
    oct: { rev: 27.5, gm: 62, ebitda: 0.6, cash: 4.6, dso: 26, dpo: 42 }, cash: [3.3,5], dso: [28,25], dpo: [45,40],
    rev12: [24.1,22.4,21.8,23.2,26.5,31,38.2,44.6,41.3,33.5,27.5], gm12: [60.5,59.8,59,60.2,61.5,62.6,63.8,64.5,64,63.2,62], hrs: [9,3] },
  { id: "c4", bud: { rev: 21, cogs: 12, staff: 3.2, other: 1.9 }, act: { rev: 22.1, cogs: 12.3, staff: 3.15, other: 2.35 },
    oct: { rev: 20.6, gm: 41.5, ebitda: 4, cash: 12.1, dso: 39, dpo: 40 }, cash: [12.7,12], dso: [38,40], dpo: [41,40],
    rev12: [18.2,17.6,18.9,19.8,20.4,21.3,22.5,22.9,22.1,21,20.6], gm12: [40.1,39.8,40.5,41,41.3,41.8,42,42.2,41.9,41.6,41.5], hrs: [6,2] },
  { id: "c5", bud: { rev: 54, cogs: 39, staff: 7, other: 3.5 }, act: { rev: 45.5, cogs: 36.2, staff: 7.1, other: 4.9 },
    oct: { rev: 52.8, gm: 18.9, ebitda: 1.1, cash: 3.8, dso: 68, dpo: 47 }, cash: [2.1,6], dso: [74,60], dpo: [49,45],
    rev12: [50.2,44.1,38.9,41.5,47.3,52.6,55.8,57.1,56,54.2,52.8], gm12: [19.4,18.2,17.5,18,19.1,20.2,20.8,21.1,20.6,19.7,18.9], hrs: [10,3] },
  { id: "c6", bud: { rev: 33, cogs: 17, staff: 6.8, other: 3 }, act: { rev: 34.2, cogs: 19.1, staff: 6.7, other: 3 },
    oct: { rev: 33.6, gm: 44.8, ebitda: 5.5, cash: 15.2, dso: 46, dpo: 37 }, cash: [14.9,15.5], dso: [47,45], dpo: [36,38],
    rev12: [31.4,32,31.2,32.8,33.1,32.5,33.4,32.9,33.8,33,33.6], gm12: [44.2,44.5,44,44.6,44.9,44.7,45.1,44.8,45,44.9,44.8], hrs: [7,2.5] },
];

export const DATA: ClientData[] = raw.map((c) => {
  const mp = (o: Pl): Pl => ({ rev: M(o.rev), cogs: M(o.cogs), staff: M(o.staff), other: M(o.other) });
  const bud = mp(c.bud), act = mp(c.act);
  return {
    id: c.id, bud, act, hrs: c.hrs,
    oct: { ...c.oct, rev: M(c.oct.rev), ebitda: M(c.oct.ebitda), cash: M(c.oct.cash) },
    cash: [M(c.cash[0]), M(c.cash[1])], dso: c.dso, dpo: c.dpo,
    rev12: [...c.rev12.map(M), act.rev],
    gm12: [...c.gm12, Math.round(((act.rev - act.cogs) / act.rev) * 1000) / 10],
  };
});
export const dataOf = (id: ClientId) => DATA.find((c) => c.id === id)!;

// AI drafts: confidence in %. The texts are in i18n under comments.<client>-<line>.
export const CONF: Record<string, number> = {
  "c1-rev": 91,
  "c1-cogs": 84,
  "c2-staff": 78,
  "c3-rev": 88,
  "c3-cogs": 82,
  "c3-other": 65,
  "c5-rev": 62,
  "c5-other": 79,
  "c6-cogs": 93,
};
