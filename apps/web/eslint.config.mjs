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
  ]),
  {
    rules: {
      // These patterns (clearing state on early-return guards in effects) are
      // intentional throughout the codebase. The rule fires on common patterns
      // like `if (!dep) { setState([]); return; }` which are correct but do
      // cause one extra render. Downgraded to warn; a future refactor can
      // convert these to derived state or useMemo.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
