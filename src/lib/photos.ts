// Chaque photo existe en deux tailles dans Storage :
//   <dossier>/<id>.webp     → grande (fiche annonce, max 1280 px)
//   <dossier>/<id>-ti.webp  → miniature (listes, max 400 px, ~30 Ko)
// En base, on ne garde que le chemin de la grande.
export function cheminMiniature(chemin: string) {
  return chemin.replace(/\.webp$/, "-ti.webp");
}
