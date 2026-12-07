// Filtres, tri et position de la liste d'annonces, lus depuis l'adresse et
// réécrits dans les liens : une recherche se partage telle quelle sur WhatsApp.
// Module pur (sans réseau), testé dans filtres.test.ts.

import type { Devise } from "./format";
import { CATEGORIES, DEPARTEMENTS, ETATS, slugCategorieActuel, type Etat } from "./haiti";

export const TRIS = [
  { slug: "pertinans", nom: "Pi bon rezilta" }, // seulement avec un texte cherché
  { slug: "resan", nom: "Plis resan" },
  { slug: "pri-ba", nom: "Pri ki pi ba" },
  { slug: "pri-wo", nom: "Pri ki pi wo" },
] as const;

export type Tri = (typeof TRIS)[number]["slug"];

export type Filtres = {
  q: string;
  kat: string;
  dep: string;
  komin: string; // nom kreyòl d'une commune du département choisi
  min?: number;
  max?: number;
  dev: Devise; // devise de min et max
  eta: Etat[];
  foto: boolean;
  tri: Tri;
};

// Où reprendre la liste : après une annonce (curseur) ou à une page (pertinence,
// anciens liens ?paj=)
export type Position = { apre: Curseur | null; paj: number };

// Dernière annonce affichée : sa valeur de tri (date ou prix en gourdes) et son id
export type Curseur = { valeur: string; id: string };

type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const PRIX = /^\d{1,15}(\.\d{1,2})?$/;

function premier(valeur: string | string[] | undefined) {
  return (Array.isArray(valeur) ? valeur[0] : valeur)?.trim() ?? "";
}

function tous(valeur: string | string[] | undefined) {
  return (Array.isArray(valeur) ? valeur : valeur ? [valeur] : []).map((v) => v.trim());
}

function entier(valeur: string | string[] | undefined) {
  const texte = premier(valeur);
  if (!/^\d{1,15}$/.test(texte)) return undefined;
  return Number(texte);
}

export function triParDefaut(q: string): Tri {
  return q ? "pertinans" : "resan";
}

export function lireFiltres(params: Params): Filtres {
  const q = premier(params.q).slice(0, 100);
  const katLu = slugCategorieActuel(premier(params.kat));
  const kat = CATEGORIES.some((c) => c.slug === katLu) ? katLu : "";
  const depLu = premier(params.dep);
  const departement = DEPARTEMENTS.find((d) => d.slug === depLu);
  const dep = departement ? depLu : "";
  // Une commune n'a de sens que dans son département
  const kominLu = premier(params.komin);
  const komin = departement?.communes.includes(kominLu) ? kominLu : "";
  const etats = new Set(tous(params.eta));
  const triLu = premier(params.tri);
  const tri = TRIS.some((t) => t.slug === triLu) && (triLu !== "pertinans" || q) ? (triLu as Tri) : triParDefaut(q);

  return {
    q,
    kat,
    dep,
    komin,
    min: entier(params.min),
    max: entier(params.max),
    dev: premier(params.dev) === "USD" ? "USD" : "HTG",
    eta: ETATS.map((e) => e.slug).filter((s) => etats.has(s)),
    foto: premier(params.foto) === "1",
    tri,
  };
}

export function lirePosition(params: Params, tri: Tri): Position {
  const paj = Math.max(1, Math.min(500, entier(params.paj) ?? 1));
  return { apre: tri === "pertinans" ? null : lireCurseur(premier(params.apre), tri), paj };
}

export function ecrireCurseur(curseur: Curseur) {
  return `${curseur.valeur}~${curseur.id}`;
}

export function lireCurseur(texte: string, tri: Tri): Curseur | null {
  const [valeur, id, ...reste] = texte.split("~");
  if (!valeur || !id || reste.length > 0 || !UUID.test(id)) return null;
  const format = tri === "resan" ? DATE : PRIX;
  return format.test(valeur) ? { valeur, id: id.toLowerCase() } : null;
}

// Filtres du panneau « Filtè » (hors texte, catégorie, département et tri)
export function nombreFiltres(f: Filtres) {
  return [f.komin, f.min !== undefined || f.max !== undefined, f.eta.length > 0, f.foto].filter(Boolean).length;
}

export function filtreActif(f: Filtres) {
  return Boolean(f.q || f.kat || f.dep || nombreFiltres(f) > 0);
}

// Adresse de la liste avec ces filtres ; seules les valeurs utiles y figurent.
export function lienListe(f: Filtres, position?: { apre?: Curseur; paj?: number }) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.kat) p.set("kat", f.kat);
  if (f.dep) p.set("dep", f.dep);
  if (f.komin) p.set("komin", f.komin);
  if (f.min !== undefined) p.set("min", String(f.min));
  if (f.max !== undefined) p.set("max", String(f.max));
  if (f.dev === "USD" && (f.min !== undefined || f.max !== undefined)) p.set("dev", "USD");
  for (const e of f.eta) p.append("eta", e);
  if (f.foto) p.set("foto", "1");
  if (f.tri !== triParDefaut(f.q)) p.set("tri", f.tri);
  if (position?.apre) p.set("apre", ecrireCurseur(position.apre));
  else if (position?.paj && position.paj > 1) p.set("paj", String(position.paj));
  const s = p.toString();
  return s ? `/?${s}` : "/";
}
