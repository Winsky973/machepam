// Adresses lisibles des fiches : /anons/moto-haojue-125-<id>.
// Seul l'id compte pour retrouver l'annonce : un titre modifié ou un ancien lien
// /anons/<id>, déjà partagé dans les groupes, ouvre toujours la bonne fiche
// (la page déclare l'adresse à jour comme canonique).

const LONGUEUR_MAX = 60;
const ID_EN_FIN = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

// « Telefòn Samsung A14, 128 Go ! » → « telefon-samsung-a14-128-go »
export function slugTitre(titre: string) {
  const slug = titre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= LONGUEUR_MAX) return slug || "anons";
  // Coupé à la fin d'un mot
  const coupe = slug.slice(0, LONGUEUR_MAX + 1);
  return coupe.slice(0, coupe.lastIndexOf("-")) || slug.slice(0, LONGUEUR_MAX);
}

export function cheminAnnonce(annonce: { id: string; titre: string }) {
  return `/anons/${slugTitre(annonce.titre)}-${annonce.id}`;
}

// Id d'annonce à la fin du segment d'URL (nouveau format ou ancien /anons/<id>)
export function idDepuisSegment(segment: string) {
  return ID_EN_FIN.exec(decodeURIComponent(segment))?.[1].toLowerCase() ?? null;
}
