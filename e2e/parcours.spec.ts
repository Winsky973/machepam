import { expect, test } from "./fixtures";

// Parcours de base, en lecture seule : aucune connexion, aucune écriture.

test("l'accueil s'affiche avec la recherche et les catégories", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Kategori" })).toBeVisible();
  // La page est en kreyòl
  await expect(page.locator("html")).toHaveAttribute("lang", "ht");
});

test("Konekte propose la connexion par email", async ({ page }) => {
  await page.goto("/konekte");
  await expect(page.getByRole("heading", { name: "Konekte sou MachePam" })).toBeVisible();
  await expect(page.getByLabel("Imèl ou")).toBeVisible();
});

test("une page privée renvoie vers Konekte sans session", async ({ page }) => {
  await page.goto("/mete-anons");
  await expect(page).toHaveURL(/\/konekte\?next=%2Fmete-anons$/);
});

test("une fiche annonce s'ouvre depuis l'accueil", async ({ page }) => {
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  await carte.click();
  await expect(page).toHaveURL(/\/anons\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();
});
