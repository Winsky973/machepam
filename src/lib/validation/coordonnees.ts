// Coordonnées interdites dans une annonce (titre, description, quartier) :
// numéro de téléphone, lien WhatsApp, email, adresse précise.
// Règles 1 et 3 : l'acheteur passe par le bouton WhatsApp (/kontak/[id]) et
// aucune adresse exacte n'est publiée.
//
// Les mêmes expressions sont dans la fonction SQL coordonnees_interdites()
// (migration 20261208110000_coordonnees.sql) : elles n'utilisent que ce que
// comprennent JavaScript et Postgres (pas de \b). Les cas de
// coordonnees.cas.json sont vérifiés des deux côtés.

export type Coordonnee = "telefon" | "whatsapp" | "imel" | "adres";

// Séparateurs tolérés entre les chiffres d'un numéro
const S = "[\\s.\\-]";

export const MOTIFS: Record<Coordonnee, string[]> = {
  telefon: [
    // +509 / 00509 / 509 suivi de 8 chiffres
    `(?<!\\d)(\\+|00)?509${S}*\\d{4}${S}*\\d{4}(?!\\d)`,
    // Numéro haïtien à 8 chiffres : 3712 3456, 3712-3456, 37123456 (pas 2020-2022)
    `(?<!\\d)(2[2-9]|[3-5]\\d)\\d{2}${S}?\\d{4}(?!\\d)`,
    // 37 12 34 56
    `(?<!\\d)(2[2-9]|[3-5]\\d)(${S}\\d{2}){3}(?!\\d)`,
    // Numéro étranger : +1 305 555 0100, (305) 555-0100
    `\\+\\d[\\d\\s.\\-()]{8,}\\d`,
    `(?<!\\d)\\(?\\d{3}\\)?${S}\\d{3}${S}\\d{4}(?!\\d)`,
  ],
  whatsapp: ["wa\\.me|whatsapp\\.com"],
  imel: ["[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}"],
  // Rue + numéro : Ri Kapwa #12, rue Capois no 45, avenue John Brown n° 3
  adres: [
    "(?<![a-z])(ri|rue|lari|riyel|riyèl|ruelle|avenue|av\\.?|enpas|impasse)\\s[^\\n#]{0,40}(#|(?<![a-z])no\\.?\\s*|n°|nimewo\\s)\\s*\\d+",
  ],
};

const EXPRESSIONS = Object.entries(MOTIFS).map(
  ([motif, sources]) => [motif as Coordonnee, sources.map((s) => new RegExp(s, "i"))] as const,
);

export function trouverCoordonnee(texte: string): Coordonnee | null {
  for (const [motif, expressions] of EXPRESSIONS) {
    if (expressions.some((e) => e.test(texte))) return motif;
  }
  return null;
}

export const MESSAGES_COORDONNEE: Record<Coordonnee, string> = {
  telefon: "Pa mete nimewo telefòn : moun yo ap kontakte w sou WhatsApp ak bouton an.",
  whatsapp: "Pa mete lyen WhatsApp : moun yo ap kontakte w sou WhatsApp ak bouton an.",
  imel: "Pa mete adrès imèl : moun yo ap kontakte w sou WhatsApp ak bouton an.",
  adres: "Pa mete adrès egzak ou. Mete sèlman non katye a.",
};
