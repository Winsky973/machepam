import { type BrowserContext, type Page, expect, test } from "@playwright/test";

// Mode « économie de données » (CLAUDE.md, Front). Lecture seule : le choix vit
// dans un cookie du navigateur de test, rien n'est écrit en base.

const ORIGINE = "http://localhost:3100";

async function activer(context: BrowserContext) {
  await context.addCookies([{ name: "ekonomi", value: "1", url: ORIGINE }]);
}

// Adresse d'une fiche avec au moins une photo, prise sur l'accueil
async function ficheAvecPhoto(page: Page) {
  await page.goto("/");
  const carte = page.locator('a[href^="/anons/"]:has(img)').first();
  return (await carte.count()) > 0 ? await carte.getAttribute("href") : null;
}

// Requêtes de préchargement des liens (données des pages, en-tête Next-Router-Prefetch)
function compterPrechargements(page: Page) {
  const compte = { n: 0 };
  page.on("request", (r) => {
    if (r.headers()["next-router-prefetch"]) compte.n++;
  });
  return compte;
}

test("l'interrupteur du pied de page s'allume et s'éteint, sans base", async ({ page, context }) => {
  await page.goto("/konekte");
  const bouton = page.getByRole("button", { name: /Ekonomize done/ });
  await expect(bouton).toHaveAttribute("aria-pressed", "false");
  await bouton.click();
  await expect(bouton).toHaveAttribute("aria-pressed", "true");
  expect((await context.cookies()).find((c) => c.name === "ekonomi")?.value).toBe("1");
  await bouton.click();
  await expect(bouton).toHaveAttribute("aria-pressed", "false");
  expect((await context.cookies()).find((c) => c.name === "ekonomi")?.value).toBe("0");
});

test("en mode économie, la fiche montre une miniature et les photos en grand sur demande", async ({ page, context }) => {
  const fiche = await ficheAvecPhoto(page);
  test.skip(!fiche, "Aucune annonce avec photo en ligne pour l'instant");
  await activer(context);
  await page.goto(fiche!);
  await expect(page.getByRole("heading", { name: "Konsèy sekirite" })).toBeVisible();

  const photos = page.locator('main img[src*="/foto/"]');
  await expect(photos).toHaveCount(1);
  await expect(photos.first()).toHaveAttribute("src", /-ti\.webp$/);
  const enGrand = page.getByRole("link", { name: /Wè foto yo an gwo/ });
  await expect(enGrand).toHaveAttribute("href", `${fiche}?foto=tout`);

  await enGrand.click();
  await expect(page).toHaveURL(/\?foto=tout$/);
  await expect(page.locator('main img[src*="/foto/"]').first()).toHaveAttribute("src", /-mwayen\.webp$|\.webp$/);
  await expect(page.getByRole("link", { name: /Wè foto yo an gwo/ })).toHaveCount(0);
});

test("en mode économie, les liens ne préchargent rien", async ({ page, context }) => {
  // Témoin : sans le mode, l'accueil précharge les liens visibles
  const temoin = compterPrechargements(page);
  await page.goto("/");
  await page.waitForTimeout(3000);
  expect(temoin.n).toBeGreaterThan(0);

  await activer(context);
  const page2 = await context.newPage();
  const compte = compterPrechargements(page2);
  await page2.goto("/");
  await page2.mouse.wheel(0, 2000);
  await page2.waitForTimeout(3000);
  expect(compte.n).toBe(0);
});

test("sans choix, le réglage « économiser les données » du téléphone suffit", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: ORIGINE, extraHTTPHeaders: { "Save-Data": "on" } });
  const page = await context.newPage();
  await page.goto("/en/konekte");
  await expect(page.getByRole("button", { name: /Save data/ })).toHaveAttribute("aria-pressed", "true");
  await context.close();
});
