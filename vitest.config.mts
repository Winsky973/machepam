import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitaires : fonctions pures de src/lib (pas de navigateur, pas de base de données).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
