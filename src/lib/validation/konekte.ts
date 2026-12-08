import { z } from "zod";

// Connexion par code email : schémas partagés par le formulaire et le serveur.
// Erreurs : codes validation.email et validation.code du dictionnaire.

export const schemaEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "email" }));

// Code à 6 chiffres reçu par email. Les espaces collés avec le code sont ignorés.
export const schemaCode = z
  .string()
  .transform((s) => s.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, { error: "code" }));

export const LONGUEUR_CODE = 6;

// Délai imposé par Supabase entre deux envois à la même adresse
export const DELAI_RENVOI_S = 60;
