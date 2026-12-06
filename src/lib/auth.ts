import { io } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServeur } from "./supabase/server";

export type Utilisateur = { id: string; email: string | null };
export type Profil = { id: string; nom: string; whatsapp: string | null };

// Lit la session (cookies) : à appeler derrière un <Suspense> ou dans une Server Action.
export async function getUtilisateur(): Promise<Utilisateur | null> {
  // getClaims() compare l'expiration du jeton à l'heure actuelle (Date.now) :
  // on signale à Next.js que ce calcul se fait à la requête, pas au prérendu.
  await io();
  const supabase = await supabaseServeur();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
}

export async function exigerConnexion(retour: string): Promise<Utilisateur> {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) redirect(`/konekte?next=${encodeURIComponent(retour)}`);
  return utilisateur;
}

export async function getProfil(id: string): Promise<Profil | null> {
  const supabase = await supabaseServeur();
  const { data } = await supabase
    .from("profils")
    .select("id,nom,whatsapp")
    .eq("id", id)
    .maybeSingle();
  return data;
}

// N'accepte qu'un chemin interne (évite les redirections vers un autre site).
export function cheminSur(chemin: string | null | undefined, defaut = "/") {
  return chemin && chemin.startsWith("/") && !chemin.startsWith("//") ? chemin : defaut;
}
