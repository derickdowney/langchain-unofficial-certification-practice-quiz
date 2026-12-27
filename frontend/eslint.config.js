import { readdirSync } from "node:fs";
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

/** Forbids imports in one folder of src/, by a pattern. A relative path would get around it. */
const forbidImports = (folder, regex, message) => ({
  files: [`src/${folder}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { regex, message },
          { regex: "^\\.", message: "Import with @/ instead." },
        ],
      },
    ],
  },
});

export default defineConfig([
  globalIgnores(["dist", "test-results", "playwright-report"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  // Slices know nothing of each other, and shared code knows nothing of them (CLAUDE.md).
  ...readdirSync(new URL("src/features", import.meta.url)).map((slice) =>
    forbidImports(
      `features/${slice}`,
      `^@/(app|features/(?!${slice}/))`,
      "A slice can't import another slice, or the app around it. Let src/app/ join them, or move what both need to src/shared/.",
    ),
  ),
  forbidImports(
    "shared",
    "^@/(app|features)/",
    "Shared code can't import a slice, or the app around it.",
  ),
  // Last, so it turns off the rules that conflict with Prettier.
  eslintConfigPrettier,
]);
