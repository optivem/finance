import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useTx } from "@/i18n/useTx";
import { Button } from "@/components/ui/button";
import { clientName } from "@/lib/clients";
import type { AdminLogRow } from "@/lib/contracts";
import {
  BACKGROUNDS, BRAND_FIELDS, BRAND_KEY, ON_ACCENT, DEFAULT_BRAND, MIN_CONTRAST, brandOf, brandStyle, contrastIn, isDefaultBrand, isHex, nearestPassing, passes, senderAddress,
  type Brand, type BrandField, type Mode,
} from "@/lib/brand";
import type { Who } from "@/lib/session";
import { StepActions, StepHeading } from "@/module-template/ModulePage";
import { ValidationIssue } from "@/module-template/ValidationIssue";

type Put = (key: string | null, value: unknown, entry: Omit<AdminLogRow, "at" | "by">) => void;

/** Length rules of the text fields (min, max characters). */
const LEN: Partial<Record<BrandField, [number, number]>> = { name: [2, 60], short: [2, 24], sender: [2, 60], signature: [2, 120] };
const DOMAIN = /^(?=.{4,80}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
const MONOGRAM = /^[\p{L}\p{N}]{1,3}$/u;
/** A value that must not be transliterated to Cyrillic (colours, addresses, what the user typed) goes in after t(). */
const SLOT = "⟦⟧", SLOT2 = "⟪⟫";
const EXAMPLE = "portal.firm.example";

/** One problem of a field, or null: always the value seen and what was expected (#108). */
function problemOf(f: BrandField, v: string): { key: string; seen: string; min?: number; max?: number } | null {
  const len = LEN[f];
  if (len) return v.trim().length < len[0] || v.length > len[1] ? { key: "length", seen: String(v.trim().length), min: len[0], max: len[1] } : null;
  if (f === "monogram") return MONOGRAM.test(v) ? null : { key: "monogram", seen: v };
  if (f === "accent" || f === "accentDark") return isHex(v) ? null : { key: "hex", seen: v };
  if (f === "domain") return DOMAIN.test(v) ? null : { key: "domain", seen: v };
  return null;
}

/** Shows its content at a device width, scaled down to fit the space it has (no horizontal scroll). */
function Device({ width, label, children, id }: { width: number; label: string; children: ReactNode; id: string }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ s: number; h?: number }>({ s: 1 });
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => { const s = Math.min(1, o.clientWidth / width); setFit({ s, h: Math.ceil(i.offsetHeight * s) }); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i);
    return () => ro.disconnect();
  }, [width]);
  return (
    <figure className={`ad-bp-device ad-bp-${id}`} data-device={id}>
      <figcaption className="small muted">{label}</figcaption>
      <div ref={outer} className="ad-bp-screen" style={{ height: fit.h }}>
        <div ref={inner} className="ad-bp-inner" style={{ width, transform: `scale(${fit.s})` }}>{children}</div>
      </div>
    </figure>
  );
}

/**
 * Branding tab (#113): the firm offers the solution under its own brand. Firm name, short name, logo initials, accent
 * colours for light and dark pages (contrast checked; a failing colour gets a seen / expected message and the nearest
 * colour that passes), email sender name and signature, and the custom address as text. A live preview at phone and
 * laptop width shows the unsaved values; saving applies them to the start screen's client choice, the client view and the
 * payment reminder emails. Reset brings back the default (the made-up "Lastavica Konto"). Every save and reset is logged.
 */
