import { cacheLife, cacheTag } from "next/cache";
import type { Statut } from "./cycle";
import type { Devise } from "./format";
import type { Etat } from "./haiti";
import { supabasePublic } from "./supabase/public";

export type Annonce = {
  id: string;
  vendeur_id: string;
  titre: string;
  description: string;
  prix: number;
  devise: Devise;
  categorie: string;
  departement: string;
  commune: string;
  quartier: string | null;
  etat: Etat | null; // null : annonce d'avant ce champ, ou terrain, logement, service
  a_debattre: boolean;
  gratuit: boolean;
  photos: string[];
  statut: Statut;
  cree_le: string;
};

export type AnnonceAvecVendeur = Annonce & {
  // Jamais le numéro WhatsApp : il ne sort que par /kontak/[id]
  vendeur: { nom: string } | null;
};

export const COLONNES =
  "id,vendeur_id,titre,description,prix,devise,categorie,departement,commune,quartier,etat,a_debattre,gratuit,photos,statut,cree_le";

// Pour le vendeur (Anons mwen) : la date d'expiration en plus, inutile au public
export type AnnonceDuVendeur = Annonce & { expire_le: string };
export const COLONNES_VENDEUR = `${COLONNES},expire_le`;

export const PAR_PAGE = 24;
export const TAG_ANNONCES = "annonces";
export const TAG_TAUX = "taux";

export type Filtres = {
  q?: string;
  kat?: string;
  dep?: string;
  min?: number; // en gourdes
  max?: number; // en gourdes
};

// Même normalisation que la colonne "recherche" en base : minuscules, sans accents.
function normaliser(texte: string) {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// % et _ sont des jokers dans ILIKE : on les neutralise dans le texte saisi.
function echapperLike(texte: string) {
  return texte.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// PostgREST renvoie parfois les "numeric" en texte.
function versAnnonce<T extends { prix: unknown }>(ligne: T) {
  return { ...ligne, prix: Number(ligne.prix) };
}

// Liste publique, mise en cache quelques minutes et invalidée à chaque publication.
export async function rechercherAnnonces(filtres: Filtres, page: number) {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("minutes");

  let requete = supabasePublic()
    .from("annonces")
    .select(COLONNES, { count: "exact" })
    .eq("statut", "aktif");

  if (filtres.q) requete = requete.ilike("recherche", `%${echapperLike(normaliser(filtres.q))}%`);
  if (filtres.kat) requete = requete.eq("categorie", filtres.kat);
  if (filtres.dep) requete = requete.eq("departement", filtres.dep);
  if (filtres.min !== undefined) requete = requete.gte("prix_htg", filtres.min);
  if (filtres.max !== undefined) requete = requete.lte("prix_htg", filtres.max);

  const debut = (page - 1) * PAR_PAGE;
  const { data, count, error } = await requete
    .order("cree_le", { ascending: false })
    .range(debut, debut + PAR_PAGE - 1);

  if (error) throw new Error(`Lecture des annonces impossible : ${error.message}`);
  return { annonces: (data ?? []).map(versAnnonce) as Annonce[], total: count ?? 0 };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function trouverAnnonce(id: string) {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("minutes");

  if (!UUID.test(id)) return null;
  const { data, error } = await supabasePublic()
    .from("annonces")
    .select(`${COLONNES},vendeur:profils(nom)`)
    .eq("id", id)
    .eq("statut", "aktif")
    .maybeSingle();

  if (error) throw new Error(`Lecture de l'annonce impossible : ${error.message}`);
  return data ? (versAnnonce(data) as unknown as AnnonceAvecVendeur) : null;
}

// Taux USD/HTG du jour (saisi à la main dans Supabase). Null s'il est illisible :
// la page s'affiche alors sans équivalent, jamais avec un taux inventé.
export async function lireTaux(): Promise<number | null> {
  "use cache";
  cacheTag(TAG_TAUX);
  cacheLife("hours");

  const { data, error } = await supabasePublic().rpc("taux_du_jour");
  if (error) {
    console.error("Lecture du taux impossible :", error.message);
    return null;
  }
  const taux = Number(data);
  return taux > 0 ? taux : null;
}
