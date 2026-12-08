import { ht, type Messages } from "@/messages/ht";

// Langues de l'interface. Le kreyòl est la langue par défaut ; le français et
// l'anglais arrivent à l'étape suivante (même forme de dictionnaire : Messages).
export type Langue = "ht";

const DICTIONNAIRES: Record<Langue, Messages> = { ht };

// Textes d'une langue, côté serveur seulement : jamais depuis un composant client
// (voir src/messages/ht.ts)
export function messages(langue: Langue = "ht"): Messages {
  return DICTIONNAIRES[langue];
}

export type { Messages };
