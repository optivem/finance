// White label (#113): the firm's own brand on everything its clients see. The values are set once on the admin page
// (Branding tab) and saved in the admin state as `brand`; the client-facing parts (the start screen's client choice, the
// client view, the reminder emails) read them and get them as CSS custom properties. The firm's internal screens keep the
// product theme. The default brand is the made-up "Lastavica Konto". Nothing here is a real firm, domain or address.
import type { CSSProperties } from "react";
import { useAdminDecisions } from "./permissions";

export interface Brand {
  /** Firm name, e.g. on the client view's header. */ name: string;
  /** Short name, where space is tight (the phone header, the start screen). */ short: string;
  /** Logo initial / monogram, one to three letters. */ monogram: string;
  /** Accent colour on light pages and on dark pages (#rrggbb). */ accent: string; accentDark: string;
  /** Sender name of client-facing emails. */ sender: string;
  /** Signature line under client-facing emails. */ signature: string;
  /** Custom address, shown as text only (nothing is set up). */ domain: string;
}

export const DEFAULT_BRAND: Brand = {
  name: "Lastavica Konto", short: "Lastavica", monogram: "LK", accent: "#0f766e", accentDark: "#5eead4",
  sender: "Lastavica Konto", signature: "Lastavica Konto d.o.o. · Beograd", domain: "portal.lastavica.example",
};
export const BRAND_KEY = "brand";
export const BRAND_FIELDS = ["name", "short", "monogram", "accent", "accentDark", "sender", "signature", "domain"] as const;
export type BrandField = (typeof BRAND_FIELDS)[number];

// ---- Contrast (WCAG 2): accent text and buttons need 4.5:1 against the page and the cards of each theme ----
/** Page and card colours of the light and dark product theme (src/styles/theme.css: --t-bg, --t-surface). */
export const BACKGROUNDS = { light: ["#ffffff", "#f4f6f9"], dark: ["#12233a", "#0b1626"] } as const;
export type Mode = keyof typeof BACKGROUNDS;
/** Text on the accent: white on light pages, the dark page colour on dark pages. */
export const ON_ACCENT: Record<Mode, string> = { light: "#ffffff", dark: "#0b1626" };
export const MIN_CONTRAST = 4.5;

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** The lowest contrast of a colour against the backgrounds of a theme. */
export const contrastIn = (hex: string, mode: Mode) => Math.min(...BACKGROUNDS[mode].map((bg) => contrast(hex, bg)));
export const passes = (hex: string, mode: Mode) => isHex(hex) && contrastIn(hex, mode) >= MIN_CONTRAST;

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function toHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
/**
 * The nearest colour that passes in a theme: same hue and saturation, darker on light pages, lighter on dark pages,
 * one step of lightness at a time. The colour itself when it already passes.
 */
export function nearestPassing(hex: string, mode: Mode): string {
  if (!isHex(hex)) return mode === "light" ? DEFAULT_BRAND.accent : DEFAULT_BRAND.accentDark;
  if (passes(hex, mode)) return hex.toLowerCase();
  const [h, s, l] = toHsl(hex);
  const step = mode === "light" ? -0.005 : 0.005;
  for (let x = l + step; x >= 0 && x <= 1; x += step) {
    const c = toHex(h, s, x);
    if (passes(c, mode)) return c;
  }
  return mode === "light" ? "#000000" : "#ffffff";
}

// ---- Stored values ----
const text = (v: unknown, dflt: string, max: number) => (typeof v === "string" && v.trim() && v.length <= max ? v : dflt);
/** The brand in force: the saved values that are well-formed, the default for the rest. */
export function brandOf(decisions: Record<string, unknown> | null | undefined): Brand {
  const v = (decisions?.[BRAND_KEY] ?? {}) as Partial<Record<BrandField, unknown>>;
  if (typeof v !== "object" || v === null) return DEFAULT_BRAND;
  const d = DEFAULT_BRAND;
  return {
    name: text(v.name, d.name, 60), short: text(v.short, d.short, 24), monogram: text(v.monogram, d.monogram, 3),
    accent: isHex(v.accent) && passes(v.accent, "light") ? v.accent : d.accent,
    accentDark: isHex(v.accentDark) && passes(v.accentDark, "dark") ? v.accentDark : d.accentDark,
    sender: text(v.sender, d.sender, 60), signature: text(v.signature, d.signature, 120), domain: text(v.domain, d.domain, 80),
  };
}
export const isDefaultBrand = (b: Brand) => BRAND_FIELDS.every((f) => b[f] === DEFAULT_BRAND[f]);

/**
 * The brand as CSS custom properties for a client-facing container: --brand-accent / --brand-on (light) and
 * --brand-accent-dark / --brand-on-dark; the client view's own --cv-accent names follow them.
 */
export function brandStyle(b: Brand): CSSProperties {
  return {
    "--brand-accent": b.accent, "--brand-on": ON_ACCENT.light, "--brand-accent-dark": b.accentDark, "--brand-on-dark": ON_ACCENT.dark,
    "--cv-accent": b.accent, "--cv-accent-dark": b.accentDark,
  } as CSSProperties;
}

/** The brand for screens that do not load the admin page themselves (the start screen). Default while loading. */
export function useBrand(): Brand {
  return brandOf(useAdminDecisions());
}

/** Sender address of client-facing emails on the custom address (text only, nothing is sent). */
export const senderAddress = (b: Brand) => `noreply@${b.domain}`;
