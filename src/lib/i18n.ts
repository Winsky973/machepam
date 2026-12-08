import { headers } from "next/headers";
import { langue as langueDeLAdresse } from "next/root-params";
import { en } from "@/messages/en";
import { fr } from "@/messages/fr";
import { ht, type Messages } from "@/messages/ht";
import { estLangue, LANGUE_DEFAUT, lienLangue, type Langue } from "./langues";

// Dictionnaires lus côté serveur seulement, jamais depuis un composant client
// (voir src/messages/ht.ts) : aucun octet de JS en plus.
const DICTIONNAIRES: Record<Langue, Messages> = { ht, fr, en };

export function messages(langue: Langue): Messages {
  return DICTIONNAIRES[langue];
}

function contexteDe(langue: Langue) {
  return {
    langue,
    t: messages(langue),
    // Chemin interne → adresse dans la langue de la page (« /favori » → « /fr/favori »)
    lien: (chemin: string) => lienLangue(langue, chemin),
  };
}

export type Contexte = ReturnType<typeof contexteDe>;

// Composants serveur et generateMetadata : langue du segment [langue] de l'adresse.
export async function contexte(): Promise<Contexte> {
  const brute = await langueDeLAdresse();
  return contexteDe(estLangue(brute) ? brute : LANGUE_DEFAUT);
}

// Server Actions et ce qu'elles appellent (next/root-params y est interdit) :
// le proxy pose l'en-tête x-langue sur chaque requête.
export async function contexteAction(): Promise<Contexte> {
  const brute = (await headers()).get("x-langue");
  return contexteDe(estLangue(brute) ? brute : LANGUE_DEFAUT);
}

export type { Langue, Messages };
