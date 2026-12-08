"use server";

import { refresh } from "next/cache";
import { cheminSur, exigerConnexion } from "@/lib/auth";
import { supabaseServeur } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Ajoute ou retire un favori, puis réaffiche la page d'où vient le clic.
// Liée côté serveur : basculerFavori.bind(null, id, chemin, ajouter), chemin sans
// préfixe de langue. Sans
// session, renvoie vers Konekte, qui ramène ensuite sur cette page.
export async function basculerFavori(annonceId: string, chemin: string, ajouter: boolean) {
  const utilisateur = await exigerConnexion(cheminSur(chemin, "/favori"));
  if (!UUID.test(annonceId)) return;

  const supabase = await supabaseServeur();
  const { error } = ajouter
    ? // Déjà en favori (double clic, deux onglets) : rien à faire
      await supabase
        .from("favoris")
        .upsert(
          { utilisateur_id: utilisateur.id, annonce_id: annonceId },
          { onConflict: "utilisateur_id,annonce_id", ignoreDuplicates: true },
        )
    : await supabase.from("favoris").delete().eq("utilisateur_id", utilisateur.id).eq("annonce_id", annonceId);

  if (error) console.error("Favori non enregistré :", error.message);
  refresh();
}
