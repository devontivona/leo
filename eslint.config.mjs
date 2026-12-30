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
    // Nested build output (e.g. dev servers run from .claude/worktrees/*).
    "**/.next/**",
    ".claude/**",
    // The Expo native wrapper has its own toolchain/lint.
    "native/**",
  ]),
]);

export default eslintConfig;
