// Serbian Latin -> Serbian Cyrillic transliteration (port of app/shared/cyrillic.js).
// Serbian strings are stored in Latin script in the locale JSON files and shown in Cyrillic.
// Tokens with digits (invoice numbers, amounts) and the names in KEEP stay in Latin script. KEEP holds only foreign acronyms, product and company names and the SI unit symbols h and min used by code-built durations; every other word must be real Serbian (scripts/check-i18n.mjs rejects English words).
const KEEP = new Set(["PDF", "XML", "UBL", "MOD", "CSV", "ERP", "OCR", "API", "SAP", "EUR", "RSD", "OData",
  "Excel", "Power", "Automate", "BI", "Teams", "Approvals", "Claude", "SharePoint", "GmbH", "Labortechnik", "Weber", "Optivem", "h", "min"]);
const DI: Record<string, string> = { Lj: "Љ", LJ: "Љ", lj: "љ", Nj: "Њ", NJ: "Њ", nj: "њ", "Dž": "Џ", "DŽ": "Џ", "dž": "џ" };
const ONE: Record<string, string> = {
  A: "А", B: "Б", V: "В", G: "Г", D: "Д", "Đ": "Ђ", E: "Е", "Ž": "Ж", Z: "З", I: "И", J: "Ј", K: "К", L: "Л", M: "М",
  N: "Н", O: "О", P: "П", R: "Р", S: "С", T: "Т", "Ć": "Ћ", U: "У", F: "Ф", H: "Х", C: "Ц", "Č": "Ч", "Š": "Ш",
  a: "а", b: "б", v: "в", g: "г", d: "д", "đ": "ђ", e: "е", "ž": "ж", z: "з", i: "и", j: "ј", k: "к", l: "л", m: "м",
  n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", "ć": "ћ", u: "у", f: "ф", h: "х", c: "ц", "č": "ч", "š": "ш",
};

function word(w: string): string {
  if (/\d/.test(w) || KEEP.has(w)) return w;
  // Compounds like "Teams-u": keep each KEEP part Latin, transliterate the rest.
  if (/[-/]/.test(w)) return w.split(/([-/])/).map((p) => (/^[-/]$/.test(p) ? p : word(p))).join("");
  return w.replace(/Lj|LJ|lj|Nj|NJ|nj|Dž|DŽ|dž|./g, (ch) => DI[ch] ?? ONE[ch] ?? ch);
}

export const toCyrillic = (s: string): string =>
  String(s).replace(/[A-Za-zČĆŽŠĐčćžšđ0-9]+(?:[-/][A-Za-z0-9]+)*/g, word);
