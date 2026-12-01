// Security and data (#107): the page's sections (glyph and links; text lives in i18n) and the example vault entries.

export const SECTIONS = [
  { id: "data", glyph: "▤", links: [] },
  { id: "access", glyph: "◉", links: [{ slug: "roles", k: "roles" }, { slug: "admin", k: "admin" }] },
  { id: "vault", glyph: "⚿", links: [{ slug: "connectors", k: "connectors" }] },
  { id: "audit", glyph: "☰", links: [] },
  { id: "ai", glyph: "✦", links: [{ slug: "roles", k: "roles" }] },
  { id: "privacy", glyph: "§", links: [] },
] as const;

// Invented vault entries, shown only to explain the "set / missing" status that the Connections screen uses.
export const VAULT = [{ id: "erp", set: true }, { id: "bank", set: true }, { id: "payroll", set: false }] as const;
