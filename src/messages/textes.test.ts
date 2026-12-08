import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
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
    const tous: string[] = [];
    const parcourir = (o: unknown) => {
      if (typeof o === "string") tous.push(o);
      else if (o && typeof o === "object") Object.values(o).forEach(parcourir);
    };
    parcourir(ht);
    for (const texte of tous) {
      // Une accolade isolée trahit un trou mal écrit ({nom au lieu de {nom})
      expect(texte.replace(/\{\w+\}/g, ""), texte).not.toMatch(/[{}]/);
    }
  });
});
