import { defineConfig, devices } from "@playwright/test";

// Tests de parcours sur téléphone, en Slow 3G (voir e2e/fixtures.ts).
// Ils tournent sur la version de production (next build + next start) : en dev,
// le JavaScript non minifié fausserait les temps de chargement en 3G.
// Lecture seule : ces tests lisent la base en ligne mais n'y écrivent jamais.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "fr-FR",
    timezoneId: "America/Port-au-Prince",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-3g",
      // Pixel 7 : écran de 412 px, Chromium (nécessaire pour la limitation réseau)
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: true,
  },
});
