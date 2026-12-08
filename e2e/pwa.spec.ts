import { type Page, expect, test } from "@playwright/test";

// Application installable et lecture hors ligne (scripts/service-worker.js).
// Lecture seule. Sans la limitation Slow 3G des autres tests : ici, le réseau
// est coupé tout à fait (context.setOffline).

test("le manifeste existe dans chaque langue, avec ses icônes", async ({ request }) => {
  for (const [langue, depart] of [
    ["ht", "/"],
    ["fr", "/fr"],
    ["en", "/en"],
  ]) {
    const r = await request.get(`/${langue}/manifest.webmanifest`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("application/manifest+json");
    const m = await r.json();
    expect(m).toMatchObject({ id: "/", short_name: "MachePam", lang: langue, start_url: depart, display: "standalone" });
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  }
  for (const icone of ["192.png", "512.png", "masque-512.png", "apple-180.png"]) {
    const r = await request.get(`/icones/${icone}`);
    expect(r.status(), icone).toBe(200);
    expect(r.headers()["content-type"], icone).toContain("image/png");
  }
});

test("chaque page annonce le manifeste de sa langue", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/en/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icones/apple-180.png");
});

test("le service worker est relu à chaque visite", async ({ request }) => {
  const r = await request.get("/sw.js");
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toBe("no-cache");
  expect(await r.text()).not.toContain("__VERSION__");
});

// Attend que le service worker contrôle la page et ait gardé la page « san koneksyon »
async function serviceWorkerPret(page: Page, secours = "/san-koneksyon") {
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 30_000 });
  await page.waitForFunction(async (chemin) => Boolean(await caches.match(chemin)), secours, { timeout: 30_000 });
}

test("sans réseau, les pages déjà vues s'ouvrent, les autres affichent San koneksyon", async ({ page, context }) => {
  await page.goto("/");
  await serviceWorkerPret(page);
  // Visite avec le service worker actif : l'accueil est gardé
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const carte = page.locator('a[href^="/anons/"]').first();
  const fiche = (await carte.count()) > 0 ? await carte.getAttribute("href") : null;
  if (fiche) {
    await page.goto(fiche);
    await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();
  }

  await context.setOffline(true);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Achte ak vann fasil, toupre lakay ou.");
  if (fiche) {
    await page.goto(fiche);
    await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();
  }

  // Jamais ouverte : la page de secours, à l'adresse demandée
  await page.goto("/anons/pa-janm-louvri-00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ou pa konekte sou entènèt");
  await expect(page).toHaveURL(/\/anons\/pa-janm-louvri-/);
  // Pages de compte : jamais gardées
  await page.goto("/favori");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ou pa konekte sou entènèt");

  // Retour du réseau : « Eseye ankò » recharge la page demandée
  await page.goto("/?q=pa-janm-chache");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ou pa konekte sou entènèt");
  await context.setOffline(false);
  await page.getByRole("link", { name: "Eseye ankò" }).click();
  await expect(page).toHaveURL(/\/\?q=pa-janm-chache$/);
  await expect(page.getByRole("search")).toBeVisible();
});

test("la page de secours suit la langue de la visite", async ({ page, context }) => {
  await page.goto("/en");
  await serviceWorkerPret(page, "/en/san-koneksyon");
  await context.setOffline(true);
  await page.goto("/en/favori");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You're offline");
});

// Un <Link> sans réseau : Next ne reçoit pas les données de la page et recharge
// l'adresse ; le service worker répond alors comme pour une page ouverte
test("un lien suivi sans réseau mène à San koneksyon, pas à une page cassée", async ({ page, context }) => {
  await page.goto("/");
  await serviceWorkerPret(page);
  await page.reload();
  await context.setOffline(true);
  await page.getByRole("navigation", { name: "Kategori" }).getByRole("link").nth(3).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ou pa konekte sou entènèt", { timeout: 30_000 });
  await expect(page).toHaveURL(/\?kat=/);
});
