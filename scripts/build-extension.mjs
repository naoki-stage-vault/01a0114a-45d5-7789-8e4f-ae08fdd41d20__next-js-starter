/** Compile the MV3 service worker and content script with esbuild.
 *
 *  Next.js only generates popup.html and options.html (static export). The
 *  extension entry points are NOT Next pages: they are bundled separately
 *  here and emitted straight into the extension dist folder.
 */

import { build } from "esbuild";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = join(root, "dist");

mkdirSync(outdir, { recursive: true });

const common = {
  bundle: true,
  sourcemap: false,
  target: ["chrome110"],
  format: "iife" as const,
  platform: "browser" as const,
  logLevel: "info" as const,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
};

await build({
  ...common,
  entryPoints: [join(root, "src/background/index.ts")],
  outfile: join(outdir, "background.js"),
});

await build({
  ...common,
  entryPoints: [join(root, "src/content/index.tsx")],
  outfile: join(outdir, "content.js"),
  loader: { ".tsx": "tsx", ".ts": "ts" },
  jsx: "automatic",
});

console.log("esbuild: background.js + content.js written to dist/");
