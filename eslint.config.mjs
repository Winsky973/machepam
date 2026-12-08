import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Liens internes : components/Lien (sans préchargement en mode économie de données)
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/Lien.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "next/link", message: "Utiliser @/components/Lien (mode économie de données)." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Copié depuis node_modules par scripts/copier-compression.mjs
    "public/vendor/**",
    // Généré par scripts/preparer-sw.mjs
    "public/sw.js",
  ]),
]);

export default eslintConfig;
