// Remplit les trous {nom} d'un texte du dictionnaire. Sans dépendance : utilisable
// dans un composant client sans y entraîner le dictionnaire.
//
// Accord en nombre (français, anglais) : {n|singulier|pluriel} donne le premier
// mot si n vaut 1, le second sinon : "{n} {n|résultat|résultats}".
const TROU = /\{(\w+)(?:\|([^{}|]*)\|([^{}|]*))?\}/g;

export function remplir(modele: string, valeurs: Record<string, string | number>) {
  return modele.replace(TROU, (trou, cle: string, un?: string, autre?: string) => {
    if (!(cle in valeurs)) return trou;
    if (un === undefined) return String(valeurs[cle]);
    return Number(valeurs[cle]) === 1 ? un : (autre ?? "");
  });
}
