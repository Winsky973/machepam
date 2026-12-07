// Cycle de vie d'une annonce (migration 20261208040000_cycle_de_vie.sql).

import { io } from "next/cache";

export const STATUTS = ["poko-pibliye", "ap-verifye", "aktif", "vann", "ekspire", "kache"] as const;
export type Statut = (typeof STATUTS)[number];

// Fenêtre du rappel et du renouvellement, comme renouveler_annonce() en base
export const JOURS_RAPPEL = 3;

const JOUR_MS = 24 * 60 * 60 * 1000;

// Rappel affiché dans Anons mwen pour une annonce active qui expire bientôt,
// et possibilité de la renouveler (aussi une fois expirée).
export function suiviExpiration(annonce: { statut: Statut; expire_le: string }, maintenant: number) {
  const restant = new Date(annonce.expire_le).getTime() - maintenant;
  const expiree = annonce.statut === "ekspire" || (annonce.statut === "aktif" && restant <= 0);
  const bientot = annonce.statut === "aktif" && restant > 0 && restant < JOURS_RAPPEL * JOUR_MS;
  return {
    expiree,
    // Jours entamés : 2 j 3 h restants → « 3 jou »
    joursRestants: bientot ? Math.ceil(restant / JOUR_MS) : null,
    renouvelable: expiree || bientot,
  };
}

export function libelleRappel(jours: number) {
  return jours <= 1 ? "Ekspire jodi a oswa demen" : `Ekspire nan ${jours} jou`;
}

// Heure de la requête (jamais celle du prérendu) : io() d'abord, comme getUtilisateur()
export async function heureDeLaRequete() {
  await io();
  return Date.now();
}
