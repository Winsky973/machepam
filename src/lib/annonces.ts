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

// PostgREST renvoie parfois les "numeric" en texte.
function versAnnonce<T extends { prix: unknown }>(ligne: T) {
  return { ...ligne, prix: Number(ligne.prix) };
}

// Liste publique, mise en cache quelques minutes et invalidée à chaque publication.
export async function rechercherAnnonces(filtres: Filtres, page: number) {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("minutes");

  // Avec un texte : chercher_annonces() (plein texte, fautes tolérées), déjà triée
  // par pertinence. Les filtres s'enchaînent sur l'appel comme sur la table.
  const q = filtres.q?.trim();
  const supabase = supabasePublic();
  let requete = (
    q
      ? supabase.rpc("chercher_annonces", { q }, { count: "exact" }).select(COLONNES)
      : supabase.from("annonces").select(COLONNES, { count: "exact" })
  ).eq("statut", "aktif");

  if (filtres.kat) requete = requete.eq("categorie", filtres.kat);
  if (filtres.dep) requete = requete.eq("departement", filtres.dep);
  if (filtres.min !== undefined) requete = requete.gte("prix_htg", filtres.min);
  if (filtres.max !== undefined) requete = requete.lte("prix_htg", filtres.max);

  const debut = (page - 1) * PAR_PAGE;
  if (!q) requete = requete.order("cree_le", { ascending: false });
  const { data, count, error } = await requete.range(debut, debut + PAR_PAGE - 1);

  if (error) throw new Error(`Lecture des annonces impossible : ${error.message}`);
  // Sans types générés, le client ne sait pas qu'un appel RPC renvoie ici une liste
  const lignes = (data ?? []) as unknown as Annonce[];
  return { annonces: lignes.map(versAnnonce), total: count ?? 0 };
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
