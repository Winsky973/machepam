"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { contexteAction, type Messages } from "@/lib/i18n";
import { remplir } from "@/messages/remplir";
import { cheminAnnonce } from "@/lib/liens";
import { lireQuota, messageLimite } from "@/lib/limites";
import { fichiersPhoto } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";
import { type ChampAnnonce, erreursParChamp, MAX_PHOTOS, schemaAnnonce } from "@/lib/validation/annonce";
import type { Coordonnee } from "@/lib/validation/coordonnees";

// Refus du trigger coordonnees_interdites (MP011) : en principe déjà arrêté par
// le formulaire, mais un envoi peut passer entre les deux si les règles divergent
function messageCoordonnee(error: { code?: string; details?: string } | null, t: Messages["contactDetails"]) {
  if (error?.code !== "MP011") return null;
  return t[error.details as Coordonnee] ?? t.telefon;
}

// Saisie brute, renvoyée au formulaire quand l'envoi est refusé
export type ValeursAnnonce = {
  titre: string;
  description: string;
  prix: string;
  devise: string;
  categorie: string;
  etat: string;
  departement: string;
  commune: string;
  quartier: string;
  a_debattre: boolean;
  gratuit: boolean;
};

export type EtatAnnonce = {
  erreurs: Partial<Record<ChampAnnonce | "photos" | "general", string>>;
  valeurs: ValeursAnnonce;
  photos: string[];
} | null;

const texte = (form: FormData, nom: string) => String(form.get(nom) ?? "");

// Lit et valide le formulaire (commun à la publication et à la modification).
function lireFormulaire(form: FormData, utilisateurId: string, t: Messages) {
  const valeurs: ValeursAnnonce = {
    titre: texte(form, "titre"),
    description: texte(form, "description"),
    prix: texte(form, "prix"),
    devise: texte(form, "devise"),
    categorie: texte(form, "categorie"),
    etat: texte(form, "etat"),
    departement: texte(form, "departement"),
    commune: texte(form, "commune"),
    quartier: texte(form, "quartier"),
    a_debattre: form.get("a_debattre") === "on",
    gratuit: form.get("gratuit") === "on",
  };
  const photos = form.getAll("photos").map(String);

  const resultat = schemaAnnonce.safeParse(valeurs);
  const erreurs: NonNullable<EtatAnnonce>["erreurs"] = resultat.success ? {} : erreursParChamp(resultat.error, t);
  // Les photos doivent se trouver dans le dossier de l'utilisateur
  if (photos.length > MAX_PHOTOS || photos.some((p) => !p.startsWith(`${utilisateurId}/`)))
    erreurs.photos = remplir(t.publish.errors.photos, { max: MAX_PHOTOS });

  const donnees = resultat.success ? { ...resultat.data, photos } : null;
  return { valeurs, photos, erreurs, donnees };
}

export async function publierAnnonce(_: EtatAnnonce, form: FormData): Promise<EtatAnnonce> {
  const utilisateur = await exigerConnexion("/mete-anons");
  const { t, lien } = await contexteAction();
  const { valeurs, photos, erreurs, donnees } = lireFormulaire(form, utilisateur.id, t);
  if (!donnees || Object.keys(erreurs).length) return { erreurs, valeurs, photos };

  const supabase = await supabaseServeur();
  const { data, error } = await supabase
    .from("annonces")
    .insert({ ...donnees, vendeur_id: utilisateur.id })
    .select("id")
    .single();

  if (error || !data) {
    // Limite atteinte : on relit les limites réglées en base pour le message
    const estLimite = error?.code === "MP009" || error?.code === "MP010" || error?.code === "MP014";
    const limite = estLimite ? messageLimite(error?.code, await lireQuota(supabase), t.limits) : null;
    return {
      erreurs: {
        general:
          limite ?? messageCoordonnee(error, t.contactDetails) ?? t.publish.errors.publishFailed,
      },
      valeurs,
      photos,
    };
  }

  updateTag(TAG_ANNONCES);
  redirect(lien(cheminAnnonce({ id: data.id, titre: donnees.titre })));
}

// Liée à l'id de l'annonce côté serveur : modifierAnnonce.bind(null, id)
export async function modifierAnnonce(
  id: string,
  _: EtatAnnonce,
  form: FormData,
): Promise<EtatAnnonce> {
  const utilisateur = await exigerConnexion(`/anons-mwen/${id}/modifye`);
  const { t, lien } = await contexteAction();
  const { valeurs, photos, erreurs, donnees } = lireFormulaire(form, utilisateur.id, t);
  if (!donnees || Object.keys(erreurs).length) return { erreurs, valeurs, photos };

  const supabase = await supabaseServeur();
  // Photos actuelles (et preuve que l'annonce appartient bien à cet utilisateur)
  const { data: avant } = await supabase
    .from("annonces")
    .select("photos,statut")
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id)
    .maybeSingle();

  if (!avant) {
    return { erreurs: { general: t.publish.errors.notYours }, valeurs, photos };
  }

  const { error } = await supabase
    .from("annonces")
    .update(donnees)
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id);

  if (error) {
    return {
      erreurs: {
        general:
          messageLimite(error.code, null, t.limits) ??
          messageCoordonnee(error, t.contactDetails) ??
          t.publish.errors.saveFailed,
      },
      valeurs,
      photos,
    };
  }

  // Les photos retirées ne servent plus : on les efface (grande + miniature)
  const retirees = (avant.photos as string[]).filter((p) => !photos.includes(p));
  if (retirees.length) {
    await supabase.storage.from("foto").remove(retirees.flatMap(fichiersPhoto));
  }

  updateTag(TAG_ANNONCES);
  // Une annonce vendue n'a pas de fiche publique : retour à la liste
  redirect(lien(avant.statut === "aktif" ? cheminAnnonce({ id, titre: donnees.titre }) : "/anons-mwen"));
}
