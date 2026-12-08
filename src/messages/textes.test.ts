import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import { en } from "./en";
import { fr } from "./fr";
import { ht } from "./ht";

// Garde-fou : les textes affichés vivent dans src/messages, pas dans les
// composants. Ce test repère le texte écrit en dur dans le JSX (entre deux
// balises ou dans label, placeholder, aria-label, alt, title…).
const RACINE = join(import.meta.dirname, "..");
const DOSSIERS = ["app", "components"];

// Ni phrase ni mot à traduire : marque, devises, symboles
const PERMIS = new Set(["Mache", "Pam", "MachePam", "HTG", "$ US"]);

function fichiersTsx(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiersTsx(chemin);
    return nom.endsWith(".tsx") ? [chemin] : [];
  });
}

function textesEnDur(source: string) {
  const sansCommentaires = source.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");
  const trouves: string[] = [];
  // Texte entre deux balises : >Kontakte sou WhatsApp<
  // (sans parenthèse, point-virgule ni égal : ce serait du code, comme useState<T>(…))
  for (const [, texte] of sansCommentaires.matchAll(/[^=-]>([^<>{}();=]*)<[/A-Za-z]/g)) {
    const propre = texte.trim();
    if (/[A-Za-zÀ-ÿ]{2,}/.test(propre) && !PERMIS.has(propre)) trouves.push(propre);
  }
  // Attributs lus par l'utilisateur : label="Tit"
  for (const [, texte] of sansCommentaires.matchAll(
    /\b(?:label|placeholder|aria-label|alt|title|aide|libelle|libelleEnCours)="([^"]*)"/g,
  )) {
    if (/[A-Za-zÀ-ÿ]{2,}/.test(texte) && !PERMIS.has(texte)) trouves.push(texte);
  }
  return trouves;
}

describe("textes affichés", () => {
  it("aucun texte en dur dans les composants (tout passe par src/messages)", () => {
    const fautifs = DOSSIERS.flatMap((d) => fichiersTsx(join(RACINE, d))).flatMap((f) =>
      textesEnDur(readFileSync(f, "utf8")).map((t) => `${relative(RACINE, f)} : « ${t} »`),
    );
    expect(fautifs).toEqual([]);
  });

  it("chaque trou {nom} est bien formé", () => {
    for (const texte of DICTIONNAIRES.flatMap(([, d]) => Object.values(textesParCle(d)))) {
      // Une accolade isolée trahit un trou mal écrit ({nom au lieu de {nom})
      expect(texte.replace(TROU, ""), texte).not.toMatch(/[{}]/);
    }
  });
});

// Trou simple {n} ou accord {n|singulier|pluriel} (src/messages/remplir.ts)
const TROU = /\{(\w+)(?:\|[^{}|]*\|[^{}|]*)?\}/g;
const DICTIONNAIRES = [
  ["ht", ht],
  ["fr", fr],
  ["en", en],
] as const;

// { "home.title": "…", "listing.contactNotices.limit": "…" }
function textesParCle(o: unknown, prefixe = ""): Record<string, string> {
  if (typeof o === "string") return { [prefixe]: o };
  return Object.entries(o as object).reduce(
    (acc, [cle, valeur]) => ({ ...acc, ...textesParCle(valeur, prefixe ? `${prefixe}.${cle}` : cle) }),
    {},
  );
}

const trous = (texte: string) => [...new Set([...texte.matchAll(TROU)].map((m) => m[1]))].sort();

describe("français et anglais", () => {
  const reference = textesParCle(ht);

  it.each(DICTIONNAIRES.slice(1))("%s : mêmes clés que le kreyòl", (_, dictionnaire) => {
    expect(Object.keys(textesParCle(dictionnaire)).sort()).toEqual(Object.keys(reference).sort());
  });

  it.each(DICTIONNAIRES.slice(1))("%s : mêmes trous {nom} que le kreyòl", (_, dictionnaire) => {
    for (const [cle, texte] of Object.entries(textesParCle(dictionnaire))) {
      expect(trous(texte), cle).toEqual(trous(reference[cle] ?? ""));
    }
  });

  it.each(DICTIONNAIRES.slice(1))("%s : aucun texte vide ni resté en kreyòl par oubli", (_, dictionnaire) => {
    const textes = textesParCle(dictionnaire);
    const oublis = ["home.title", "listing.contact", "site.title", "header.publish", "signIn.form.send"];
    for (const cle of oublis) expect(textes[cle], cle).not.toBe(reference[cle]);
    for (const [cle, texte] of Object.entries(textes)) expect(texte.trim(), cle).not.toBe("");
  });

  it("les noms traduits couvrent tout le référentiel de haiti.ts", () => {
    const slugs = (liste: readonly { slug: string }[]) => liste.map((e) => e.slug).sort();
    for (const [, d] of DICTIONNAIRES) {
      expect(Object.keys(d.names.categories).sort()).toEqual(slugs(CATEGORIES));
      expect(Object.keys(d.names.departments).sort()).toEqual(slugs(DEPARTEMENTS));
      expect(Object.keys(d.names.conditions).sort()).toEqual(slugs(ETATS));
    }
  });
});
