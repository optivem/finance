// Fails when a screen formats numbers or dates itself (#130): screens call the helpers in src/lib/format.ts
// (formatMoney, formatInt, formatPct, formatDate, formatMonth, formatWeekday, formatTime, formatDuration, useFormat), so every amount, percentage and date
// looks the same per language. Prints each offending file and line.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const screens = path.join(root, "src", "screens");
const BANNED = /new\s+Intl\.NumberFormat|Intl\.DateTimeFormat|\.toLocale(Date|Time)?String\(/;
const hits = [];

const walk = (dir) => {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(d.name)) {
      fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
        if (BANNED.test(line)) hits.push(`${path.relative(root, p).replace(/\\/g, "/")}:${i + 1}: ${line.trim()}`);
      });
    }
  }
};
if (fs.existsSync(screens)) walk(screens);

if (hits.length) {
  const files = new Set(hits.map((h) => h.split(":")[0]));
  console.error(`check-format: ${hits.length} local Intl formatter(s) in ${files.size} file(s); use the helpers in src/lib/format.ts instead:`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log("check-format: OK (no local Intl formatters in src/screens)");
