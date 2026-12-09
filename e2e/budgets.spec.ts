import { type Page, expect, test as base } from "@playwright/test";
import { test as test3g } from "./fixtures";

// Budgets de poids (CLAUDE.md, règle 7), mesurés sur le build de production :
// on compte les octets réellement transférés (next start compresse en gzip ;
// Vercel envoie du brotli, un peu plus léger), pas la taille des fichiers.
//
// JS initial : le socle de Next 16 (React, routeur) pèse à lui seul ~140 Ko
// gzip, au-delà des 100 Ko du PRD. Le budget est « socle + 15 Ko pour notre
// code ». Les correctifs `noModule`, que les navigateurs récents ne chargent
// pas, ne comptent pas.
const BUDGET_JS = 155 * 1024;
// Accueil, tout sauf les images : 200 Ko au PRD, 220 Ko depuis inlineCss
// (next.config.ts) : Next recopie le CSS dans les données React de la page
// (~20 Ko de plus), en échange d'un premier affichage ~2,7 s plus tôt en 3G.
const BUDGET_ACCUEIL = 220 * 1024;
const BUDGET_MINIATURE = 15 * 1024;
// Premier affichage (texte de la page) : 2,5 s en Slow 3G. La maquette met les
// photos des dernières annonces dans le premier écran du téléphone : la plus
// grande (LCP) arrive après le JS, d'où un budget à part, choisi par
// l'utilisateur le 9 décembre 2026 (CLAUDE.md, règle 7).
const BUDGET_FCP_MS = 2500;
const BUDGET_LCP_MS = 5500;

type Mesure = { url: string; type: string; octets: number };

// Charge la page et relève les octets transférés par ressource
async function mesurer(page: Page, chemin: string) {
  const mesures: Mesure[] = [];
  page.on("requestfinished", async (requete) => {
    const tailles = await requete.sizes().catch(() => null);
    if (!tailles) return;
    mesures.push({
      url: requete.url(),
      type: requete.resourceType(),
      octets: tailles.responseBodySize + tailles.responseHeadersSize,
    });
  });
  await page.goto(chemin, { waitUntil: "networkidle" });
  const somme = (filtre: (m: Mesure) => boolean) => mesures.filter(filtre).reduce((s, m) => s + m.octets, 0);
  return { mesures, somme };
}

// JS chargé par un navigateur récent : les <script src> sans nomodule
async function jsInitial(page: Page, somme: (f: (m: Mesure) => boolean) => number) {
  const modernes = new Set(
    await page.$$eval("script[src]", (scripts) =>
      scripts.filter((s) => !s.hasAttribute("nomodule")).map((s) => (s as HTMLScriptElement).src),
    ),
  );
  return somme((m) => m.type === "script" && modernes.has(m.url));
}

async function fcp(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resoudre) => {
        new PerformanceObserver((liste) => {
          const entree = liste.getEntriesByName("first-contentful-paint")[0];
          if (entree) resoudre(entree.startTime);
        }).observe({ type: "paint", buffered: true });
      }),
  );
}

async function lcp(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resoudre) => {
        new PerformanceObserver((liste) => {
          const entrees = liste.getEntries();
          resoudre(entrees[entrees.length - 1].startTime);
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

const ko = (n: number) => `${(n / 1024).toFixed(1)} Ko`;

base("accueil : JS initial et poids hors images dans les budgets", async ({ page }) => {
  const { somme } = await mesurer(page, "/");
  const js = await jsInitial(page, somme);
  const horsImages = somme((m) => m.type !== "image" && m.type !== "media");
  console.log(`Accueil : JS initial ${ko(js)}, hors images ${ko(horsImages)}`);
  expect(js, `JS initial ${ko(js)} (budget ${ko(BUDGET_JS)})`).toBeLessThan(BUDGET_JS);
  expect(horsImages, `Accueil hors images ${ko(horsImages)} (budget ${ko(BUDGET_ACCUEIL)})`).toBeLessThan(
    BUDGET_ACCUEIL,
  );
  // Aucune police à télécharger : celles du téléphone suffisent
  expect(somme((m) => m.type === "font")).toBe(0);
});

base("accueil : les miniatures récentes restent sous 15 Ko", async ({ page }) => {
  const { mesures } = await mesurer(page, "/");
  // Une miniature récente fait 320 px de large ; celles d'avant la phase 3 font 400 px (~30 Ko)
  const recentes = new Set(
    await page.$$eval('img[src*="-ti.webp"]', (images) =>
      images
        .filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth <= 320)
        .map((i) => (i as HTMLImageElement).src),
    ),
  );
  const miniatures = mesures.filter((m) => m.type === "image" && recentes.has(m.url));
  base.skip(miniatures.length === 0, "Aucune miniature récente chargée");
  for (const m of miniatures) expect(m.octets, m.url).toBeLessThan(BUDGET_MINIATURE);
});

base("fiche annonce : JS initial dans le budget", async ({ page, browser }) => {
  await page.goto("/");
  const lien = await page.locator('a[href^="/anons/"]').first().getAttribute("href").catch(() => null);
  base.skip(!lien, "Aucune annonce en ligne pour l'instant");
  // Nouveau contexte : cache vide, comme un visiteur qui arrive par un lien partagé
  const contexte = await browser.newContext();
  const fiche = await contexte.newPage();
  const { somme } = await mesurer(fiche, lien!);
  const js = await jsInitial(fiche, somme);
  console.log(`Fiche : JS initial ${ko(js)}`);
  expect(js, `JS initial de la fiche ${ko(js)}`).toBeLessThan(BUDGET_JS);
  await contexte.close();
});

test3g("accueil : premier affichage sous 2,5 s et première photo sous 5,5 s en Slow 3G", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const [premier, plusGrand] = [await fcp(page), await lcp(page)];
  console.log(`Slow 3G : premier affichage ${(premier / 1000).toFixed(2)} s, LCP ${(plusGrand / 1000).toFixed(2)} s`);
  expect(premier).toBeLessThan(BUDGET_FCP_MS);
  expect(plusGrand).toBeLessThan(BUDGET_LCP_MS);
});
