// Helpers for state that travels over /api: Dates become ISO strings on the wire and are revived on the way back.
import { useEffect, useRef } from "react";

export type Wire<T> = T extends Date ? string : T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> } : T;

/** What a screen's GET returns: its (read-only) reference data plus the saved state of the viewer's session (null = untouched). */
export interface ScreenDto<D, S = never> { data: D; state: Wire<S> | null }

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
/** Turns ISO timestamps in saved state back into Dates. */
export function reviveDates<T>(v: unknown): T {
  if (typeof v === "string" && ISO.test(v)) return new Date(v) as T;
  if (Array.isArray(v)) return v.map((x) => reviveDates(x)) as T;
  if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, reviveDates(x)])) as T;
  return v as T;
}

/** Saves `state` through the API whenever it changes (not for the state the screen started with). */
export function usePersist<S>(save: (s: Wire<S>) => Promise<unknown>, state: S) {
  const first = useRef(state);
  useEffect(() => {
    if (state === first.current) return;
    save(state as unknown as Wire<S>).catch((e) => console.error("Saving to the demo API failed", e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}
