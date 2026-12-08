import { describe, expect, it } from "vitest";
import cas from "./coordonnees.cas.json";
import { trouverCoordonnee } from "./coordonnees";

// Mêmes cas que le test SQL (supabase/tests/coordonnees.test.ts)
describe("trouverCoordonnee", () => {
  it.each(cas)("$texte → $motif", ({ texte, motif }) => {
    expect(trouverCoordonnee(texte)).toBe(motif);
  });
});
