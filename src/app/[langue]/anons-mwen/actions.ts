"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { contexteAction } from "@/lib/i18n";
import { fichiersPhoto } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";

// Les règles RLS garantissent déjà qu'on ne touche qu'à ses propres annonces ;
// le filtre vendeur_id est une sécurité de plus.

// Limite atteinte (MP009) ou compte banni (MP014) : Anons mwen affiche pourquoi
async function expliquerRefus(code: string | undefined) {
  const avi = code === "MP009" ? "limit" : code === "MP014" ? "bloke" : null;
  if (avi) redirect((await contexteAction()).lien(`/anons-mwen?avi=${avi}`));
}

export async function changerStatut(id: string, statut: "aktif" | "vann") {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const { error } = await supabase
    .from("annonces")
    .update({ statut })
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id);
  updateTag(TAG_ANNONCES);
  // Remettre en vente avec déjà 10 annonces actives : on explique pourquoi
  await expliquerRefus(error?.code);
}

// 30 jours de plus, dans les 3 derniers jours ou une fois expirée. La règle
// est vérifiée en base (renouveler_annonce) : ici, on transmet seulement.
export async function renouvelerAnnonce(id: string) {
  await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const { error } = await supabase.rpc("renouveler_annonce", { p_annonce: id });
  if (error) console.error("Renouvellement refusé :", error.code, error.message);
  updateTag(TAG_ANNONCES);
  await expliquerRefus(error?.code);
}

export async function supprimerAnnonce(id: string) {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const { data } = await supabase
    .from("annonces")
    .delete()
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id)
    .select("photos")
    .maybeSingle();

  const photos: string[] = data?.photos ?? [];
  if (photos.length) {
    await supabase.storage.from("foto").remove(photos.flatMap(fichiersPhoto));
  }
  updateTag(TAG_ANNONCES);
}
