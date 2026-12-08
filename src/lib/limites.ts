// Limites anti-spam (migrations limites_publication et reglages). La base les
// applique et en garde les valeurs (table reglages, modifiable sans
// déploiement) ; ici, seulement les messages, avec les chiffres reçus de
// mon_quota().

import type { SupabaseClient } from "@supabase/supabase-js";

export type Quota = { actives: number; publiees_24h: number; max_actives: number; max_par_jour: number };

// Code renvoyé par la base → message pour le vendeur. Sans quota (lecture
// impossible), le message reste juste, sans chiffre.
export function messageLimite(code: string | undefined, quota: Quota | null) {
  if (code === "MP009") {
    const combien = quota ? `${quota.max_actives} anons aktif` : "kantite anons aktif ou gen dwa a";
    return `Ou gen ${combien} deja. Make youn vann oswa efase youn pou w ka mete yon lòt.`;
  }
  if (code === "MP014") {
    return "Ekip MachePam bloke kont ou. Ou pa ka pibliye ni chanje anons ankò.";
  }
  if (code === "MP010") {
    const combien = quota ? `${quota.max_par_jour} anons` : "tout anons ou gen dwa";
    return `Ou deja pibliye ${combien} nan 24 èdtan. Tann demen pou w mete yon lòt.`;
  }
  return null;
}

// Limite déjà atteinte avant même de remplir le formulaire
export function limiteAtteinte(quota: Quota | null) {
  if (!quota) return null;
  if (quota.actives >= quota.max_actives) return messageLimite("MP009", quota);
  if (quota.publiees_24h >= quota.max_par_jour) return messageLimite("MP010", quota);
  return null;
}

// Compteurs et limites du vendeur connecté (client avec sa session) ; null si la lecture échoue
export async function lireQuota(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("mon_quota").maybeSingle<Quota>();
  return data;
}
