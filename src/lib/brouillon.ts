// Annonce « poko pibliye » gardée sur le téléphone (localStorage) : si la
// connexion coupe ou si l'onglet se ferme, le vendeur retrouve ce qu'il avait
// saisi. Rien ne part sur le serveur avant « Pibliye ». Les photos, elles,
// sont déjà dans Storage : le brouillon garde seulement leurs chemins.
import type { ValeursAnnonce } from "@/app/[langue]/mete-anons/actions";
import { MAX_PHOTOS } from "@/lib/validation/annonce";

export type Brouillon = { valeurs: ValeursAnnonce; photos: string[]; sauveLe: number };

// Un brouillon par compte et par appareil
export const cleBrouillon = (utilisateurId: string) => `machepam:anons-poko-pibliye:${utilisateurId}`;

// Un brouillon oublié depuis plus de 30 jours n'est pas repris
const DUREE_MAX_MS = 30 * 24 * 60 * 60 * 1000;

const CHAMPS_TEXTE = [
  "titre", "description", "prix", "devise", "categorie", "etat", "departement", "commune", "quartier",
] as const;

export function brouillonDepuisFormulaire(form: FormData, maintenant: number): Brouillon {
  const texte = (nom: string) => String(form.get(nom) ?? "");
  const valeurs = Object.fromEntries(CHAMPS_TEXTE.map((nom) => [nom, texte(nom)])) as Omit<
    ValeursAnnonce,
    "a_debattre" | "gratuit"
  >;
  return {
    valeurs: { ...valeurs, a_debattre: form.get("a_debattre") === "on", gratuit: form.get("gratuit") === "on" },
    photos: form.getAll("photos").map(String),
    sauveLe: maintenant,
  };
}

// Rien d'utile à garder : ni texte, ni photo
export function estVide(b: Brouillon) {
  const { titre, description, prix, quartier, commune } = b.valeurs;
  return !b.photos.length && ![titre, description, prix, quartier, commune].some((t) => t.trim());
}

// Relit un brouillon sans faire confiance à ce qui est stocké (autre version
// du site, saisie modifiée à la main…). Null si inutilisable.
export function lireBrouillon(texte: string | null, utilisateurId: string, maintenant: number): Brouillon | null {
  if (!texte) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return null;
  }
  if (!brut || typeof brut !== "object") return null;
  const { valeurs, photos, sauveLe } = brut as Record<string, unknown>;
  if (typeof sauveLe !== "number" || maintenant - sauveLe > DUREE_MAX_MS) return null;
  if (!valeurs || typeof valeurs !== "object") return null;

  const v = valeurs as Record<string, unknown>;
  const chaine = (nom: string, max = 3000) => (typeof v[nom] === "string" ? (v[nom] as string).slice(0, max) : "");
  const propres = Object.fromEntries(CHAMPS_TEXTE.map((nom) => [nom, chaine(nom)])) as Omit<
    ValeursAnnonce,
    "a_debattre" | "gratuit"
  >;
  const listePhotos = Array.isArray(photos)
    ? photos.filter((p): p is string => typeof p === "string" && p.startsWith(`${utilisateurId}/`)).slice(0, MAX_PHOTOS)
    : [];

  const brouillon = {
    valeurs: { ...propres, a_debattre: v.a_debattre === true, gratuit: v.gratuit === true },
    photos: listePhotos,
    sauveLe,
  };
  return estVide(brouillon) ? null : brouillon;
}
