import { z } from "zod";

// Signalement d'une annonce (migration 20261208140000_signalements) : les
// motifs sont ceux de la contrainte signalements_motif_valide, dans l'ordre
// de la maquette.
// Libellés : report.reasons.<motif> du dictionnaire.
export const MOTIFS_SIGNALEMENT = ["eskwokri", "atik-entedi", "double", "move-kategori", "lot"] as const;

export const LONGUEUR_COMMENTAIRE = 500;

export const schemaSignalement = z.object({
  motif: z.enum(MOTIFS_SIGNALEMENT, { error: "reason" }),
  // Champ vide : pas de commentaire
  commentaire: z
    .string()
    .trim()
    .max(LONGUEUR_COMMENTAIRE, { error: "commentLength" })
    .transform((s) => s || null),
});

// Retour après l'envoi (?siyale=…) : message dans report.notices du dictionnaire
