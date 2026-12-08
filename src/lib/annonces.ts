import { cacheLife, cacheTag } from "next/cache";
import type { Statut } from "./cycle";
import type { Curseur, Filtres, Position } from "./filtres";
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

export const PAR_PAGE = 20;
export const TAG_ANNONCES = "annonces";
export const TAG_TAUX = "taux";

// PostgREST renvoie parfois les "numeric" en texte.
function versAnnonce<T extends { prix: unknown }>(ligne: T) {
  return { ...ligne, prix: Number(ligne.prix) };
}

// Ligne lue pour la liste : prix_htg n'est demandé que pour le tri par prix
type LigneListe = Annonce & { prix_htg?: number | string | null };

export type PageAnnonces = {
  annonces: Annonce[];
  total: number | null; // null après un curseur : on ne recompte pas
  suivant: { apre?: Curseur; paj?: number } | null;
};

// Liste publique, mise en cache quelques minutes et invalidée à chaque publication.
// Tri par date ou par prix : pagination par curseur (on repart de la dernière
// annonce affichée). Tri par pertinence : par page, le score ne fait pas un
// bon repère.
export async function rechercherAnnonces(
  filtres: Filtres,
  position: Position,
  taux: number | null,
): Promise<PageAnnonces> {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("minutes");

  const { q, tri } = filtres;
  const parPrix = tri === "pri-ba" || tri === "pri-wo";
  const colonnes = parPrix ? `${COLONNES},prix_htg` : COLONNES;
  const compter = position.apre ? undefined : ("exact" as const);

  // Avec un texte : chercher_annonces() (plein texte, fautes tolérées), déjà triée
  // par pertinence. Les filtres et le tri s'enchaînent sur l'appel comme sur la table.
  const supabase = supabasePublic();
  let requete = (
    q
      ? supabase.rpc("chercher_annonces", { q }, { count: compter }).select(colonnes)
      : supabase.from("annonces").select(colonnes, { count: compter })
  ).eq("statut", "aktif");

  if (filtres.kat) requete = requete.eq("categorie", filtres.kat);
  if (filtres.dep) requete = requete.eq("departement", filtres.dep);
  // komin(annonces) : la commune saisie ramenée au nom officiel (Delmas → Dèlma)
  if (filtres.komin) requete = requete.eq("komin", filtres.komin);
  if (filtres.eta.length > 0) requete = requete.in("etat", filtres.eta);
  if (filtres.foto) requete = requete.neq("photos", "{}");

  // Prix en dollars : converti en gourdes au taux du jour. Sans taux, on compare
  // seulement les annonces affichées en dollars.
  if (filtres.min !== undefined || filtres.max !== undefined) {
    const enDollars = filtres.dev === "USD";
    const colonne = enDollars && !taux ? "prix" : "prix_htg";
    const versGourdes = (n: number) => (enDollars && taux ? Math.round(n * taux) : n);
    if (enDollars && !taux) requete = requete.eq("devise", "USD");
    if (filtres.min !== undefined) requete = requete.gte(colonne, versGourdes(filtres.min));
    if (filtres.max !== undefined) requete = requete.lte(colonne, versGourdes(filtres.max));
  }

  if (tri === "resan") {
    requete = requete.order("cree_le", { ascending: false }).order("id", { ascending: false });
    // Guillemets : la date contient « : » et « . », réservés dans or=()
    const c = position.apre;
    if (c) requete = requete.or(`cree_le.lt."${c.valeur}",and(cree_le.eq."${c.valeur}",id.lt.${c.id})`);
  } else if (parPrix) {
    const montant = tri === "pri-ba";
    const apres = montant ? "gt" : "lt";
    requete = requete
      .order("prix_htg", { ascending: montant, nullsFirst: false })
      .order("id", { ascending: montant });
    const c = position.apre;
    if (c) requete = requete.or(`prix_htg.${apres}.${c.valeur},and(prix_htg.eq.${c.valeur},id.${apres}.${c.id})`);
  }

  // Une annonce de plus que la page : elle dit s'il en reste
  const debut = position.apre ? 0 : (position.paj - 1) * PAR_PAGE;
  const { data, count, error } = await requete.range(debut, debut + PAR_PAGE);

  if (error) throw new Error(`Lecture des annonces impossible : ${error.message}`);
  // Sans types générés, le client ne sait pas qu'un appel RPC renvoie ici une liste
  const lignes = (data ?? []) as unknown as LigneListe[];
  const page = lignes.slice(0, PAR_PAGE);
  const derniere = page.at(-1);

  let suivant: PageAnnonces["suivant"] = null;
  if (lignes.length > PAR_PAGE && derniere) {
    if (tri === "pertinans") suivant = { paj: position.paj + 1 };
    else {
      const valeur = tri === "resan" ? derniere.cree_le : derniere.prix_htg;
      // Sans taux, une annonce en dollars n'a pas de prix en gourdes : pas de repère
      if (valeur !== null && valeur !== undefined) suivant = { apre: { valeur: String(valeur), id: derniere.id } };
    }
  }

  return {
    annonces: page.map((ligne) => {
      const annonce = { ...ligne };
      delete annonce.prix_htg; // repère du curseur, inutile à la carte
      return versAnnonce(annonce) as Annonce;
    }),
    total: compter ? (count ?? 0) : null,
    suivant,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function trouverAnnonce(id: string) {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("minutes");

  if (!UUID.test(id)) return null;
  const { data, error } = await supabasePublic()
    .from("annonces")
    // !vendeur_id : la relation à suivre est nommée, une autre table reliant
    // annonces et profils ne rend jamais la lecture ambiguë
    .select(`${COLONNES},vendeur:profils!vendeur_id(nom)`)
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
