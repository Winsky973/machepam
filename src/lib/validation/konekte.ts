import { z } from "zod";

// Connexion par code email : schémas partagés par le formulaire et le serveur.

export const schemaEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Imèl sa a pa bon. Egzanp : non@gmail.com" }));

// Code à 6 chiffres reçu par email. Les espaces collés avec le code sont ignorés.
export const schemaCode = z
  .string()
  .transform((s) => s.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, { error: "Mete 6 chif kòd la." }));

export const LONGUEUR_CODE = 6;

// Délai imposé par Supabase entre deux envois à la même adresse
export const DELAI_RENVOI_S = 60;
