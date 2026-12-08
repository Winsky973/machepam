import { z } from "zod";
import { CATEGORIES, DEPARTEMENTS, ETATS, type Etat, trouverCategorie } from "@/lib/haiti";
import type { Messages } from "@/messages/ht";
import { trouverCoordonnee } from "./coordonnees";

// Formulaire d'annonce : schéma partagé par le formulaire et le serveur.
// Les erreurs sont des codes (clés de validation.* ou contactDetails.* du
// dictionnaire), traduits par erreursParChamp : un seul schéma pour toutes les langues.
// Les photos se vérifient à part (elles dépendent du compte connecté).

export const MAX_PHOTOS = 8;

// Une case cochée arrive en "on" dans le FormData ; décochée, elle est absente.
const caseACocher = z.unknown().optional().transform((v) => v === "on" || v === "true" || v === true);

const texte = z.unknown().optional().transform((v) => (typeof v === "string" ? v.trim() : ""));

const slugs = <T extends { slug: string }>(liste: readonly T[]) => new Set(liste.map((e) => e.slug));
const SLUGS_CATEGORIES = slugs(CATEGORIES);
const SLUGS_DEPARTEMENTS = slugs(DEPARTEMENTS);
const SLUGS_ETATS = slugs(ETATS);

// Prix en nombre entier (PRD EF-13) : "185000", "185 000", "185.000" ou
// "185,000" → 185000. Null si ce n'est pas un prix valable (centimes, texte…).
export function lirePrix(saisie: string) {
  const sansEspaces = saisie.replace(/[\s\u00a0\u202f]/g, "");
  // Points ou virgules acceptés seulement comme séparateurs de milliers
  const nettoye = /^\d{1,3}([.,]\d{3})+$/.test(sansEspaces) ? sansEspaces.replace(/[.,]/g, "") : sansEspaces;
  if (!/^\d+$/.test(nettoye)) return null;
  const prix = Number(nettoye);
  return prix <= 1e12 ? prix : null;
}

// L'état est demandé pour un objet, pas pour un terrain, un logement ou un service
export function avecEtat(categorie: string) {
  return !trouverCategorie(categorie)?.sansEtat;
}

export const schemaAnnonce = z
  .object({
    titre: texte.pipe(
      z.string().min(5, { error: "titleLength" }).max(100, { error: "titleLength" }),
    ),
    description: texte.pipe(z.string().max(3000, { error: "descriptionLength" })),
    categorie: texte.pipe(z.string().refine((s) => SLUGS_CATEGORIES.has(s), { error: "category" })),
    etat: texte,
    gratuit: caseACocher,
    prix: texte,
    devise: texte.pipe(z.enum(["HTG", "USD"], { error: "currency" })),
    a_debattre: caseACocher,
    departement: texte.pipe(z.string().refine((s) => SLUGS_DEPARTEMENTS.has(s), { error: "department" })),
    commune: texte.pipe(z.string().min(2, { error: "commune" }).max(60, { error: "commune" })),
    quartier: texte.pipe(
      z
        .string()
        .max(60, { error: "neighborhoodLength" })
        .refine((s) => s.length !== 1, { error: "neighborhoodShort" }),
    ),
  })
  // Contrôles entre champs, faits même si un autre champ est déjà en erreur :
  // toutes les erreurs s'affichent d'un coup.
  .superRefine(
    (v, ctx) => {
      // Un don n'a pas de prix : ce qui a pu être saisi est ignoré
      if (!v.gratuit && lirePrix(v.prix) === null) {
        ctx.addIssue({ code: "custom", path: ["prix"], message: "price" });
      }
      if (avecEtat(v.categorie) && !SLUGS_ETATS.has(v.etat)) {
        ctx.addIssue({ code: "custom", path: ["etat"], message: "condition" });
      }
      // Ni numéro, ni email, ni adresse : le contact passe par le bouton WhatsApp
      for (const champ of ["titre", "description", "quartier"] as const) {
        const motif = trouverCoordonnee(v[champ]);
        if (motif) ctx.addIssue({ code: "custom", path: [champ], message: motif });
      }
    },
    { when: () => true },
  )
  .transform((v) => {
    const etat = avecEtat(v.categorie);
    return {
      titre: v.titre,
      description: v.description,
      categorie: v.categorie,
      etat: etat ? (v.etat as Etat) : null,
      gratuit: v.gratuit,
      prix: v.gratuit ? 0 : (lirePrix(v.prix) ?? 0),
      devise: v.devise,
      a_debattre: v.gratuit ? false : v.a_debattre,
      departement: v.departement,
      commune: v.commune,
      quartier: v.quartier || null,
    };
  });

export type DonneesAnnonce = z.output<typeof schemaAnnonce>;
export type ChampAnnonce = keyof z.input<typeof schemaAnnonce>;

// Premier message d'erreur de chaque champ, traduit, pour l'afficher sous le champ
export function erreursParChamp(erreur: z.ZodError, t: Messages) {
  const textes: Record<string, string> = { ...t.validation, ...t.contactDetails };
  const erreurs: Partial<Record<ChampAnnonce, string>> = {};
  for (const issue of erreur.issues) {
    const champ = issue.path[0] as ChampAnnonce | undefined;
    if (champ && !erreurs[champ]) erreurs[champ] = textes[issue.message] ?? issue.message;
  }
  return erreurs;
}
