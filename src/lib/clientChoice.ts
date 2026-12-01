// The client the firm is working on (#128), shared by the shell bar and every screen that works client by client.
// Kept in session storage (one tab, one working session) and in the link as ?client=c3, so a shared link opens the same
// client. "All clients" is the absence of a choice: no storage entry, no parameter.
import { useSyncExternalStore } from "react";
import { CLIENT_IDS, type ClientId } from "./clients";

export type ClientChoice = ClientId | "all";
export const CLIENT_KEY = "demo-client";
export const CLIENT_PARAM = "client";
const EVENT = "demo-client-change";

export const isClientId = (v: unknown): v is ClientId => (CLIENT_IDS as readonly unknown[]).includes(v);

const saved = (): string | null => { try { return sessionStorage.getItem(CLIENT_KEY); } catch { return null; } };
const save = (v: ClientChoice) => {
  try { if (v === "all") sessionStorage.removeItem(CLIENT_KEY); else sessionStorage.setItem(CLIENT_KEY, v); } catch { /* storage blocked: only this page view knows */ }
};

/** The client named in the address bar (?client=c3 or ?client=all, any case), or null. */
function fromUrl(): ClientChoice | null {
  try {
    const v = new URL(window.location.href).searchParams.get(CLIENT_PARAM)?.toLowerCase();
    return v === "all" ? "all" : isClientId(v) ? v : null;
  } catch { return null; }
}

let current: ClientChoice = (() => {
  const u = fromUrl();
  if (u) { save(u); return u; }
  const s = saved();
  return isClientId(s) ? s : "all";
})();

/** Puts the choice into the address bar (no parameter for all clients); other parameters and the hash stay. */
export function syncClientParam() {
  try {
    const url = new URL(window.location.href);
    if (current === "all") url.searchParams.delete(CLIENT_PARAM); else url.searchParams.set(CLIENT_PARAM, current);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch { /* no address bar to update */ }
}

export function setClient(v: ClientChoice) {
  if (v !== current) { current = v; save(v); window.dispatchEvent(new Event(EVENT)); }
  syncClientParam();
}

/** After a navigation: a link that names a client wins, otherwise the current choice goes back into the address bar. */
export function adoptClientParam() {
  const u = fromUrl();
  if (u && u !== current) setClient(u); else syncClientParam();
}

/** A link to a screen with a client chosen, e.g. clientLink("/month-end-close/", "c3", "#step-2"). */
export const clientLink = (path: string, id: ClientId, hash = "") => `${path}?${CLIENT_PARAM}=${id}${hash}`;

const subscribe = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
const get = () => current;
/** The shared choice, re-rendering on every change. */
export const useClientChoice = (): ClientChoice => useSyncExternalStore(subscribe, get, () => "all" as ClientChoice);

/**
 * For a screen that shows one client at a time: the shared choice, or the screen's own default while "All clients" is chosen
 * (or the chosen client is not among `allowed`). Picking a client on the screen sets the shared choice.
 */
export function useClient(fallback: ClientId, allowed?: readonly ClientId[]): [ClientId, (id: ClientId) => void] {
  const c = useClientChoice();
  return [c !== "all" && (!allowed || allowed.includes(c)) ? c : fallback, setClient];
}
