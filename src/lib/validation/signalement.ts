import { z } from "zod";

// Signalement d'une annonce (migration 20261208140000_signalements) : les
// motifs sont ceux de la contrainte signalements_motif_valide, dans l'ordre
// de la maquette.
export const MOTIFS_SIGNALEMENT = [
  { slug: "eskwokri", libelle: "Se yon eskwokri" },
  { slug: "atik-entedi", libelle: "Atik entèdi" },
  { slug: "double", libelle: "Anons double" },
  { slug: "move-kategori", libelle: "Move kategori" },
  { slug: "lot", libelle: "Lòt rezon" },
] as const;

export const LONGUEUR_COMMENTAIRE = 500;

const slugs = MOTIFS_SIGNALEMENT.map((m) => m.slug) as [string, ...string[]];

export const schemaSignalement = z.object({
  motif: z.enum(slugs, { error: "Chwazi yon rezon." }),
  // Champ vide : pas de commentaire
  commentaire: z
    .string()
    .trim()
    .max(LONGUEUR_COMMENTAIRE, { error: `${LONGUEUR_COMMENTAIRE} karaktè pou pi plis.` })
    .transform((s) => s || null),
});

// Retour après l'envoi (?siyale=…) → message affiché
export const AVIS_SIGNALEMENT: Record<string, string> = {
  ok: "Mèsi. Ekip MachePam ap gade anons lan.",
  limit: "Ou siyale twòp anons jodi a. Eseye ankò demen.",
  ere: "Nou pa t rive voye siyalman an. Eseye ankò.",
};
