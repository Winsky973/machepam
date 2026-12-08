// Modération (migration 20261208150000_moderation) : types des lectures
// file_moderation() et compteurs_moderation(), décisions et textes.

import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";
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

// Retour d'une décision (?fet=…) : message dans moderation.notices du dictionnaire

// Durée écoulée, courte : « 20 min », « 3 è », « 2 jou »
export function duree(minutes: number, t: Messages["duration"]) {
  if (minutes < 60) return remplir(t.minutes, { n: Math.max(1, Math.round(minutes)) });
  if (minutes < 60 * 24) return remplir(t.hours, { n: Math.round(minutes / 60) });
  return remplir(t.days, { n: Math.round(minutes / (60 * 24)) });
}

export function depuis(iso: string, maintenant: number, t: Messages["duration"]) {
  return remplir(t.since, { duree: duree((maintenant - new Date(iso).getTime()) / 60_000, t) });
}
