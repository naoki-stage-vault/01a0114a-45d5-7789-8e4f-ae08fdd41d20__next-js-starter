import type { NextConfig } from "next";

/**
 * REdefined uses Next.js only as a static generator for the two extension
 * chrome pages: popup.html and options.html (App Router, output: "export").
 *
 * - `assetPrefix: "./"` makes the generated HTML reference ./_next/... with
 *   relative paths so the pages work when loaded from the unpacked extension
 *   (chrome-extension://) and from the dist folder on disk.
 * - `trailingSlash: false` keeps /popup -> popup.html (not popup/index.html).
 * - The MV3 service worker and content script are NOT Next pages; they are
 *   compiled separately with esbuild (see scripts/build-extension.mjs).
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  assetPrefix: "./",
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
