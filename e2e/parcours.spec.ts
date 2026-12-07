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

// Le filtre de prix passe par prix_htg, calculé en base au taux du jour
test("le filtre de prix en gourdes répond sans erreur", async ({ page }) => {
  await page.goto("/?min=1&max=100000000");
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gen yon pwoblèm" })).toHaveCount(0);
});

// La recherche passe par chercher_annonces() (plein texte, fautes tolérées),
// avec un filtre enchaîné sur l'appel RPC
test("la recherche répond sans erreur, avec et sans filtre", async ({ page }) => {
  for (const adresse of ["/?q=telefon", "/?q=samsong&kat=telefon&min=1", "/?q=%26%7C%3A*%27("]) {
    await page.goto(adresse);
    await expect(page.getByRole("search")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Gen yon pwoblèm" })).toHaveCount(0);
  }
});

test("Konekte propose le code par email, WhatsApp plus tard", async ({ page }) => {
  await page.goto("/konekte");
  await expect(page.getByRole("heading", { name: "Byenveni sou MachePam" })).toBeVisible();
  await expect(page.getByLabel("Imèl")).toBeVisible();
  await expect(page.getByRole("button", { name: "Voye kòd la" })).toBeVisible();
  await expect(page.getByText("Ap vini byento")).toBeVisible();
});

test("Konekte refuse une adresse invalide sans rien envoyer", async ({ page }) => {
  await page.goto("/konekte");
  await page.getByLabel("Imèl").fill("pa-bon@");
  await page.getByRole("button", { name: "Voye kòd la" }).click();
  await expect(page.getByText("Imèl sa a pa bon")).toBeVisible();
});

test("une page privée renvoie vers Konekte sans session", async ({ page }) => {
  await page.goto("/mete-anons");
  await expect(page).toHaveURL(/\/konekte\?next=%2Fmete-anons$/);
});

test("Kontakte sans session renvoie vers Konekte, sans numéro", async ({ request }) => {
  const id = "10000000-0000-0000-0000-000000000001";
  const r = await request.get(`/kontak/${id}`, { maxRedirects: 0 });
  expect(r.status()).toBe(302);
  expect(r.headers()["location"]).toMatch(new RegExp(`/konekte\\?next=%2Fkontak%2F${id}$`));
  expect(r.headers()["cache-control"]).toContain("no-store");
});

test("une fiche annonce s'ouvre depuis l'accueil", async ({ page }) => {
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  await carte.click();
  await expect(page).toHaveURL(/\/anons\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();

  // Règle 3 : le bouton passe par /kontak/[id], le numéro n'est nulle part dans le HTML
  const id = page.url().split("/anons/")[1];
  const bouton = page.getByRole("link", { name: "Kontakte sou WhatsApp" }).first();
  await expect(bouton).toHaveAttribute("href", `/kontak/${id}`);
  const html = await (await page.request.get(`/anons/${id}`)).text();
  expect(html).not.toMatch(/wa\.me|whatsapp"\s*:/i);
});

test("la fiche explique un contact refusé", async ({ page }) => {
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  const href = await carte.getAttribute("href");
  await page.goto(`${href}?kontak=limit`);
  await expect(page.getByRole("alert").filter({ hasText: "twòp vandè" })).toBeVisible();
});
