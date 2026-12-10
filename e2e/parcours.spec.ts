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

// Filtres du panneau (état, photos, prix en dollars, commune via komin()) et tris
test("les filtres et les tris répondent sans erreur", async ({ page }) => {
  const adresses = [
    "/?eta=nef&eta=bon-eta&foto=1",
    "/?min=10&max=5000&dev=USD",
    "/?q=moto&tri=resan",
    "/?tri=pri-ba",
    "/?tri=pri-wo&kat=machin",
    // Curseurs : après une date, après un prix
    "/?apre=2026-12-01T00%3A00%3A00%2B00%3A00~10000000-0000-0000-0000-000000000001",
    "/?tri=pri-ba&apre=5000~10000000-0000-0000-0000-000000000001",
    "/?dep=lwes&komin=D%C3%A8lma",
  ];
  for (const adresse of adresses) {
    await page.goto(adresse);
    await expect(page.getByRole("search")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Gen yon pwoblèm" })).toHaveCount(0);
  }
});

test("Chaje plis mène à la suite de la liste", async ({ page }) => {
  await page.goto("/?tri=pri-ba");
  const plus = page.getByRole("link", { name: "Chaje plis" });
  // Moins de 20 annonces en ligne : pas de suite, rien d'autre à vérifier
  if ((await plus.count()) === 0) return;
  await plus.click();
  await expect(page).toHaveURL(/apre=/);
  await expect(page.getByRole("heading", { name: "Lòt anons yo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tounen nan kòmansman" })).toBeVisible();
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
  await page.goto("/favori");
  await expect(page).toHaveURL(/\/konekte\?next=%2Ffavori$/);
  await page.goto("/moderasyon");
  await expect(page).toHaveURL(/\/konekte\?next=%2Fmoderasyon$/);
});

test("Kontakte sans session renvoie vers Konekte, sans numéro", async ({ request }) => {
  const id = "10000000-0000-0000-0000-000000000001";
  const r = await request.get(`/kontak/${id}`, { maxRedirects: 0 });
  expect(r.status()).toBe(302);
  expect(r.headers()["location"]).toMatch(new RegExp(`/konekte\\?next=%2Fkontak%2F${id}$`));
  expect(r.headers()["cache-control"]).toContain("no-store");
});

test("une fiche annonce s'ouvre depuis l'accueil", async ({ page }) => {
  // Lecture seule : un navigateur piloté n'envoie aucune vue (components/CompterVue)
  const vues: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.includes("/vizit/")) vues.push(r.url());
  });
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  await carte.click();
  // Adresse lisible : titre puis id
  await expect(page).toHaveURL(/\/anons\/[a-z0-9-]+-[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();

  // Règle 3 : le bouton passe par /kontak/[id], le numéro n'est nulle part dans le HTML
  const chemin = new URL(page.url()).pathname;
  const id = chemin.slice(-36);
  const bouton = page.getByRole("link", { name: "Kontakte sou WhatsApp" }).first();
  await expect(bouton).toHaveAttribute("href", `/kontak/${id}`);
  const html = await (await page.request.get(chemin)).text();
  // Seul lien wa.me permis : Pataje, partage sans destinataire (wa.me/?text=…)
  expect(html).not.toMatch(/wa\.me\/(?!\?text=)|whatsapp"\s*:/i);
  expect(html).toMatch(/wa\.me\/\?text=/);
  // Aperçu WhatsApp : titre, image et adresse à jour
  expect(html).toMatch(/<meta property="og:title"/);
  expect(html).toMatch(/<meta property="og:image"/);
  expect(html).toContain(`rel="canonical" href="`);

  // Ancien lien /anons/<id> déjà partagé : même fiche, adresse à jour en canonique
  const ancien = await page.request.get(`/anons/${id}`);
  expect(ancien.status()).toBe(200);
  expect(await ancien.text()).toMatch(new RegExp(`rel="canonical" href="[^"]*${chemin}"`));

  // Favori sans session : Konekte, puis retour sur la fiche
  const coeur = page.getByRole("link", { name: "Mete l nan favori" });
  await expect(coeur).toHaveAttribute("href", `/konekte?next=${encodeURIComponent(chemin)}`);
  // Signaler sans session : même chemin, et aucun formulaire dans la page
  const siyale = page.getByRole("link", { name: "Siyale anons sa a" });
  await expect(siyale).toHaveAttribute("href", `/konekte?next=${encodeURIComponent(chemin)}`);
  await expect(page.getByRole("button", { name: "Voye siyalman an" })).toHaveCount(0);
  expect(vues).toEqual([]);
});

test("robots.txt et sitemap.xml listent les annonces, pas les pages de compte", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /anons-mwen");
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("<urlset");
  expect(xml).not.toMatch(/anons-mwen|pwofil|konekte/);
});

test("la fiche explique un contact refusé", async ({ page }) => {
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]').first();
  test.skip((await carte.count()) === 0, "Aucune annonce en ligne pour l'instant");
  const href = await carte.getAttribute("href");
  await page.goto(`${href}?kontak=limit`);
  await expect(page.getByRole("alert").filter({ hasText: "twòp vandè" })).toBeVisible();
});
