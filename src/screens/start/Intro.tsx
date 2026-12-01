import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { formatInt } from "@/lib/format";
import {
  ACCOUNTANT, EXCEPTION_CLIENT, FIRM_CLIENTS, HOURS, LOG_TIME, OVERNIGHT, REVIEWER, SCENES, SCENE_MS, VOLUME, introSeen, markIntroSeen,
  type Scene,
} from "./intro-data";
import "./intro.css";

type Mode = "play" | "pause" | "end" | "closed";

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Animated intro (#140): an accountant's month-end in five scenes of about 8 s, built in HTML/CSS/SVG.
 * Plays by itself on the first visit only; Pause, Skip and Replay. With reduced motion the scenes are static cards.
 */
export function Intro({ onTry }: { onTry: () => void }) {
  const { t } = useTranslation("start");
  const [still] = useState(reducedMotion);
  const [mode, setMode] = useState<Mode>(() => (introSeen() ? "closed" : "play"));
  const [scene, setScene] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const last = useRef<number | null>(null);

  useEffect(() => { if (mode !== "closed") markIntroSeen(); }, [mode]);

  // One clock for the whole intro: it advances only while playing, so Pause keeps the place in the scene.
  useEffect(() => {
    if (still || mode !== "play") { last.current = null; return; }
    const id = window.setInterval(() => {
      const now = performance.now();
      const step = last.current === null ? 0 : now - last.current;
      last.current = now;
      setElapsed((e) => e + step);
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, still]);

  useEffect(() => {
    if (elapsed < SCENE_MS) return;
    if (scene < SCENES.length - 1) { setScene(scene + 1); setElapsed(0); } else { setElapsed(SCENE_MS); setMode("end"); }
  }, [elapsed, scene]);

  const replay = () => { setScene(0); setElapsed(0); setMode("play"); };
  const close = () => setMode("closed");
  const tryIt = () => { setMode("closed"); onTry(); };

  if (mode === "closed") {
    return (
      <section className="in in-closed" aria-label={t("intro.label")} data-intro="closed">
        <button type="button" className="in-watch" onClick={replay} data-intro-replay>
          <span className="in-watch-ico" aria-hidden="true">▶</span>
          <span className="in-watch-txt"><strong>{t("intro.watch")}</strong><small>{t("intro.watchHint")}</small></span>
        </button>
      </section>
    );
  }

  if (still) {
    return (
      <section className="in in-still" aria-label={t("intro.label")} data-intro="still">
        <div className="in-bar">
          <h2 className="in-h">{t("intro.watchHint")}</h2>
          <button type="button" className="in-btn" onClick={close} data-intro-skip>{t("intro.hide")}</button>
        </div>
        <ol className="in-cards" data-scroll>
          {SCENES.map((s, i) => (
            <li key={s} className="in-card"><SceneView id={s} n={i + 1} onTry={tryIt} /></li>
          ))}
        </ol>
      </section>
    );
  }

  const paused = mode === "pause";
  return (
    <section className={`in in-anim${paused ? " paused" : ""}`} aria-label={t("intro.label")} data-intro={mode}>
      <div className="in-prog" aria-hidden="true">
        {SCENES.map((s, i) => (
          <span key={s} className="in-seg"><span style={{ width: `${i < scene ? 100 : i > scene ? 0 : Math.min(100, (elapsed / SCENE_MS) * 100)}%` }} /></span>
        ))}
      </div>
      <div className="in-stage">
        {SCENES.map((s, i) => (
          <div key={s} className={`in-scene${i === scene ? " on" : ""}`} aria-hidden={i !== scene} data-scene={i + 1}>
            {/* The key restarts the scene's CSS animation each time it is shown. */}
            <SceneView key={i === scene ? "on" : "off"} id={s} n={i + 1} onTry={tryIt} />
          </div>
        ))}
      </div>
      <div className="in-ctrl">
        <span className="in-of muted small" aria-live="polite">{t("intro.of", { n: scene + 1, total: SCENES.length })}</span>
        {mode === "end" ? (
          <button type="button" className="in-btn" onClick={replay} data-intro-replay>↺ {t("intro.replay")}</button>
        ) : (
          <button type="button" className="in-btn" aria-pressed={paused} onClick={() => setMode(paused ? "play" : "pause")} data-intro-pause>
            {paused ? `▶ ${t("intro.play")}` : `❚❚ ${t("intro.pause")}`}
          </button>
        )}
        <button type="button" className="in-btn" onClick={close} data-intro-skip>{mode === "end" ? t("intro.hide") : t("intro.skip")}</button>
      </div>
    </section>
  );
}

function SceneView({ id, n, onTry }: { id: Scene; n: number; onTry: () => void }) {
  const { t } = useTranslation("start");
  const { tx, locale } = useTx();
  const num = (x: number) => formatInt(x, locale);
  const head = (
    <header className="in-head">
      <span className="in-kick"><span className="in-n">{n}</span>{t(`intro.${id}.kicker`)}</span>
      <h3 className="in-title">{t(`intro.${id}.title`, { count: FIRM_CLIENTS })}</h3>
    </header>
  );
  const caption = <p className="in-cap">{t(`intro.${id}.caption`, { count: FIRM_CLIENTS })}</p>;

  if (id === "s1") return (
    <div className="in-sc in-s1">
      {head}
      <div className="in-vis">
        <ul className="in-pile">
          <li style={{ ["--d" as string]: "0.3s" }}><DocIcon /><span>{t("intro.s1.invoices", { n: num(VOLUME.invoices) })}</span></li>
          <li style={{ ["--d" as string]: "0.9s" }}><DocIcon /><span>{t("intro.s1.bank", { n: num(VOLUME.lines) })}</span></li>
          <li style={{ ["--d" as string]: "1.5s" }}><DocIcon /><span>{t("intro.s1.docs")}</span></li>
        </ul>
        <p className="in-due"><ClockIcon /><span><strong>{t("intro.s1.deadline")}</strong> <span className="in-left">{t("intro.s1.left")}</span></span></p>
      </div>
      {caption}
    </div>
  );

  if (id === "s2") return (
    <div className="in-sc in-s2">
      {head}
      <ul className="in-vis in-rows">
        {OVERNIGHT.map((r, i) => (
          <li key={r.client} className={r.conf < 80 ? "low" : ""} style={{ ["--d" as string]: `${0.5 + i * 0.9}s` }}>
            <span className="in-mark" aria-hidden="true">{r.conf < 80 ? "!" : "✓"}</span>
            <span className="in-row-t"><strong>{tx(r.client)}</strong><small>{t(`intro.s2.${r.what}`)}</small></span>
            <span className="in-conf" title={t("intro.s2.conf")}>{r.conf}%</span>
          </li>
        ))}
      </ul>
      {caption}
    </div>
  );

  if (id === "s3") return (
    <div className="in-sc in-s3">
      {head}
      <div className="in-vis in-exc">
        <p className="in-exc-t"><strong>{tx(EXCEPTION_CLIENT)}</strong><span>{t("intro.s3.issue")}</span></p>
        <p className="in-exc-s small">{t("intro.s3.suggest")}</p>
        <p className="in-fake"><span className="in-ok">✓ {t("intro.s3.approve")}</span><span className="in-keep">{t("intro.s3.keep")}</span></p>
        <p className="in-log small"><LogIcon />{t("intro.s3.log", { who: tx(ACCOUNTANT), time: LOG_TIME })}</p>
      </div>
      {caption}
    </div>
  );

  if (id === "s4") return (
    <div className="in-sc in-s4">
      {head}
      <div className="in-vis in-ready">
        <ul className="in-list">
          {(["popdv", "pppdv", "fs"] as const).map((k, i) => (
            <li key={k} style={{ ["--d" as string]: `${0.5 + i * 0.8}s` }}><span className="in-mark" aria-hidden="true">✓</span><span>{t(`intro.s4.${k}`)}</span></li>
          ))}
        </ul>
        <p className="in-stamp"><strong>{t("intro.s4.stamp")}</strong><small>{t("intro.s4.who", { who: tx(REVIEWER) })}</small></p>
      </div>
      {caption}
    </div>
  );

  return (
    <div className="in-sc in-s5">
      {head}
      <div className="in-vis in-saved">
        <p className="in-big"><strong>{t("intro.s5.hours", { n: num(HOURS.saved) })}</strong><span>{t("intro.s5.saved")}</span></p>
        <p className="in-bars" aria-hidden="true">
          <span className="in-bar-today" />
          <span className="in-bar-with" style={{ ["--w" as string]: `${Math.round((HOURS.with / HOURS.today) * 100)}%` }} />
        </p>
        <p className="small">{t("intro.s5.from", { today: num(HOURS.today), with: num(HOURS.with) })}</p>
        <button type="button" className="in-try" onClick={onTry} data-intro-try>{t("intro.try")} →</button>
      </div>
      {caption}
    </div>
  );
}

const DocIcon = () => (
  <svg className="in-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M6 2h8l5 5v15H6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M14 2v5h5M9 12h7M9 16h7" fill="none" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);
const ClockIcon = () => (
  <svg className="in-ico in-clock" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path className="in-hand" d="M12 12V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M12 12h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
const LogIcon = () => (
  <svg className="in-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" fill="none" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);
