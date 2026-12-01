// The one period of the demo (#128): November 2026, open until month-end close is signed off, then locked.
// The sign-off is kept in localStorage like the sign-in; "Reset demo data" opens the period again.
import { useSyncExternalStore } from "react";
import { DEMO_RESET_EVENT } from "./api";

export const SIGNOFF_KEY = "demo-period-signoff";
const EVENT = "demo-period-change";

export interface SignOff { by: string; at: string }

const isSignOff = (v: unknown): v is SignOff => typeof v === "object" && v !== null && typeof (v as SignOff).by === "string" && typeof (v as SignOff).at === "string";
let cacheRaw: string | null | undefined, cache: SignOff | null = null;
const read = (): string | null => { try { return localStorage.getItem(SIGNOFF_KEY); } catch { return null; } };
function getSignOff(): SignOff | null {
  const raw = read();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try { const v: unknown = JSON.parse(raw ?? "null"); cache = isSignOff(v) ? v : null; } catch { cache = null; }
  }
  return cache;
}
function write(s: SignOff | null) {
  try { if (s) localStorage.setItem(SIGNOFF_KEY, JSON.stringify(s)); else localStorage.removeItem(SIGNOFF_KEY); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

/** Month-end close sign-off: locks the period. */
export const signOffPeriod = (by: string) => write({ by, at: new Date().toISOString() });
/** Takes the sign-off back: the period is open again. */
export const reopenPeriod = () => write(null);

if (typeof window !== "undefined") window.addEventListener(DEMO_RESET_EVENT, reopenPeriod);

const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener("storage", fn); };
};
/** The sign-off of the period, or null while it is open. */
export const usePeriodSignOff = () => useSyncExternalStore(subscribe, getSignOff, () => null);
