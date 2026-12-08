// Cycle de vie d'une annonce (migration 20261208040000_cycle_de_vie.sql).

import { io } from "next/cache";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";

export const STATUTS = ["poko-pibliye", "ap-verifye", "aktif", "vann", "ekspire", "kache"] as const;
export type Statut = (typeof STATUTS)[number];

// Statut affiché au vendeur dans Anons mwen : une annonce « kache » sans
// signalement en attente a été masquée par une décision de la modération
// (kenbe-kache, bannissement), plus en attente de revue.
export type StatutAffiche = Statut | "kache-ekip";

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

export function libelleRappel(jours: number, t: Messages["expiry"]) {
  return jours <= 1 ? t.reminderSoon : remplir(t.reminderDays, { jours });
}

// Heure de la requête (jamais celle du prérendu) : io() d'abord, comme getUtilisateur()
export async function heureDeLaRequete() {
  await io();
  return Date.now();
}

// Ligne d'information sous une annonce, dans Anons mwen
export function texteExpiration(expireLe: string, maintenant: number, t: Messages["expiry"]) {
  const ecart = new Date(expireLe).getTime() - maintenant;
  if (ecart > 0) return remplir(t.inDays, { jours: Math.ceil(ecart / JOUR_MS) });
  const jours = Math.floor(-ecart / JOUR_MS);
  if (jours === 0) return t.today;
  return jours === 1 ? t.yesterday : remplir(t.daysAgo, { jours });
}

// Onglets d'Anons mwen : statut tel que le vendeur le voit (une annonce
// « aktif » dont la date est passée est déjà expirée pour lui). Libellés dans
// le dictionnaire (myListings.tabs).
export const ONGLETS = [
  { id: "tout", statuts: null },
  { id: "aktif", statuts: ["aktif"] },
  { id: "ekspire", statuts: ["ekspire"] },
  { id: "vann", statuts: ["vann"] },
  // « kache-ekip » (décision prise) n'est que dans « Tout »
  { id: "verifye", statuts: ["ap-verifye", "kache"] },
] as const satisfies readonly { id: string; statuts: readonly StatutAffiche[] | null }[];

export type Onglet = (typeof ONGLETS)[number]["id"];

export function lireOnglet(valeur: unknown): Onglet {
  return ONGLETS.find((o) => o.id === valeur)?.id ?? "tout";
}

export function dansOnglet(onglet: Onglet, statut: StatutAffiche) {
  const statuts = ONGLETS.find((o) => o.id === onglet)?.statuts;
  return !statuts || (statuts as readonly StatutAffiche[]).includes(statut);
}
