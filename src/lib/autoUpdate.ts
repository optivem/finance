import { useEffect } from "react";
import { useLocation } from "react-router-dom";

declare const __BUILD_ID__: string;

const POLL_MS = 2 * 60 * 1000;
let stale = false;

/** True when the deployed build differs from the one running in this tab. */
async function newerBuildOut(): Promise<boolean> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return false;
    const { id } = (await res.json()) as { id?: string };
    return typeof id === "string" && id !== __BUILD_ID__;
  } catch {
    return false; // offline or blocked: try again later
  }
}

/**
 * Keeps an open tab on the latest deploy without a hard reload.
 * Checks every 2 minutes and when the tab comes back into view; a newer build reloads the page
 * at once if the tab is hidden or just came back, otherwise on the next navigation between screens.
 */
export function useAutoUpdate() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const check = async () => {
      if (stale || !(await newerBuildOut())) return;
      stale = true;
      if (document.visibilityState === "hidden") location.reload();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (stale) location.reload();
      else void check();
    };
    // A lazy screen whose hashed file is gone after a deploy: reload once instead of a blank screen.
    const onPreloadError = (e: Event) => {
      if (sessionStorage.getItem("reloaded-for") === __BUILD_ID__) return;
      sessionStorage.setItem("reloaded-for", __BUILD_ID__);
      e.preventDefault();
      location.reload();
    };
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("vite:preloadError", onPreloadError);
    };
  }, []);

  // Navigation between screens is a safe moment: nothing is being typed.
  useEffect(() => { if (stale) location.reload(); }, [pathname]);
}
