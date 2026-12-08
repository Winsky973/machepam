import { io } from "next/cache";
import { redirect } from "next/navigation";
import { contexteAction } from "./i18n";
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

// retour : chemin sans préfixe de langue (« /anons-mwen ») ; la page de connexion
// s'ouvre dans la langue de la requête et y renverra ensuite.
export async function exigerConnexion(retour: string): Promise<Utilisateur> {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) {
    const { lien } = await contexteAction();
    redirect(`${lien("/konekte")}?next=${encodeURIComponent(retour)}`);
  }
  return utilisateur;
}

// Profil du compte connecté : son nom (public) et son numéro WhatsApp, lu dans
// contacts_vendeur où la RLS ne le montre qu'à son propriétaire.
export async function getProfil(id: string): Promise<Profil | null> {
  const supabase = await supabaseServeur();
  const [{ data: profil }, { data: contact }] = await Promise.all([
    supabase.from("profils").select("id,nom").eq("id", id).maybeSingle(),
    supabase.from("contacts_vendeur").select("whatsapp").eq("utilisateur_id", id).maybeSingle(),
  ]);
  return profil ? { ...profil, whatsapp: contact?.whatsapp ?? null } : null;
}

// N'accepte qu'un chemin interne (évite les redirections vers un autre site).
export function cheminSur(chemin: string | null | undefined, defaut = "/") {
  return chemin && chemin.startsWith("/") && !chemin.startsWith("//") ? chemin : defaut;
}
