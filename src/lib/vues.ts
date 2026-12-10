// Nombre de vues d'une annonce (montré au vendeur seulement, dans Anons mwen).
// La fiche envoie un signal à la route vizit/[id] (components/CompterVue), qui
// appelle la fonction SQL compter_vue (migration 20261210000000_vues.sql).
// Ici : les visites que la route écarte avant même d'appeler la base.

export function cheminVue(id: string) {
  return `/vizit/${id}`;
}

// Robots, aperçus de liens, navigateurs pilotés et outils de mesure
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|curl|wget|python|node-fetch/i;

export function estRobot(agent: string | null) {
  return !agent || ROBOT.test(agent);
}

// Une vue ne compte que :
// - en production (Vercel) : ni le serveur de dev, ni les tests Playwright, ni
//   les prévisualisations de branche n'écrivent dans la base en ligne ;
// - envoyée par une page du site lui-même (pas depuis un autre site) ;
// - par un vrai navigateur.
export function vueAcceptee({
  environnement,
  agent,
  site,
}: {
  environnement: string | undefined;
  agent: string | null;
  site: string | null; // en-tête Sec-Fetch-Site
}) {
  if (environnement !== "production") return false;
  if (site !== null && site !== "same-origin") return false;
  return !estRobot(agent);
}
