"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { CATEGORIES, DEPARTEMENTS } from "@/lib/haiti";
import { cheminMiniature } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";

export type ValeursAnnonce = {
  titre: string;
  description: string;
  prix: string;
  devise: string;
  categorie: string;
  departement: string;
  commune: string;
};

export type EtatAnnonce = {
  erreurs: Partial<Record<keyof ValeursAnnonce | "photos" | "general", string>>;
  valeurs: ValeursAnnonce;
  photos: string[];
} | null;

// Lit et valide le formulaire (commun à la publication et à la modification).
function lireFormulaire(form: FormData, utilisateurId: string) {
  const valeurs: ValeursAnnonce = {
    titre: String(form.get("titre") ?? "").trim(),
    description: String(form.get("description") ?? "").trim(),
    prix: String(form.get("prix") ?? "").trim(),
    devise: String(form.get("devise") ?? "HTG"),
    categorie: String(form.get("categorie") ?? ""),
    departement: String(form.get("departement") ?? ""),
    commune: String(form.get("commune") ?? "").trim(),
  };
  const photos = form.getAll("photos").map(String);
  const prix = Number(valeurs.prix.replace(/[\s  ]/g, "").replace(",", "."));

  const erreurs: NonNullable<EtatAnnonce>["erreurs"] = {};
  if (valeurs.titre.length < 5 || valeurs.titre.length > 100)
    erreurs.titre = "Tit la dwe gen ant 5 ak 100 karaktè.";
  if (valeurs.description.length > 3000)
    erreurs.description = "Deskripsyon an twò long (3000 karaktè maksimòm).";
  if (!valeurs.prix || !Number.isFinite(prix) || prix < 0 || prix > 1e12)
    erreurs.prix = "Mete yon pri ki valab, an chif sèlman. Egzanp : 185000";
  if (valeurs.devise !== "HTG" && valeurs.devise !== "USD") erreurs.devise = "Chwazi HTG oswa $ US.";
  if (!CATEGORIES.some((c) => c.slug === valeurs.categorie)) erreurs.categorie = "Chwazi yon kategori.";
  if (!DEPARTEMENTS.some((d) => d.slug === valeurs.departement))
    erreurs.departement = "Chwazi yon depatman.";
  if (valeurs.commune.length < 2 || valeurs.commune.length > 60)
    erreurs.commune = "Ekri komin nan oswa katye a.";
  // Les photos doivent se trouver dans le dossier de l'utilisateur
  if (photos.length > 5 || photos.some((p) => !p.startsWith(`${utilisateurId}/`)))
    erreurs.photos = "Foto yo pa valab. Retire yo epi mete yo ankò (5 maksimòm).";

  const donnees = {
    titre: valeurs.titre,
    description: valeurs.description,
    prix,
    devise: valeurs.devise,
    categorie: valeurs.categorie,
    departement: valeurs.departement,
    commune: valeurs.commune,
    photos,
  };
  return { valeurs, photos, erreurs, donnees };
}

export async function publierAnnonce(_: EtatAnnonce, form: FormData): Promise<EtatAnnonce> {
  const utilisateur = await exigerConnexion("/mete-anons");
  const { valeurs, photos, erreurs, donnees } = lireFormulaire(form, utilisateur.id);
  if (Object.keys(erreurs).length) return { erreurs, valeurs, photos };

  const supabase = await supabaseServeur();
  const { data, error } = await supabase
    .from("annonces")
    .insert({ ...donnees, vendeur_id: utilisateur.id })
    .select("id")
    .single();

  if (error || !data) {
    return {
      erreurs: { general: "Nou pa rive pibliye anons lan. Verifye koneksyon ou epi eseye ankò." },
      valeurs,
      photos,
    };
  }

  updateTag(TAG_ANNONCES);
  redirect(`/anons/${data.id}`);
}

// Liée à l'id de l'annonce côté serveur : modifierAnnonce.bind(null, id)
export async function modifierAnnonce(
  id: string,
  _: EtatAnnonce,
  form: FormData,
): Promise<EtatAnnonce> {
  const utilisateur = await exigerConnexion(`/anons-mwen/${id}/modifye`);
  const { valeurs, photos, erreurs, donnees } = lireFormulaire(form, utilisateur.id);
  if (Object.keys(erreurs).length) return { erreurs, valeurs, photos };

  const supabase = await supabaseServeur();
  // Photos actuelles (et preuve que l'annonce appartient bien à cet utilisateur)
  const { data: avant } = await supabase
    .from("annonces")
    .select("photos,statut")
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id)
    .maybeSingle();

  if (!avant) {
    return { erreurs: { general: "Anons sa a pa egziste ankò oswa li pa pou ou." }, valeurs, photos };
  }

  const { error } = await supabase
    .from("annonces")
    .update(donnees)
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id);

  if (error) {
    return {
      erreurs: { general: "Nou pa rive anrejistre chanjman yo. Verifye koneksyon ou epi eseye ankò." },
      valeurs,
      photos,
    };
  }

  // Les photos retirées ne servent plus : on les efface (grande + miniature)
  const retirees = (avant.photos as string[]).filter((p) => !photos.includes(p));
  if (retirees.length) {
    await supabase.storage.from("foto").remove(retirees.flatMap((p) => [p, cheminMiniature(p)]));
  }

  updateTag(TAG_ANNONCES);
  // Une annonce vendue n'a pas de fiche publique : retour à la liste
  redirect(avant.statut === "aktif" ? `/anons/${id}` : "/anons-mwen");
}
