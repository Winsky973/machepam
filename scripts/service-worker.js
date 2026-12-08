// Service worker de MachePam. Modèle : scripts/preparer-sw.mjs le recopie dans
// public/sw.js avant `dev` et `build`, avec la version du déploiement.
//
// Règle d'or : aucun téléchargement en plus de ce que la personne ouvre déjà,
// sauf la page « san koneksyon » de sa langue (une fois). Ce qui passe est gardé :
//   - pages publiques (accueil, recherches, fiches) : réseau d'abord, copie gardée
//     pour les relire sans connexion (30 au plus) ;
//   - /_next/static (fichiers à nom unique) : gardés tant que la version ne change pas ;
//   - miniatures et photos moyennes (noms uniques, jamais modifiées) : gardées
//     (80 au plus) et servies sans réseau, même en ligne.
// Pages de compte, connexion, contact WhatsApp : jamais gardées ; sans réseau,
// la page « san koneksyon ».

const VERSION = "__VERSION__";
const STATIQUE = `statique-${VERSION}`;
const SECOURS = `secours-${VERSION}`;
const PAGES = "pages";
const PHOTOS = "photos";
const MAX_PAGES = 30;
const MAX_PHOTOS = 80;
// Langues à préfixe (le kreyòl n'en a pas) : src/lib/langues.ts
const PREFIXES = ["fr", "en"];

function langueDe(url) {
  const premier = new URL(url).pathname.split("/")[1];
  return PREFIXES.includes(premier) ? premier : "ht";
}

function pageSecours(langue) {
  return langue === "ht" ? "/san-koneksyon" : `/${langue}/san-koneksyon`;
}

// Accueil (avec ou sans recherche) et fiches, dans les trois langues
function estPublique(chemin) {
  const sansLangue = chemin.replace(/^\/(fr|en)(?=\/|$)/, "") || "/";
  return sansLangue === "/" || sansLangue.startsWith("/anons/");
}

function estPhoto(url) {
  return url.pathname.includes("/storage/v1/object/public/foto/") && /-(ti|mwayen)\.webp$/.test(url.pathname);
}

// Range une réponse ; au-delà du maximum, les plus anciennes partent
async function ranger(nomCache, requete, reponse, maximum) {
  const cache = await caches.open(nomCache);
  await cache.delete(requete);
  await cache.put(requete, reponse);
  const cles = await cache.keys();
  await Promise.all(cles.slice(0, Math.max(0, cles.length - maximum)).map((c) => cache.delete(c)));
}

// Page « san koneksyon » de cette langue, téléchargée une seule fois
async function garderSecours(langue) {
  const cache = await caches.open(SECOURS);
  if (!(await cache.match(pageSecours(langue)))) await cache.add(pageSecours(langue));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      // Langue des onglets ouverts (kreyòl par défaut)
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const langues = new Set(fenetres.map((f) => langueDe(f.url)));
      if (langues.size === 0) langues.add("ht");
      await Promise.all([...langues].map(garderSecours));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const gardes = [STATIQUE, SECOURS, PAGES, PHOTOS];
      const noms = await caches.keys();
      await Promise.all(noms.filter((n) => !gardes.includes(n)).map((n) => caches.delete(n)));
      // La page part au réseau pendant que le service worker démarre
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

async function naviguer(event) {
  const requete = event.request;
  const url = new URL(requete.url);
  const langue = langueDe(requete.url);
  try {
    const reponse = (await event.preloadResponse) || (await fetch(requete));
    if (reponse.ok && reponse.type === "basic" && !reponse.redirected && estPublique(url.pathname)) {
      event.waitUntil(ranger(PAGES, requete, reponse.clone(), MAX_PAGES));
    }
    event.waitUntil(garderSecours(langue).catch(() => {}));
    return reponse;
  } catch {
    return (
      (await caches.match(requete, { cacheName: PAGES })) ||
      (await caches.match(pageSecours(langue), { cacheName: SECOURS })) ||
      (await caches.match(pageSecours("ht"), { cacheName: SECOURS })) ||
      Response.error()
    );
  }
}

async function cacheDAbord(nomCache, requete, maximum) {
  const garde = await caches.match(requete, { cacheName: nomCache });
  if (garde) return garde;
  const reponse = await fetch(requete);
  // Jamais de réponse « opaque » (sans CORS) : illisible, et comptée très cher
  if (reponse.ok && (reponse.type === "basic" || reponse.type === "cors")) {
    const copie = reponse.clone();
    if (maximum) ranger(nomCache, requete, copie, maximum);
    else caches.open(nomCache).then((c) => c.put(requete, copie));
  }
  return reponse;
}

self.addEventListener("fetch", (event) => {
  const requete = event.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);
  const ici = url.origin === self.location.origin;

  if (requete.mode === "navigate" && ici) {
    event.respondWith(naviguer(event));
  } else if (ici && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheDAbord(STATIQUE, requete));
  } else if (estPhoto(url) && requete.mode === "cors") {
    event.respondWith(cacheDAbord(PHOTOS, requete, MAX_PHOTOS));
  }
  // Le reste (données des pages, Server Actions, Supabase) va au réseau, sans détour
});