export function BrandingTab({ decisions, put, who }: { decisions: Record<string, unknown>; put: Put; who: Who | null }) {
  const { t } = useTranslation("admin");
  const { tx } = useTx();
  const saved = brandOf(decisions);
  const [draft, setDraft] = useState<Brand>(saved);
  const [touched, setTouched] = useState(false);
  const [said, setSaid] = useState("");
  const [err, setErr] = useState("");
  const allowed = !who || who.side === "admin";
  const slot = (s: string, v: string) => s.split(SLOT).join(v);

  const dirty = BRAND_FIELDS.some((f) => draft[f] !== saved[f]);
  const problems = BRAND_FIELDS.map((f) => ({ f, p: problemOf(f, draft[f]) })).filter((x) => x.p);
  const failing = (["light", "dark"] as Mode[]).filter((m) => isHex(m === "light" ? draft.accent : draft.accentDark) && !passes(m === "light" ? draft.accent : draft.accentDark, m));
  // The preview shows the draft; a colour that is not a colour yet falls back to the saved one.
  const shown: Brand = { ...draft, accent: isHex(draft.accent) ? draft.accent : saved.accent, accentDark: isHex(draft.accentDark) ? draft.accentDark : saved.accentDark };

  const set = (f: BrandField, v: string) => { setDraft((d) => ({ ...d, [f]: v })); setTouched(true); setSaid(""); setErr(""); };
  const label = (f: BrandField) => t(`brand.f.${f}`);
  const problemText = (f: BrandField) => {
    const p = problemOf(f, draft[f]);
    if (!p) return "";
    const [a, b] = t(`brand.err.${p.key}`, { field: label(f), seen: p.key === "length" ? p.seen : SLOT, min: p.min, max: p.max, example: SLOT2 }).split(SLOT2);
    return slot(b === undefined ? a : a + EXAMPLE + b, p.seen);
  };
  const ratio = (n: number) => (Math.floor(n * 10) / 10).toFixed(1);

  const save = () => {
    if (!allowed) return;
    if (problems.length || failing.length) { setErr(t("brand.fix", { count: problems.length + failing.length })); setTouched(true); return; }
    if (!dirty) { setSaid(t("brand.noChange")); return; }
    const changed = BRAND_FIELDS.filter((f) => draft[f] !== saved[f]);
    const next: Brand = { ...draft, accent: draft.accent.toLowerCase(), accentDark: draft.accentDark.toLowerCase() };
    put(BRAND_KEY, next, { id: BRAND_KEY, action: "brandChanged", subject: next.name, detail: changed.join(",") });
    setDraft(next);
    setSaid(t("brand.saved"));
    setErr("");
  };
  const reset = () => {
    if (!allowed) return;
    put(BRAND_KEY, { ...DEFAULT_BRAND }, { id: BRAND_KEY, action: "brandReset", subject: DEFAULT_BRAND.name });
    setDraft(DEFAULT_BRAND);
    setSaid(t("brand.resetDone", { name: tx(DEFAULT_BRAND.name) }));
    setErr("");
  };
  const discard = () => { setDraft(saved); setSaid(""); setErr(""); };

  const field = (f: BrandField, hint?: string) => {
    const msg = touched ? problemText(f) : "";
    const id = `br-${f}`;
    return (
      <div className="ad-field" key={f}>
        <label htmlFor={id}>{label(f)}</label>
        <input id={id} type="text" value={draft[f]} disabled={!allowed} aria-invalid={!!msg} aria-describedby={msg ? `${id}-err` : hint ? `${id}-hint` : undefined}
          onChange={(e) => set(f, e.target.value)} data-brand-field={f} autoComplete="off" spellCheck={f === "signature"} />
        {hint && !msg && <small id={`${id}-hint`} className="muted">{hint}</small>}
        {msg && <small id={`${id}-err`} className="ad-err" data-brand-error={f}>{msg}</small>}
      </div>
    );
  };
  const colour = (f: "accent" | "accentDark", mode: Mode) => {
    const v = draft[f], ok = isHex(v);
    const msg = touched ? problemText(f) : "";
    const id = `br-${f}`;
    const r = ok ? contrastIn(v, mode) : 0;
    const near = ok ? nearestPassing(v, mode) : "";
    const pass = ok && r >= MIN_CONTRAST;
    return (
      <div className={`ad-br-colour mode-${mode}`} data-contrast={mode} data-pass={pass ? "yes" : "no"}>
        <div className="ad-field">
          <label htmlFor={id}>{label(f)}</label>
          <div className="ad-br-pick">
            <input type="color" value={ok ? v.toLowerCase() : (mode === "light" ? saved.accent : saved.accentDark)} disabled={!allowed}
              aria-label={label(f)} onChange={(e) => set(f, e.target.value)} data-brand-picker={f} />
            <input id={id} type="text" className="mono" value={v} disabled={!allowed} aria-invalid={!!msg || (ok && !pass)} maxLength={7}
              onChange={(e) => set(f, e.target.value.trim())} data-brand-field={f} autoComplete="off" spellCheck={false} />
          </div>
          {msg && <small className="ad-err" data-brand-error={f}>{msg}</small>}
        </div>
        {ok && (
          <div className="ad-br-sample" style={{ "--s": v, "--s-on": ON_ACCENT[mode], "--s-bg": BACKGROUNDS[mode][0] } as CSSProperties}>
            <span className="ad-br-text">{t("brand.contrast.sample")}</span>
            <span className="ad-br-btn">{t("brand.contrast.button")}</span>
          </div>
        )}
        {ok && pass && <p className="small ad-br-ok" data-contrast-ok={mode}><b aria-hidden="true">✓</b> {t("brand.contrast.ok", { ratio: ratio(r), min: MIN_CONTRAST })}</p>}
        {ok && !pass && (
          <ValidationIssue alert issue={`contrast_${mode}`} className="ad-contrast-fail" source="user"
            field={<span data-contrast-fail={mode}>{label(f)} · {t(mode === "light" ? "brand.contrast.failLight" : "brand.contrast.failDark")}</span>}
            seen={<>{v} · {t("brand.contrast.seenRatio", { ratio: ratio(r) })}</>} expected={t("brand.contrast.minRatio", { min: MIN_CONTRAST })} reason={t("brand.contrast.why")}
            fix={{ text: slot(t("brand.contrast.nearest", { near: SLOT, ratio: ratio(contrastIn(near, mode)) }), near), apply: allowed ? () => set(f, near) : undefined, applyLabel: slot(t("brand.contrast.use", { near: SLOT }), near) }} />
        )}
      </div>
    );
  };

  const client = tx(clientName("c1"));
  const preview = (wide: boolean) => (
    <div className={`ad-bp ${wide ? "wide" : ""}`} style={brandStyle(shown)}>
      <div className="ad-bp-bar mono" translate="no">https://{shown.domain}</div>
      <div className="ad-bp-page">
        <header className="ad-bp-head">
          <span className="ad-bp-logo">{shown.monogram}</span>
          <div><strong>{tx(wide ? shown.name : shown.short)}</strong><small>{t("client-view:brandFor", { client })}</small></div>
        </header>
        <div className="ad-bp-cols">
          <section className="ad-bp-card">
            <p>{t("brand.preview.todo")}</p>
            <span className="ad-bp-btn">{t("brand.preview.button")}</span>
            <p className="ad-bp-link">{t("brand.preview.link")} →</p>
          </section>
          <section className="ad-bp-card ad-bp-mail">
            <p className="small"><b>{t("brand.preview.mail")}</b></p>
            <p className="small">{t("brand.preview.from")}: <b translate="no">{shown.sender}</b> <span className="mono">&lt;{senderAddress(shown)}&gt;</span></p>
            <p className="small muted">{t("brand.preview.mailBody")}</p>
            <p className="ad-bp-sig small"><span className="ad-bp-logo sm">{shown.monogram}</span><span translate="no">{shown.signature}</span></p>
          </section>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <StepHeading title={t("brand.title")} lead={t("brand.lead")} />
      <p className="ad-flash" role="status" aria-live="polite" data-brand-said>{said}</p>
      {!allowed && <p className="ad-note" data-brand-denied>{t("brand.onlyAdmin")}</p>}
      <p className="ad-note">{t("brand.appliesTo")}</p>
      <div className="ad-br" data-branding>
        <div className="card ad-br-form">
          <p className="small" data-brand-state>
            <span className={`tag ${isDefaultBrand(saved) ? "" : "approved"}`}>{t(isDefaultBrand(saved) ? "brand.isDefault" : "brand.isOwn")}</span>
            {dirty && <> <span className="tag warn" data-brand-dirty>{t("brand.unsaved")}</span></>}
          </p>
          <div className="ad-fields">
            {field("name")}
            {field("short")}
            {field("monogram", t("brand.hint.monogram"))}
          </div>
          <h4 className="ad-h4">{t("brand.contrast.title")}</h4>
          <p className="small muted">{t("brand.contrast.lead", { min: MIN_CONTRAST })}</p>
          <div className="ad-br-colours">
            {colour("accent", "light")}
            {colour("accentDark", "dark")}
          </div>
          <h4 className="ad-h4">{t("brand.emails")}</h4>
          <div className="ad-fields">
            {field("sender")}
            {field("signature")}
            {field("domain", slot(t("brand.hint.domain", { example: SLOT }), EXAMPLE))}
          </div>
          {err && <p className="ad-err" role="alert" data-brand-fix>{err}</p>}
          <div className="ad-ctl">
            <Button variant="primary" className="ad-mini" disabled={!allowed} onClick={save} data-brand-save>{t("brand.save")}</Button>
            {dirty && <Button className="ad-mini" onClick={discard} data-brand-discard>{t("brand.discard")}</Button>}
            <Button variant="ghost" className="ad-mini" disabled={!allowed || (isDefaultBrand(saved) && isDefaultBrand(draft))} onClick={reset} data-brand-reset>{t("brand.reset")}</Button>
          </div>
          <p className="muted small">{t("brand.simulated")}</p>
        </div>
        <section className="card ad-br-preview" aria-labelledby="br-pv-h" data-brand-preview>
          <h4 className="ad-h4" id="br-pv-h">{t("brand.preview.title")}</h4>
          <p className="small muted">{t("brand.preview.lead")}</p>
          <div className="ad-bp-devices">
            <Device width={360} label={t("brand.preview.phone")} id="phone">{preview(false)}</Device>
            <Device width={1024} label={t("brand.preview.laptop")} id="laptop">{preview(true)}</Device>
          </div>
        </section>
      </div>
      <StepActions />
    </>
  );
}
