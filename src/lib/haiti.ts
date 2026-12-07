// Données géographiques et catégories adaptées à Haïti.

import type { Devise } from "./format";

export type Departement = {
  slug: string;
  nom: string; // nom en kreyòl
  communes: string[];
};

// Recopie des tables public.departements et public.communes (146 communes,
// migration 20261208080000_communes.sql) : le test des migrations vérifie
// qu'elles sont identiques. Grandes villes d'abord, pour les suggestions.
export const DEPARTEMENTS: Departement[] = [
  {
    slug: "lwes",
    nom: "Lwès",
    communes: [
      "Pòtoprens",
      "Petyonvil",
      "Dèlma",
      "Kafou",
      "Taba",
      "Kwadebouke",
      "Leyogàn",
      "Kenskòf",
      "Ansagalèt",
      "Fonvèrèt",
      "Gantye",
      "Grangwav",
      "Gresye",
      "Kabarè",
      "Kòniyon",
      "Lakayè",
      "Pwentarakèt",
      "Site Solèy",
      "Tigwav",
      "Tomazo",
    ],
  },
  {
    slug: "no",
    nom: "Nò",
    communes: [
      "Okap",
      "Limonad",
      "Milo",
      "Akil Dinò",
      "Ba Lenbe",
      "Bawon",
      "Dondon",
      "Grann Rivyè Dinò",
      "Katye Moren",
      "Laviktwa",
      "Lenbe",
      "Obòy",
      "Pilat",
      "Piyon",
      "Plèn Dinò",
      "Plezans",
      "Pò Mago",
      "Rankit",
      "Sen Rafayèl",
    ],
  },
  {
    slug: "latibonit",
    nom: "Latibonit",
    communes: [
      "Gonayiv",
      "Sen Mak",
      "Ans Wouj",
      "Dedin",
      "Desalin",
      "Ènri",
      "Grann Salin",
      "Gwo Mòn",
      "Lachapèl",
      "Lestè",
      "Lyankou",
      "Mamlad",
      "Monwi",
      "Sen Michèl Latalay",
      "Tènèv",
      "Ti Rivyè Latibonit",
      "Vèrèt",
    ],
  },
  {
    slug: "sid",
    nom: "Sid",
    communes: [
      "Okay",
      "Pòsali",
      "Aken",
      "Anikè",
      "Chadonyè",
      "Chantal",
      "Fondeblan",
      "Kanperen",
      "Kavayon",
      "Koto",
      "Lilavach",
      "Manich",
      "Pòtapiman",
      "Sen Jan Disid",
      "Sen Lwi Disid",
      "Tibiwon",
      "Tòbèk",
      "Wòchabato",
      "Zanglè",
    ],
  },
  {
    slug: "sides",
    nom: "Sidès",
    communes: [
      "Jakmèl",
      "Ansapit",
      "Benè",
      "Bèlans",
      "Gran Gozye",
      "Kay Jakmèl",
      "Kòt Defè",
      "Lavale",
      "Marigo",
      "Tyòt",
    ],
  },
  {
    slug: "sant",
    nom: "Sant",
    communes: [
      "Ench",
      "Mibalè",
      "Batis",
      "Beladè",
      "Boukan Kare",
      "Laskawobas",
      "Mayisad",
      "Savanèt",
      "Sèka Kavajal",
      "Sèka Lasous",
      "Sodo",
      "Tomasik",
      "Tomonn",
    ],
  },
  {
    slug: "grandans",
    nom: "Grandans",
    communes: [
      "Jeremi",
      "Abriko",
      "Ansdeno",
      "Bomon",
      "Bonbon",
      "Chanbèlan",
      "Dam Mari",
      "Koray",
      "Lèziwa",
      "Mafran",
      "Mowon",
      "Pestèl",
      "Wozo",
    ],
  },
  {
    slug: "nip",
    nom: "Nip",
    communes: [
      "Miragwàn",
      "Ano",
      "Ansavo",
      "Baradè",
      "Fondènèg",
      "Gran Boukan",
      "Lazil",
      "Payan",
      "Plezans Disid",
      "Ti Rivyè de Nip",
      "Ti Twou de Nip",
    ],
  },
  {
    slug: "nodes",
    nom: "Nòdès",
    communes: [
      "Fò Libète",
      "Wanament",
      "Ferye",
      "Kapotiy",
      "Karakòl",
      "Karis",
      "Monben Kwochi",
      "Montòganize",
      "Pèch",
      "Sent Sizàn",
      "Tèrye Wouj",
      "Twou Dinò",
      "Valyè",
    ],
  },
  {
    slug: "nodwes",
    nom: "Nòdwès",
    communes: [
      "Pòdepè",
      "Ansafolè",
      "Basen Ble",
      "Bèdeyèn",
      "Bonbadopolis",
      "Chansòl",
      "Jan Rabèl",
      "Lapwent",
      "Latòti",
      "Mòl Sen Nikola",
      "Sen Lwi Dinò",
    ],
  },
];

// Recopie de la table public.categories (migration 20261208010000_referentiels.sql),
// gardée ici pour ne pas ajouter de requête aux pages. Le test des migrations
// vérifie que les deux sont identiques, dans le même ordre.
export type Categorie = {
  slug: string;
  nom: string;
  icone: string;
  devise: Devise; // devise proposée par défaut : USD pour véhicules, terrains et logements
  sansEtat?: true; // l'état (nèf, bon eta…) n'a pas de sens : logement, terrain, emploi, service
};

export const CATEGORIES: Categorie[] = [
  { slug: "telefon", nom: "Telefòn & tablèt", icone: "📱", devise: "HTG" },
  { slug: "elektwonik", nom: "Elektwonik", icone: "💻", devise: "HTG" },
  { slug: "machin", nom: "Machin & veyikil", icone: "🚗", devise: "USD" },
  { slug: "moto", nom: "Moto", icone: "🏍️", devise: "HTG" },
  { slug: "kay-lwe", nom: "Kay pou lwe", icone: "🏠", devise: "USD", sansEtat: true },
  { slug: "kay-vann", nom: "Tè & kay pou vann", icone: "🏡", devise: "USD", sansEtat: true },
  { slug: "meb", nom: "Mèb & kay", icone: "🛋️", devise: "HTG" },
  { slug: "rad", nom: "Rad, soulye & mòd", icone: "👟", devise: "HTG" },
  { slug: "eneji", nom: "Aparèy kay, jeneratris & solè", icone: "☀️", devise: "HTG" },
  { slug: "zouti", nom: "Zouti & materyo", icone: "🧰", devise: "HTG" },
  { slug: "travay", nom: "Travay", icone: "💼", devise: "HTG", sansEtat: true },
  { slug: "sevis", nom: "Sèvis", icone: "🔧", devise: "HTG", sansEtat: true },
  { slug: "lot", nom: "Lòt bagay", icone: "📦", devise: "HTG" },
];

// Slugs retirés, encore présents dans des liens partagés (?kat=te)
const ANCIENS_SLUGS: Record<string, string> = { te: "kay-vann" };

export function slugCategorieActuel(slug: string) {
  return ANCIENS_SLUGS[slug] ?? slug;
}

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
