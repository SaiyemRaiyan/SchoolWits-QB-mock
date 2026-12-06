import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // backend/ is its own TypeScript project with its own lint rules, and
    // system/ is an older standalone prototype.
    "backend/**",
    "api/**",
    "system/**",
    ".dist/**",
  ]),
]);

export default eslintConfig;
