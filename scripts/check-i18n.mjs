// Fails the build when translations or the module lists are inconsistent:
//  1. every namespace has en.json, de.json, fr.json and sr.json with the same keys and no empty text;
//     and the Serbian is translated: not equal to the English, no English UI words (denylist);
//  2. every literal t("key") in src/ exists in its namespace (English);
//  3. every module in the registry is a React screen in src/screens/ and vice versa.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const errors = [];
const LANGS = ["en", "de", "fr", "sr"]; // keep in sync with src/i18n/index.ts
const PLURAL = /_(zero|one|two|few|many|other)$/;

const flatten = (v, prefix = "", out = {}) => {
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out);
  else out[prefix] = v;
  return out;
};
const base = (k) => k.replace(PLURAL, "");

// 1. namespaces
const namespaces = {};
const scan = (dir, nsOf) => {
  if (!fs.existsSync(dir)) return;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) if (d.isDirectory()) nsOf(d.name, path.join(dir, d.name));
};
scan(path.join(src, "locales"), (ns, dir) => (namespaces[ns] = dir));
scan(path.join(src, "screens"), (ns, dir) => { if (fs.existsSync(path.join(dir, "i18n"))) namespaces[ns] = path.join(dir, "i18n"); });

const keys = {};
for (const [ns, dir] of Object.entries(namespaces)) {
  const flat = {};
  for (const lang of LANGS) {
    const file = path.join(dir, `${lang}.json`);
    if (!fs.existsSync(file)) { errors.push(`${ns}: missing ${path.relative(root, file)}`); continue; }
    flat[lang] = flatten(JSON.parse(fs.readFileSync(file, "utf8")));
    for (const [k, v] of Object.entries(flat[lang])) if (typeof v !== "string" || (v.trim() === "" && !/^cols\.|\.act$|^ovCols\.act$/.test(k))) errors.push(`${ns}/${lang}.json: empty or non-text value for "${k}"`);
  }
  if (!flat.en) continue;
  const a = new Set(Object.keys(flat.en).map(base));
  for (const lang of LANGS.slice(1)) {
    if (!flat[lang]) continue;
    const b = new Set(Object.keys(flat[lang]).map(base));
    for (const k of a) if (!b.has(k)) errors.push(`${ns}: "${k}" is in en.json but missing in ${lang}.json`);
    for (const k of b) if (!a.has(k)) errors.push(`${ns}: "${k}" is in ${lang}.json but missing in en.json`);
  }
  keys[ns] = new Set(Object.keys(flat.en));
}
const has = (ns, key) => {
  const set = keys[ns];
  if (!set) return false;
  for (const k of set) if (k === key || base(k) === key || k.startsWith(key + ".") || k.startsWith(key + "_")) return true;
  return false;
};


// 1b. Serbian quality: SR must not equal EN and must not contain English UI words.
//     KEEP (src/i18n/cyrillic.ts) lists the only Latin survivors: foreign acronyms and product names.
const KEEP = new Set([...fs.readFileSync(path.join(src, "i18n", "cyrillic.ts"), "utf8").match(/const KEEP = new Set\(\[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
const DENY = ["dashboard", "review", "workflow", "approve", "approved", "approval", "invoice", "invoices", "matching", "close", "closing", "cfo", "upload", "download", "export", "reconciliation", "journal", "ledger", "controller", "cloud", "offline", "email", "recurrence", "owner", "undo", "reject", "confirm"];
const words = (s) => s.match(/[A-Za-zČĆŽŠĐčćžšđ]+/g) ?? [];
for (const [ns, dir] of Object.entries(namespaces)) {
  const f = (l) => (fs.existsSync(path.join(dir, l + ".json")) ? flatten(JSON.parse(fs.readFileSync(path.join(dir, l + ".json"), "utf8"))) : {});
  const en = f("en"), sr = f("sr");
  for (const [k, v] of Object.entries(sr)) {
    if (typeof v !== "string") continue;
    const ws = words(v);
    for (const w of ws) if (DENY.includes(w.toLowerCase())) errors.push(`${ns}/sr.json: "${k}" contains the English word "${w}"`);
    // Same text is fine for numbers, codes (EBITDA, SEF), KEEP names and proper nouns or labels such as "Status", "Jun" or a person's name (all words capitalised).
    const plain = words(v.replace(/{{[^}]*}}/g, "")).filter((w) => !KEEP.has(w) && !/^[A-ZČĆŽŠĐ]{2,}$/.test(w) && w.length > 1 && !/^[A-ZČĆŽŠĐ]/.test(w));
    if (plain.length && en[k] !== undefined && String(en[k]).trim() === v.trim()) errors.push(`${ns}/sr.json: "${k}" is identical to the English text (untranslated)`);
  }
}

// 2. literal keys in the source
const files = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(d.name)) files.push(p);
  }
})(src);
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file).replaceAll("\\", "/");
  // Namespace of t(): the literal argument of the first useTranslation() call in the file, "common" without one.
  const useNs = /useTranslation\(\s*(?:["']([\w-]+)["'])?\s*\)/.exec(text)?.[1] ?? "common";
  const call = /(?<![\w.])t\(\s*(["'])([^"'`$]+)\1\s*(?:,\s*(\{[^)]*\}))?\s*\)/g;
  let m;
  while ((m = call.exec(text))) {
    let key = m[2], ns = /ns:\s*["']([\w-]+)["']/.exec(m[3] ?? "")?.[1] ?? useNs;
    if (key.includes(":")) [ns, key] = key.split(":");
    if (!/^[\w.-]+$/.test(key)) continue; // not a key (a sentence passed to a function named t)
    if (!has(ns, key)) errors.push(`${rel}: t("${key}") has no key in namespace "${ns}" (en.json)`);
  }
}

// 3. module lists
const read = (f) => fs.readFileSync(path.join(src, f), "utf8");
const modules = [...read("registry/modules.ts").matchAll(/slug: "([\w-]+)"/g)].map((m) => m[1]);
const screens = fs.readdirSync(path.join(src, "screens"), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(src, "screens", d.name, "index.tsx"))).map((d) => d.name);
for (const m of modules) if (!screens.includes(m)) errors.push(`module "${m}" is not in src/screens/`);
for (const s of screens.filter((x) => x !== "home")) if (!modules.includes(s)) errors.push(`"${s}" is not in src/registry/modules.ts`);

if (errors.length) {
  console.error(`i18n/module check failed (${errors.length}):\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`i18n/module check ok: ${Object.keys(namespaces).length} namespaces, ${modules.length} modules`);
