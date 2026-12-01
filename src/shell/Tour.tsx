import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { resetDemoData } from "@/lib/api";
import { getSession, signIn, type Who } from "@/lib/session";
import { screenSlugs } from "@/router-data";
import { useWhoText } from "./SessionChip";
import { TOUR_STOPS, slugOf, type TourStop } from "./tourStops";
import "./tour.css";

// The guided tour (#105): a presenter mode that walks through the demo as one story. The stops live in tourStops.ts;
// this is the overlay: a ring around the screen's `data-tour` element (the rest of the page dimmed, still clickable),
// the text in a card (a bottom sheet on phones), Back / Next / Exit, Esc exits. The current stop is kept per tab
// (sessionStorage), so a reload continues the tour.

const KEY = "demo-tour";
const EVENT = "demo-tour-change";
let mem: string | null = null;
const read = (): string | null => { try { return sessionStorage.getItem(KEY); } catch { return mem; } };
const write = (v: number | null) => {
  mem = v === null ? null : String(v);
  try { if (v === null) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, String(v)); } catch { /* storage blocked: memory only */ }
  window.dispatchEvent(new Event(EVENT));
};
const getStop = (): number | null => { const r = read(); return r !== null && /^\d+$/.test(r) ? +r : null; };
const subscribe = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
const useTourStop = () => useSyncExternalStore(subscribe, getStop, () => null);

/** The stops whose screens exist. */
const STOPS: TourStop[] = TOUR_STOPS.filter((s) => screenSlugs.includes(slugOf(s.path)));

/** Starts the tour: the demo data back to the start, then the first stop. */
export async function startTour() {
  try { await resetDemoData(); } catch { /* the tour still runs on the current data */ }
  write(0);
}
export const exitTour = () => write(null);

/** "Take the tour" (start screen and home). */
export function TourButton({ className }: { className?: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="primary" className={`tour-take${className ? " " + className : ""}`} disabled={busy} data-tour-start
      onClick={async () => { setBusy(true); try { await startTour(); } finally { setBusy(false); } }}>
      <span aria-hidden="true">▶ </span>{t("tour.take")}
    </Button>
  );
}

const sameWho = (a: Who | undefined, b: Who) => !!a && JSON.stringify(a) === JSON.stringify(b);

/** Mounted once by the shell; renders nothing while no tour runs. */
export function Tour() {
  const i = useTourStop();
  if (i === null || !STOPS.length) return null;
  return <TourOverlay i={Math.min(i, STOPS.length - 1)} />;
}

interface Box { top: number; left: number; width: number; height: number }

function TourOverlay({ i }: { i: number }) {
  const { t } = useTranslation();
  const whoText = useWhoText();
  const nav = useNavigate();
  const stop = STOPS[i], last = i === STOPS.length - 1;
  const panel = useRef<HTMLElement>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  // Arrive at the stop: sign in as its person, open its screen (and step), then look for the element to highlight.
  useEffect(() => {
    setEl(null); setBox(null);
    const s = getSession();
    if (stop.who && (s?.viewingAs || !sameWho(s?.who, stop.who))) signIn(stop.who);
    nav(stop.path);
    // Same screen, other step: the step navigation follows the hash on hashchange, which navigate() does not fire.
    const hash = stop.path.includes("#") ? window.setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 0) : 0;
    let tries = 0, timer = 0;
    const find = () => {
      const e = document.querySelector<HTMLElement>(`[data-tour="${stop.target}"]`);
      if (e && e.getBoundingClientRect().height > 0) { setEl(e); return; }
      if (++tries < 60) timer = window.setTimeout(find, 100);
      else window.scrollTo(0, 0);
    };
    timer = window.setTimeout(find, 120);
    panel.current?.focus({ preventScroll: true });
    return () => { window.clearTimeout(timer); window.clearTimeout(hash); };
  }, [i]);

  // The visible area for the highlight: below the sticky top bar, above the tour card.
  const area = useCallback(() => {
    const bar = document.querySelector(".shell-bar")?.getBoundingClientRect();
    const top = Math.max(0, bar && bar.height ? bar.bottom : 0);
    const p = panel.current?.getBoundingClientRect();
    // A card at the side (phone landscape) leaves almost no room above it: then the area runs to the bottom of the screen.
    const bottom = p && !(p.left > 8 && p.top - top < 120) ? p.top : window.innerHeight;
    return { top, bottom };
  }, []);

  // Room under the page so the last element can still scroll above the card.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const pad = () => root.style.setProperty("--tour-pad", `${Math.ceil((panel.current?.offsetHeight ?? 0) + 24)}px`);
    pad(); root.classList.add("tour-on");
    const ro = new ResizeObserver(pad);
    if (panel.current) ro.observe(panel.current);
    return () => { ro.disconnect(); root.classList.remove("tour-on"); root.style.removeProperty("--tour-pad"); };
  }, []);

  // Scroll the element just under the top bar, then keep the ring on it while the page scrolls or resizes.
  useEffect(() => {
    if (!el) return;
    const place = () => {
      const a = area(), r = el.getBoundingClientRect();
      window.scrollTo({ top: Math.max(0, window.scrollY + r.top - a.top - 12), behavior: "instant" as ScrollBehavior });
    };
    place();
    const again = window.setTimeout(place, 350); // after late layout (images, fonts, lists that grow)
    let raf = 0;
    const track = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!el.isConnected) { setBox(null); return; }
        const a = area(), r = el.getBoundingClientRect(), pad = 4;
        const top = Math.max(r.top - pad, a.top + 2), bottom = Math.min(r.bottom + pad, a.bottom - 6);
        const left = Math.max(r.left - pad, 2), right = Math.min(r.right + pad, window.innerWidth - 2);
        setBox(bottom - top > 8 && right - left > 8 ? { top, left, width: right - left, height: bottom - top } : null);
      });
    };
    track();
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", track);
    const ro = new ResizeObserver(track);
    ro.observe(el); if (panel.current) ro.observe(panel.current);
    return () => { window.clearTimeout(again); cancelAnimationFrame(raf); window.removeEventListener("scroll", track); window.removeEventListener("resize", track); ro.disconnect(); };
  }, [el, area]);

  // Esc exits (unless a dialog of the screen is open: Esc closes that first).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      exitTour();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  return (
    <div className="tour" data-tour-stop={stop.id}>
      {box && <div className="tour-ring" aria-hidden="true" data-tour-ring style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />}
      <section ref={panel} className="tour-panel" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-text" tabIndex={-1} data-tour-panel>
        <p className="tour-count" aria-live="polite">{t("tour.label")} · {t("tour.count", { n: i + 1, count: STOPS.length })}</p>
        <div className="tour-progress" aria-hidden="true"><span style={{ width: `${((i + 1) / STOPS.length) * 100}%` }} /></div>
        <h2 id="tour-title" className="tour-title">{t(`tour.stops.${stop.id}.title`)}</h2>
        <p id="tour-text" className="tour-text">{t(`tour.stops.${stop.id}.text`)}</p>
        {stop.who && <p className="tour-who small muted" data-tour-who>{t("tour.as", { who: whoText(stop.who) })}</p>}
        <div className="tour-actions">
          <Button onClick={() => write(i - 1)} disabled={i === 0} data-tour-back>{t("tour.back")}</Button>
          <Button variant="primary" onClick={() => (last ? exitTour() : write(i + 1))} data-tour-next>{last ? t("tour.finish") : t("tour.next")}</Button>
          <Button variant="link" className="tour-exit" onClick={exitTour} data-tour-exit>{t("tour.exit")}</Button>
        </div>
      </section>
    </div>
  );
}
