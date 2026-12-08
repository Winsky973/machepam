// Limites anti-spam (migrations limites_publication et reglages). La base les
// applique et en garde les valeurs (table reglages, modifiable sans
// déploiement) ; ici, seulement les messages, avec les chiffres reçus de
// mon_quota().

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";

export type Quota = { actives: number; publiees_24h: number; max_actives: number; max_par_jour: number };

// Code renvoyé par la base → message pour le vendeur. Sans quota (lecture
// impossible), le message reste juste, sans chiffre.
export function messageLimite(code: string | undefined, quota: Quota | null, t: Messages["limits"]) {
  if (code === "MP009") return quota ? remplir(t.activeWithQuota, { max: quota.max_actives }) : t.active;
  if (code === "MP010") return quota ? remplir(t.dailyWithQuota, { max: quota.max_par_jour }) : t.daily;
  if (code === "MP014") return t.banned;
  return null;
}

// Limite déjà atteinte avant même de remplir le formulaire
export function limiteAtteinte(quota: Quota | null, t: Messages["limits"]) {
  if (!quota) return null;
  if (quota.actives >= quota.max_actives) return messageLimite("MP009", quota, t);
  if (quota.publiees_24h >= quota.max_par_jour) return messageLimite("MP010", quota, t);
  return null;
}

// Compteurs et limites du vendeur connecté (client avec sa session) ; null si la lecture échoue
export async function lireQuota(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("mon_quota").maybeSingle<Quota>();
  return data;
}
