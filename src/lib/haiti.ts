// Données géographiques et catégories adaptées à Haïti.

export type Departement = {
  slug: string;
  nom: string; // nom en kreyòl
  communes: string[];
};

export const DEPARTEMENTS: Departement[] = [
  {
    slug: "lwes",
    nom: "Lwès",
    communes: [
      "Pòtoprens",
      "Petyonvil",
      "Dèlma",
      "Kafou",
      "Tabarre",
      "Kwadebouke",
      "Leyogàn",
      "Kenscoff",
    ],
  },
  { slug: "no", nom: "Nò", communes: ["Okap", "Limonad", "Milo"] },
  { slug: "latibonit", nom: "Latibonit", communes: ["Gonayiv", "Sen Mak"] },
  { slug: "sid", nom: "Sid", communes: ["Okay", "Pòsali"] },
  { slug: "sides", nom: "Sidès", communes: ["Jakmèl"] },
  { slug: "sant", nom: "Sant", communes: ["Ench", "Mibalè"] },
  { slug: "grandans", nom: "Grandans", communes: ["Jeremi"] },
  { slug: "nip", nom: "Nip", communes: ["Miragwàn"] },
  { slug: "nodes", nom: "Nòdès", communes: ["Fò Libète", "Wanament"] },
  { slug: "nodwes", nom: "Nòdwès", communes: ["Pòdepè"] },
];

export type Categorie = {
  slug: string;
  nom: string;
  icone: string;
  sansEtat?: true; // l'état (nèf, bon eta…) n'a pas de sens : terrain, logement, emploi, service
};

export const CATEGORIES: Categorie[] = [
  { slug: "moto", nom: "Moto", icone: "🏍️" },
  { slug: "machin", nom: "Machin", icone: "🚗" },
  { slug: "kay-lwe", nom: "Kay pou lwe", icone: "🏠", sansEtat: true },
  { slug: "kay-vann", nom: "Kay pou vann", icone: "🏡", sansEtat: true },
  { slug: "te", nom: "Tè", icone: "🌴", sansEtat: true },
  { slug: "telefon", nom: "Telefòn", icone: "📱" },
  { slug: "elektwonik", nom: "Elektwonik", icone: "💻" },
  { slug: "eneji", nom: "Enèji solè & envètè", icone: "☀️" },
  { slug: "meb", nom: "Mèb & aparèy kay", icone: "🛋️" },
  { slug: "rad", nom: "Rad & soulye", icone: "👟" },
  { slug: "travay", nom: "Travay", icone: "💼", sansEtat: true },
  { slug: "sevis", nom: "Sèvis", icone: "🔧", sansEtat: true },
];

export function trouverCategorie(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function trouverDepartement(slug: string) {
  return DEPARTEMENTS.find((d) => d.slug === slug);
}

// État de l'objet vendu (colonne annonces.etat)
export const ETATS = [
  { slug: "nef", nom: "Nèf" },
  { slug: "tankou-nef", nom: "Tankou nèf" },
  { slug: "bon-eta", nom: "Bon eta" },
  { slug: "pou-repare", nom: "Pou repare" },
] as const;

export type Etat = (typeof ETATS)[number]["slug"];

export function trouverEtat(slug: string | null | undefined) {
  return ETATS.find((e) => e.slug === slug);
}
