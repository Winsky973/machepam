import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitaires (src/) et tests des migrations SQL (supabase/tests/, sur un
// Postgres jetable en mémoire). Ni navigateur, ni base en ligne.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts", "supabase/tests/**/*.test.ts"],
    environment: "node",
  },
});
