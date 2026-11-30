// Seed data of the mock API, one slice per screen. A slice is what that screen's endpoints read and write.
// To add a screen (#60): add its slice here (seed + shape check) and its handlers in handlers.ts.
import type { CloseStateDto } from "@/lib/contracts";

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export interface Db { "month-end-close": CloseStateDto }

/** `seed` builds a fresh copy; `valid` rejects stored data of the wrong shape (then the seed is used). */
export const SLICES: { [K in keyof Db]: { seed: () => Db[K]; valid: (v: unknown) => boolean } } = {
  // The tracker starts with no decisions; its tasks and blockers are the typed data in src/screens/month-end-close/data.ts.
  "month-end-close": {
    seed: () => ({ decisions: {}, log: [] }),
    valid: (v) => isObj(v) && isObj(v.decisions) && Array.isArray(v.log),
  },
};

export const seedDb = (): Db => ({ "month-end-close": SLICES["month-end-close"].seed() });
