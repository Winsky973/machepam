import { describe, expect, it } from "vitest";
import { alternatesLangues, estLangue, lienLangue, separerLangue } from "./langues";

describe("lienLangue", () => {
  it("laisse le kreyòl sans préfixe", () => {
    expect(lienLangue("ht", "/")).toBe("/");
    expect(lienLangue("ht", "/favori")).toBe("/favori");
    expect(lienLangue("ht", "/?kat=moto")).toBe("/?kat=moto");
  });

  it("préfixe le français et l'anglais", () => {
    expect(lienLangue("fr", "/")).toBe("/fr");
    expect(lienLangue("en", "/anons-mwen?onglet=vann")).toBe("/en/anons-mwen?onglet=vann");
    expect(lienLangue("fr", "/?kat=moto&tri=pri-ba")).toBe("/fr?kat=moto&tri=pri-ba");
  });
});

describe("separerLangue", () => {
  it("retrouve la langue et le chemin sans préfixe", () => {
    expect(separerLangue("/fr/favori")).toEqual({ langue: "fr", chemin: "/favori" });
    expect(separerLangue("/en")).toEqual({ langue: "en", chemin: "/" });
    expect(separerLangue("/ht/anons/moto-1")).toEqual({ langue: "ht", chemin: "/anons/moto-1" });
    expect(separerLangue("/favori")).toEqual({ langue: "ht", chemin: "/favori" });
    expect(separerLangue("/")).toEqual({ langue: "ht", chemin: "/" });
  });

  it("ne prend pas un segment qui commence comme une langue", () => {
    expect(separerLangue("/french")).toEqual({ langue: "ht", chemin: "/french" });
  });

  it("est l'inverse de lienLangue", () => {
    for (const langue of ["ht", "fr", "en"] as const) {
      for (const chemin of ["/", "/favori", "/anons/moto-1"]) {
        expect(separerLangue(lienLangue(langue, chemin))).toEqual({ langue, chemin });
      }
    }
  });
});

describe("alternatesLangues", () => {
  it("donne la canonique dans la langue affichée et toutes les variantes", () => {
    expect(alternatesLangues("fr", "/anons/moto-1")).toEqual({
      canonical: "/fr/anons/moto-1",
      languages: { ht: "/anons/moto-1", fr: "/fr/anons/moto-1", en: "/en/anons/moto-1", "x-default": "/anons/moto-1" },
    });
  });
});

describe("estLangue", () => {
  it("n'accepte que ht, fr et en", () => {
    expect(["ht", "fr", "en"].every(estLangue)).toBe(true);
    for (const v of ["", "de", "FR", null, undefined, 1]) expect(estLangue(v)).toBe(false);
  });
});
