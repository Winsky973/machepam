// Remplit les trous {nom} d'un texte du dictionnaire. Sans dépendance : utilisable
// dans un composant client sans y entraîner le dictionnaire.
export function remplir(modele: string, valeurs: Record<string, string | number>) {
  return modele.replace(/\{(\w+)\}/g, (trou, cle: string) => (cle in valeurs ? String(valeurs[cle]) : trou));
}
