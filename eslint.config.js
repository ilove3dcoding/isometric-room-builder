import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "_archive", "static", "node_modules"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2024, globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  {
    // Dev-only thumbnail stage: an entry file (no exports) that frames the R3F camera by hand
    files: ["src/tools/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
      "react-hooks/immutability": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs", "vite.config.js", "eslint.config.js"],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2024, globals: globals.node },
  },
  {
    // Callbacks passed to Playwright run in the browser
    files: ["scripts/render-thumbnails.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  }
);
