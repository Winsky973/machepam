"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TAG_ANNONCES } from "@/lib/annonces";
import { cheminSur, exigerConnexion } from "@/lib/auth";
import { normaliserWhatsApp } from "@/lib/format";
import { supabaseServeur } from "@/lib/supabase/server";

export type EtatProfil = {
  erreurs?: { nom?: string; whatsapp?: string; general?: string };
  valeurs?: { nom: string; whatsapp: string };
  ok?: boolean;
} | null;

export async function enregistrerProfil(_: EtatProfil, form: FormData): Promise<EtatProfil> {
  const utilisateur = await exigerConnexion("/pwofil");
  const nom = String(form.get("nom") ?? "").trim();
  const saisieWhatsApp = String(form.get("whatsapp") ?? "").trim();
  const next = String(form.get("next") ?? "");
  const whatsapp = normaliserWhatsApp(saisieWhatsApp);

  const erreurs: NonNullable<EtatProfil>["erreurs"] = {};
  if (nom.length < 2 || nom.length > 60) erreurs.nom = "Mete yon non ant 2 ak 60 karaktè.";
  if (!whatsapp)
    erreurs.whatsapp = "Nimewo sa a pa bon. Egzanp : 3712 3456 oswa +509 3712 3456.";
  if (Object.keys(erreurs).length) {
    return { erreurs, valeurs: { nom, whatsapp: saisieWhatsApp } };
  }

  const supabase = await supabaseServeur();
  const { error } = await supabase
    .from("profils")
    .update({ nom, whatsapp })
    .eq("id", utilisateur.id);

  if (error) {
    return {
      erreurs: { general: "Nou pa rive anrejistre pwofil la. Eseye ankò." },
      valeurs: { nom, whatsapp: saisieWhatsApp },
    };
  }

  // Le nom et le WhatsApp apparaissent sur les fiches d'annonce
  updateTag(TAG_ANNONCES);
  if (next) redirect(cheminSur(next));
  return { ok: true, valeurs: { nom, whatsapp: saisieWhatsApp } };
}
