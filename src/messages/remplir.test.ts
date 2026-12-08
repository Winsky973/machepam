import { describe, expect, it } from "vitest";
import { remplir } from "./remplir";

describe("remplir", () => {
  it("remplit les trous et laisse ceux qui manquent", () => {
    expect(remplir("{n} rezilta pou « {q} »", { n: 3, q: "moto" })).toBe("3 rezilta pou « moto »");
    expect(remplir("Bonjou {nom}", {})).toBe("Bonjou {nom}");
  });

  it("accorde en nombre : {n|singulier|pluriel}", () => {
    const modele = "{n} {n|résultat|résultats}";
    expect(remplir(modele, { n: 1 })).toBe("1 résultat");
    expect(remplir(modele, { n: 2 })).toBe("2 résultats");
    expect(remplir(modele, { n: 0 })).toBe("0 résultats");
  });
});
