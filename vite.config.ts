import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGACY_SCREENS } from "./src/registry/legacy-screens.ts";

const root = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(root, "app");
// app/shared is needed by every legacy screen; the screens themselves come from the one list.
const legacyDirs = LEGACY_SCREENS.length ? ["shared", ...LEGACY_SCREENS] : [];
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

// Copies the not-yet-ported vanilla screens into dist/ (build) and serves them from app/ (dev).
function legacyScreens(): Plugin {
  return {
    name: "legacy-screens",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? "").split("?")[0]);
        const first = url.split("/").filter(Boolean)[0];
        if (!first || !legacyDirs.includes(first)) return next();
        let file = path.join(appDir, url);
        if (!file.startsWith(appDir)) return next();
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
        if (!fs.existsSync(file)) return next();
        res.setHeader("content-type", MIME[path.extname(file)] ?? "application/octet-stream");
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      const out = path.join(root, "dist");
      for (const dir of legacyDirs) fs.cpSync(path.join(appDir, dir), path.join(out, dir), { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), legacyScreens()],
  resolve: { alias: { "@": path.join(root, "src") } },
});
