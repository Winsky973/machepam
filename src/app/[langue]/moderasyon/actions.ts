"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { contexteAction } from "@/lib/i18n";
import { estIdAnnonce } from "@/lib/kontak";
import { estDecision } from "@/lib/moderation";
import { supabaseServeur } from "@/lib/supabase/server";

// Décision sur une annonce signalée. Liée côté serveur : decider.bind(null, id) ;
// le bouton envoyé donne la décision (name="desizyon"). La base vérifie le rôle
// (is_moderator), applique la décision et l'inscrit au journal.
export async function decider(annonceId: string, formData: FormData) {
  await exigerConnexion("/moderasyon");
  const { lien } = await contexteAction();
  const decision = formData.get("desizyon");
  if (!estIdAnnonce(annonceId) || !estDecision(decision)) redirect(lien("/moderasyon?fet=ere"));

  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const supabase = await supabaseServeur();
  const { error } =
    decision === "bani"
      ? await supabase.rpc("bannir_vendeur", { p_annonce: annonceId, p_note: note })
      : await supabase.rpc("moderer_annonce", { p_annonce: annonceId, p_action: decision, p_note: note });

  if (error) {
    console.error("Décision de modération refusée :", error.code, error.message);
    redirect(lien(`/moderasyon?ka=${annonceId}&fet=${error.code === "MP015" ? "pa-posib" : "ere"}`));
  }

  // L'annonce apparaît ou disparaît du site
  updateTag(TAG_ANNONCES);
  redirect(lien(`/moderasyon?fet=${decision}`));
}
