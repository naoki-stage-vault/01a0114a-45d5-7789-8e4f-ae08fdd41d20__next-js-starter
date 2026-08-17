/** Generate the extension icons (16/32/48/128) as PNGs using the pngjs
 *  dependency added as a devDependency. Pure Node, no canvas required. */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

/** Draw a rounded-square with an "R" monogram. Simple pixel loop. */
function drawIcon(size) {
  const png = new PNG({ width: size, height: size });
  const bg = [24, 24, 27]; // zinc-900
  const fg = [255, 255, 255];
  const accent = [99, 102, 241]; // indigo-500
  const radius = size * 0.22;
  const cx = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;
      // Rounded rect background
      const dx = Math.max(Math.abs(x - cx) - (cx - radius), 0);
      const dy = Math.max(Math.abs(y - cx) - (cx - radius), 0);
      const inside = dx * dx + dy * dy <= radius * radius;
      if (!inside) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
        continue;
      }
      png.data[idx] = bg[0];
      png.data[idx + 1] = bg[1];
      png.data[idx + 2] = bg[2];
      png.data[idx + 3] = 255;

      // Simple "R": vertical bar + diagonal + bowl, as boxes.
      const u = x / size;
      const v = y / size;
      const bar = u >= 0.3 && u <= 0.42 && v >= 0.25 && v <= 0.75;
      const bowl = u >= 0.42 && u <= 0.62 && v >= 0.25 && v <= 0.5;
      const leg = v >= 0.5 && v <= 0.75 && u >= 0.5 && u <= 0.7 && v - u >= 0.0;
      if (bar || bowl || leg) {
        const color = v <= 0.5 ? fg : accent;
        png.data[idx] = color[0];
        png.data[idx + 1] = color[1];
        png.data[idx + 2] = color[2];
      }
    }
  }
  return PNG.sync.write(png);
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(outDir, `icon${size}.png`), drawIcon(size));
  console.log(`icon${size}.png written`);
}
