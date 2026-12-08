// Langues du site et préfixe des adresses. Petit fichier sans dictionnaire :
// le proxy et la page d'erreur (composant client) l'importent.
//
// Le kreyòl reste sans préfixe (les liens déjà partagés marchent sans
// redirection), le français sous /fr/…, l'anglais sous /en/…. En interne, toutes
// les pages vivent sous app/[langue]/ : le proxy réécrit /… en /ht/….

export const LANGUES = ["ht", "fr", "en"] as const;
export type Langue = (typeof LANGUES)[number];
export const LANGUE_DEFAUT: Langue = "ht";

// Nom de chaque langue dans sa propre langue (sélecteur du pied de page)
export const NOMS_LANGUES: Record<Langue, string> = { ht: "Kreyòl", fr: "Français", en: "English" };

// Format des nombres et des dates : le kreyòl suit l'usage haïtien (1 250 000, 8 déc.)
export const LOCALES: Record<Langue, string> = { ht: "fr-FR", fr: "fr-FR", en: "en-US" };

// Balise og:locale des aperçus
export const LOCALES_OG: Record<Langue, string> = { ht: "ht_HT", fr: "fr_HT", en: "en_US" };

export function estLangue(valeur: unknown): valeur is Langue {
  return typeof valeur === "string" && (LANGUES as readonly string[]).includes(valeur);
}

// Chemin interne (« /anons-mwen?onglet=vann ») → adresse dans cette langue
export function lienLangue(langue: Langue, chemin: string) {
  if (langue === LANGUE_DEFAUT) return chemin;
  if (chemin === "/") return `/${langue}`;
  if (chemin.startsWith("/?")) return `/${langue}${chemin.slice(1)}`;
  return `/${langue}${chemin}`;
}

// Adresse affichée → langue et chemin sans préfixe (« /fr/favori » → fr, « /favori »)
export function separerLangue(chemin: string): { langue: Langue; chemin: string } {
  const [, premier, ...reste] = chemin.split("/");
  if (estLangue(premier)) return { langue: premier, chemin: `/${reste.join("/")}` };
  return { langue: LANGUE_DEFAUT, chemin };
}

// Balises hreflang d'une page publique (chemin sans préfixe) : canonique dans la
// langue affichée, une variante par langue, le kreyòl par défaut (x-default).
export function alternatesLangues(langue: Langue, chemin: string) {
  const languages: Record<string, string> = Object.fromEntries(LANGUES.map((l) => [l, lienLangue(l, chemin)]));
  languages["x-default"] = chemin;
  return { canonical: lienLangue(langue, chemin), languages };
}
