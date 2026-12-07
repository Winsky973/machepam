// Fichiers d'une photo dans Storage (bucket foto). En base, on ne garde que
// le chemin de la grande.
//
// Photos en trois tailles (depuis la phase 3) :
//   <dossier>/<id>-gwo.webp     → grande, max 1600 px (fiche, grand écran)
//   <dossier>/<id>-mwayen.webp  → moyenne, max 800 px (fiche sur téléphone, partage)
//   <dossier>/<id>-ti.webp      → miniature, max 320 px, < 15 Ko (listes)
// Photos plus anciennes, en deux tailles :
//   <dossier>/<id>.webp         → grande, max 1280 px (sert aussi de moyenne)
//   <dossier>/<id>-ti.webp      → miniature, max 400 px

const GRANDE = /-gwo\.webp$/;
const ANCIENNE = /\.webp$/;

export function nouveauChemin(dossier: string, id: string) {
  return `${dossier}/${id}-gwo.webp`;
}

export function aTroisTailles(chemin: string) {
  return GRANDE.test(chemin);
}

export function cheminMiniature(chemin: string) {
  return aTroisTailles(chemin) ? chemin.replace(GRANDE, "-ti.webp") : chemin.replace(ANCIENNE, "-ti.webp");
}

// Une ancienne photo n'a pas de taille moyenne : la grande la remplace.
export function cheminMoyen(chemin: string) {
  return aTroisTailles(chemin) ? chemin.replace(GRANDE, "-mwayen.webp") : chemin;
}

// Tous les fichiers à effacer quand la photo est retirée
export function fichiersPhoto(chemin: string) {
  return [...new Set([chemin, cheminMoyen(chemin), cheminMiniature(chemin)])];
}
