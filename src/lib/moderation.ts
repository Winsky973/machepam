// Modération (migration 20261208150000_moderation) : types des lectures
// file_moderation() et compteurs_moderation(), décisions et textes.

import type { Devise } from "./format";

export type CasModeration = {
  annonce_id: string;
  titre: string;
  description: string | null;
  prix: number;
  devise: Devise;
  gratuit: boolean;
  statut: "aktif" | "kache";
  photo: string | null;
  vendeur_id: string;
  vendeur_nom: string | null;
  vendeur_depuis: string | null;
  vendeur_annonces: number;
  signalements: number;
  premier: string;
};

export type Compteurs = {
  en_attente: number;
  kache_otomatik: number;
  tan_mwayen_minit: number | null;
  bani_semen: number;
};

export const DECISIONS = ["remete", "kenbe-kache", "bani"] as const;
export type Decision = (typeof DECISIONS)[number];

export function estDecision(valeur: unknown): valeur is Decision {
  return typeof valeur === "string" && (DECISIONS as readonly string[]).includes(valeur);
}

// Retour d'une décision (?fet=…) → message
export const AVIS_MODERATION: Record<string, string> = {
  remete: "Anons lan tounen sou sit la.",
  "kenbe-kache": "Anons lan rete kache.",
  bani: "Vandè a bani. Tout anons li yo kache.",
  ere: "Sa pa t mache. Rechaje paj la epi eseye ankò.",
  "pa-posib": "Ou pa ka fè sa pou anons sa a (vandè a bani deja, oswa se yon moderatè).",
};

// Durée écoulée, courte : « 20 min », « 3 è », « 2 jou »
export function duree(minutes: number) {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} è`;
  return `${Math.round(minutes / (60 * 24))} jou`;
}

export function depuis(iso: string, maintenant: number) {
  return `depi ${duree((maintenant - new Date(iso).getTime()) / 60_000)}`;
}
