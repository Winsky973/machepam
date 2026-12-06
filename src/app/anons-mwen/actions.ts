"use server";

import { updateTag } from "next/cache";
import { TAG_ANNONCES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { cheminMiniature } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";

// Les règles RLS garantissent déjà qu'on ne touche qu'à ses propres annonces ;
// le filtre vendeur_id est une sécurité de plus.

export async function changerStatut(id: string, statut: "aktif" | "vann") {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  await supabase
    .from("annonces")
    .update({ statut })
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id);
  updateTag(TAG_ANNONCES);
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
    await supabase.storage.from("foto").remove(photos.flatMap((p) => [p, cheminMiniature(p)]));
  }
  updateTag(TAG_ANNONCES);
}
