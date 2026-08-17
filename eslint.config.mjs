import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "dist/**",
    "build/**",
    "next-env.d.ts",
    // Tooling + test artifacts:
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    ".husky/**",
  ]),
  // Node-side tooling (scripts, config files): provide Node globals.
  {
    files: ["scripts/**/*.mjs", "*.config.{js,mjs,ts}", "*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        __dirname: "readonly",
        Buffer: "readonly",
      },
    },
  },
]);

export default eslintConfig;
