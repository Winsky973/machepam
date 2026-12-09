import { expect, test } from "./fixtures";

// Français (/fr/…) et anglais (/en/…), en lecture seule : aucune connexion, aucune écriture.

test("l'accueil existe en français et en anglais, liens dans la même langue", async ({ page }) => {
  await page.goto("/fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Achetez et vendez facilement, près de chez vous.");
  await expect(page.getByRole("link", { name: "Publier", exact: true })).toHaveAttribute("href", "/fr/mete-anons");
  await expect(page.getByRole("navigation", { name: "Catégorie" })).toBeVisible();

  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Buy and sell easily, close to home.");
  await expect(page.getByRole("link", { name: "Post", exact: true })).toHaveAttribute("href", "/en/mete-anons");
  // La recherche reste dans la langue
  await expect(page.getByRole("search")).toHaveAttribute("action", "/en");
});

test("le sélecteur du pied de page mène à la même page dans l'autre langue", async ({ page }) => {
  await page.goto("/konekte");
  const langues = page.getByRole("navigation", { name: "Lang" });
  await expect(langues.getByRole("link", { name: "Français" })).toHaveAttribute("href", "/fr/konekte");
  await expect(langues.getByRole("link", { name: "English" })).toHaveAttribute("href", "/en/konekte");

  await langues.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/konekte$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to MachePam");
  await expect(page.getByRole("navigation", { name: "Language" }).getByRole("link", { name: "Kreyòl" })).toHaveAttribute(
    "href",
    "/konekte",
  );
});

test("l'accueil déclare ses versions dans les trois langues (hreflang)", async ({ request }) => {
  const html = await (await request.get("/fr")).text();
  // Adresses absolues (metadataBase) : l'accueil kreyòl est la racine du site
  expect(html).toMatch(/<link rel="alternate" hrefLang="ht" href="https?:\/\/[^/"]+\/?"/i);
  expect(html).toMatch(/<link rel="alternate" hrefLang="en" href="https?:\/\/[^/"]+\/en"/i);
  expect(html).toMatch(/<link rel="alternate" hrefLang="x-default" href="https?:\/\/[^/"]+\/?"/i);
});

test("une adresse kreyòl avec /ht renvoie vers l'adresse courte", async ({ request }) => {
  const r = await request.get("/ht/favori?a=1", { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers()["location"]).toMatch(/\/favori\?a=1$/);
});

test("une page privée renvoie vers la connexion dans sa langue", async ({ page }) => {
  await page.goto("/fr/favori");
  await expect(page).toHaveURL(/\/fr\/konekte\?next=%2Ffavori$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bienvenue sur MachePam");
});

test("Contacter sans session renvoie vers la connexion en anglais", async ({ request }) => {
  const id = "10000000-0000-0000-0000-000000000001";
  const r = await request.get(`/en/kontak/${id}`, { maxRedirects: 0 });
  expect(r.status()).toBe(302);
  expect(r.headers()["location"]).toMatch(new RegExp(`/en/konekte\\?next=%2Fkontak%2F${id}$`));
});

test("une fiche s'ouvre en anglais, avec ses liens et sa canonique en anglais", async ({ page }) => {
  await page.goto("/en");
  const carte = page.locator('a[href^="/en/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  await carte.click();
  await expect(page).toHaveURL(/\/en\/anons\/[a-z0-9-]+-[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Safety tips" })).toBeVisible();

  const chemin = new URL(page.url()).pathname;
  const id = chemin.slice(-36);
  await expect(page.getByRole("link", { name: "Contact on WhatsApp" }).first()).toHaveAttribute("href", `/en/kontak/${id}`);
  const sansPrefixe = chemin.slice("/en".length);
  await expect(page.getByRole("link", { name: "Save this listing" })).toHaveAttribute(
    "href",
    `/en/konekte?next=${encodeURIComponent(sansPrefixe)}`,
  );
  const html = await (await page.request.get(chemin)).text();
  expect(html).toMatch(new RegExp(`rel="canonical" href="[^"]*${chemin}"`));
  expect(html).toMatch(new RegExp(`hrefLang="ht" href="[^"]*${sansPrefixe}"`, "i"));
  // Seul lien wa.me permis : Pataje, partage sans destinataire (wa.me/?text=…)
  expect(html).not.toMatch(/wa\.me\/(?!\?text=)/);
});

test("l'image d'aperçu existe dans chaque langue", async ({ request }) => {
  for (const chemin of ["/opengraph-image/apercu", "/fr/opengraph-image/apercu", "/en/opengraph-image/apercu"]) {
    const r = await request.get(chemin);
    expect(r.status(), chemin).toBe(200);
    expect(r.headers()["content-type"], chemin).toContain("image/png");
  }
});

test("robots.txt ferme aussi les pages de compte préfixées", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /fr/anons-mwen");
  expect(robots).toContain("Disallow: /en/pwofil");
});

// Les Server Actions lisent la langue dans l'en-tête x-langue posé par le proxy
test("une erreur de Server Action s'affiche dans la langue de la page", async ({ page }) => {
  await page.goto("/fr/konekte");
  await page.getByLabel("E-mail").fill("pas-bon@");
  await page.getByRole("button", { name: "Recevoir le code" }).click();
  await expect(page.getByText("Cette adresse e-mail n'est pas valide")).toBeVisible();
});
