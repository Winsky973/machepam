import { LOCALES, type Langue } from "./langues";

export type Devise = "HTG" | "USD";

const ESPACE_INSECABLE = " ";

// Séparateur de milliers selon la langue : 1 250 000 (ht, fr), 1,250,000 (en)
const NOMBRES = Object.fromEntries(
  Object.entries(LOCALES).map(([langue, locale]) => [langue, new Intl.NumberFormat(locale)]),
) as Record<Langue, Intl.NumberFormat>;

// Espace insécable avant la devise : le prix n'est jamais coupé en fin de ligne.
export function formatPrix(montant: number, devise: Devise, langue: Langue) {
  const nombre = NOMBRES[langue].format(montant);
  return devise === "USD"
    ? `${nombre}${ESPACE_INSECABLE}$${ESPACE_INSECABLE}US`
    : `${nombre}${ESPACE_INSECABLE}HTG`;
}

// Prix tel qu'affiché sur une carte ou une fiche ; pour un don, le mot reçu
// (common.free du dictionnaire : « Gratis »).
export function libellePrix(
  annonce: { prix: number; devise: Devise; gratuit?: boolean },
  gratis: string,
  langue: Langue,
) {
  return annonce.gratuit ? gratis : formatPrix(annonce.prix, annonce.devise, langue);
}

// Équivalent indicatif dans l'autre devise, au taux du jour (gourdes pour 1 $ US).
// Arrondi pour rester lisible : à la centaine de gourdes, au dollar près.
export function equivalentPrix(prix: number, devise: Devise, taux: number, langue: Langue) {
  if (!(taux > 0) || prix <= 0) return null;
  return devise === "USD"
    ? formatPrix(Math.round((prix * taux) / 100) * 100, "HTG", langue)
    : formatPrix(Math.round(prix / taux), "USD", langue);
}

// Affichage à l'heure d'Haïti, quel que soit le fuseau du serveur : 8 déc. (ht, fr), Dec 8 (en)
const DATES = Object.fromEntries(
  Object.entries(LOCALES).map(([langue, locale]) => [
    langue,
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "America/Port-au-Prince" }),
  ]),
) as Record<Langue, Intl.DateTimeFormat>;

export function formatDate(iso: string, langue: Langue) {
  return DATES[langue].format(new Date(iso));
}

// Message prérempli : whatsapp.message du dictionnaire, avec un trou {titre}
export function lienWhatsApp(numero: string, titreAnnonce: string, modele: string) {
  const texte = modele.replace("{titre}", titreAnnonce);
  return `https://wa.me/${numero}?text=${encodeURIComponent(texte)}`;
}

// "+509 3712-3456", "37123456", "1 (305) 555-0100"… → chiffres au format international.
// 8 chiffres = numéro haïtien, on ajoute 509. Renvoie null si invalide.
export function normaliserWhatsApp(saisie: string): string | null {
  const chiffres = saisie.replace(/\D/g, "").replace(/^00/, "");
  if (/^[2-5]\d{7}$/.test(chiffres)) return `509${chiffres}`;
  if (/^\d{10,15}$/.test(chiffres)) return chiffres;
  return null;
}

export function urlPhoto(chemin: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/foto/${chemin}`;
}

// Initiales de l'avatar (en-tête) : premières lettres des deux premiers mots
// du nom, sinon de l'adresse email ; « ? » s'il n'y a rien.
export function initiales(nom: string | null | undefined, email?: string | null) {
  const mots = (nom ?? "").trim().split(/\s+/).filter(Boolean);
  const lettres = mots.length ? mots.slice(0, 2).map((m) => [...m][0]).join("") : [...(email ?? "").trim()][0] ?? "?";
  return lettres.toLocaleUpperCase("fr");
}
