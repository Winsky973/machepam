"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { cheminSur, exigerConnexion } from "@/lib/auth";
import { normaliserWhatsApp } from "@/lib/format";
import { contexteAction } from "@/lib/i18n";
import { remplir } from "@/messages/remplir";
import { supabaseServeur } from "@/lib/supabase/server";
import { confirmationValide } from "@/lib/validation/compte";

export type EtatProfil = {
  erreurs?: { nom?: string; whatsapp?: string; general?: string };
  valeurs?: { nom: string; whatsapp: string };
  ok?: boolean;
} | null;

type Supabase = Awaited<ReturnType<typeof supabaseServeur>>;

// Le numéro vit dans contacts_vendeur (lisible par son seul propriétaire).
// Pas d'upsert : il réécrirait aussi utilisateur_id, que le compte n'a pas le
// droit de modifier. On met à jour, et on crée la ligne si elle n'existe pas.
async function enregistrerWhatsApp(supabase: Supabase, id: string, whatsapp: string) {
  const { data, error } = await supabase
    .from("contacts_vendeur")
    .update({ whatsapp })
    .eq("utilisateur_id", id)
    .select("utilisateur_id");
  if (error) return error;
  if (data.length) return null;
  const { error: erreurCreation } = await supabase
    .from("contacts_vendeur")
    .insert({ utilisateur_id: id, whatsapp });
  return erreurCreation;
}

export async function enregistrerProfil(_: EtatProfil, form: FormData): Promise<EtatProfil> {
  const utilisateur = await exigerConnexion("/pwofil");
  const nom = String(form.get("nom") ?? "").trim();
  const saisieWhatsApp = String(form.get("whatsapp") ?? "").trim();
  const next = String(form.get("next") ?? "");
  const whatsapp = normaliserWhatsApp(saisieWhatsApp);

  const { t: tout, lien } = await contexteAction();
  const t = tout.profile.errors;
  const erreurs: NonNullable<EtatProfil>["erreurs"] = {};
  if (nom.length < 2 || nom.length > 60) erreurs.nom = t.name;
  if (!whatsapp)
    erreurs.whatsapp = t.whatsapp;
  if (!whatsapp || Object.keys(erreurs).length) {
    return { erreurs, valeurs: { nom, whatsapp: saisieWhatsApp } };
  }

  const supabase = await supabaseServeur();
  const { error: erreurNom } = await supabase.from("profils").update({ nom }).eq("id", utilisateur.id);
  const erreurContact = erreurNom ? null : await enregistrerWhatsApp(supabase, utilisateur.id, whatsapp);

  if (erreurNom || erreurContact) {
    return {
      erreurs: { general: t.saveFailed },
      valeurs: { nom, whatsapp: saisieWhatsApp },
    };
  }

  // Le nom du vendeur apparaît sur les fiches d'annonce
  updateTag(TAG_ANNONCES);
  if (next) redirect(lien(cheminSur(next)));
  return { ok: true, valeurs: { nom, whatsapp: saisieWhatsApp } };
}

// ---------- Suppression du compte ----------

export type EtatSuppression = { message: string } | null;

// 1. photos (API Storage, session de l'utilisateur) ; 2. compte et données
// (fonction SQL supprimer_mon_compte, en cascade) ; 3. déconnexion.
// Si les photos ne partent pas, on s'arrête : rien n'est supprimé à moitié.
export async function supprimerCompte(_: EtatSuppression, form: FormData): Promise<EtatSuppression> {
  const utilisateur = await exigerConnexion("/pwofil");
  const { t: tout, lien } = await contexteAction();
  const t = tout.profile.deleteAccount;
  if (!confirmationValide(String(form.get("konfimasyon") ?? ""), t.confirmWord)) {
    return { message: remplir(t.confirmError, { mot: t.confirmWord }) };
  }

  const supabase = await supabaseServeur();
  const stockage = supabase.storage.from("foto");
  const echec = { message: t.failed };

  // Les photos sont rangées à plat dans foto/<id>/ ; on vide le dossier par lots
  for (;;) {
    const { data: fichiers, error } = await stockage.list(utilisateur.id, { limit: 100 });
    if (error) return echec;
    if (!fichiers.length) break;
    const { data: supprimes, error: erreurSuppression } = await stockage.remove(
      fichiers.map((f) => `${utilisateur.id}/${f.name}`),
    );
    // Tout le lot doit partir, sinon on boucle sur les mêmes fichiers
    if (erreurSuppression || supprimes.length < fichiers.length) return echec;
  }

  const { error } = await supabase.rpc("supprimer_mon_compte");
  if (error) return echec;

  // Le compte n'existe plus : on efface seulement la session de ce navigateur
  await supabase.auth.signOut({ scope: "local" });
  updateTag(TAG_ANNONCES);
  redirect(lien("/"));
}
