"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { cheminSur, exigerConnexion } from "@/lib/auth";
import { contexteAction } from "@/lib/i18n";
import { estIdAnnonce } from "@/lib/kontak";
import { supabaseServeur } from "@/lib/supabase/server";
import { schemaSignalement } from "@/lib/validation/signalement";

// Signale une annonce. Liée côté serveur : signalerAnnonce.bind(null, id, chemin),
// chemin étant l'adresse de la fiche sans préfixe de langue.
// La base vérifie le reste (annonce active, pas la sienne, une fois, limite
// par jour) et masque l'annonce au 3e signalement distinct.
export async function signalerAnnonce(annonceId: string, chemin: string, formData: FormData) {
  const fiche = cheminSur(chemin);
  await exigerConnexion(fiche);
  const { lien } = await contexteAction();
  const retour = lien(fiche);
  if (!estIdAnnonce(annonceId)) redirect(retour);

  const donnees = schemaSignalement.safeParse({
    motif: formData.get("motif") ?? undefined,
    commentaire: formData.get("commentaire") ?? "",
  });
  if (!donnees.success) redirect(`${retour}?siyale=ere`);

  const supabase = await supabaseServeur();
  const { error } = await supabase.from("signalements").insert({ annonce_id: annonceId, ...donnees.data });
  // 23505 : déjà signalée par ce compte (double clic, deux onglets) : c'est fait
  if (error && error.code !== "23505") {
    if (error.code === "MP012") redirect(`${retour}?siyale=limit`);
    console.error("Signalement non enregistré :", error.message);
    redirect(`${retour}?siyale=ere`);
  }

  const { data: encoreVisible } = await supabase
    .from("annonces")
    .select("id")
    .eq("id", annonceId)
    .eq("statut", "aktif")
    .maybeSingle();
  if (encoreVisible) redirect(`${retour}?siyale=ok`);

  // Ce signalement vient de masquer l'annonce : les listes et la fiche changent
  updateTag(TAG_ANNONCES);
  redirect(lien("/?siyale=ok"));
}
