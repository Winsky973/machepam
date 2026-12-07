// Limites anti-spam (migration 20261208050000_limites_publication.sql).
// La base les applique ; ici, seulement les messages et l'aperçu avant de publier.

export const MAX_ACTIVES = 10;
export const MAX_PAR_JOUR = 5;

export type Quota = { actives: number; publiees_24h: number };

// Codes renvoyés par la base → message pour le vendeur
const MESSAGES: Record<string, string> = {
  MP009: `Ou gen ${MAX_ACTIVES} anons aktif deja. Make youn vann oswa efase youn pou w ka mete yon lòt.`,
  MP010: `Ou deja pibliye ${MAX_PAR_JOUR} anons nan 24 èdtan. Tann demen pou w mete yon lòt.`,
};

export function messageLimite(code: string | undefined) {
  return code ? (MESSAGES[code] ?? null) : null;
}

// Limite déjà atteinte avant même de remplir le formulaire
export function limiteAtteinte(quota: Quota | null) {
  if (!quota) return null;
  if (quota.actives >= MAX_ACTIVES) return messageLimite("MP009");
  if (quota.publiees_24h >= MAX_PAR_JOUR) return messageLimite("MP010");
  return null;
}
