import { describe, expect, it } from "vitest";
import { cheminAnnonce, idDepuisSegment, slugTitre } from "./liens";

const ID = "10000000-0000-0000-0000-00000000abcd";

describe("slugTitre", () => {
  it("retire accents, majuscules et ponctuation", () => {
    expect(slugTitre("Telefòn Samsung A14, 128 Go !")).toBe("telefon-samsung-a14-128-go");
    expect(slugTitre("  Tè 1 kawo bò lanmè  ")).toBe("te-1-kawo-bo-lanme");
  });

  it("donne « anons » à un titre sans lettre ni chiffre", () => {
    expect(slugTitre("!!! ???")).toBe("anons");
  });

  it("coupe un titre trop long à la fin d'un mot", () => {
    const slug = slugTitre("Machin Toyota Corolla 2015 otomatik, kawotchou nèf, papye an règ, bon pri");
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug).toBe("machin-toyota-corolla-2015-otomatik-kawotchou-nef-papye-an");
  });
});

describe("cheminAnnonce et idDepuisSegment", () => {
  it("met le titre puis l'id dans l'adresse", () => {
    expect(cheminAnnonce({ id: ID, titre: "Moto Haojue 125" })).toBe(`/anons/moto-haojue-125-${ID}`);
  });

  it("retrouve l'id dans la nouvelle adresse et dans l'ancienne", () => {
    expect(idDepuisSegment(`moto-haojue-125-${ID}`)).toBe(ID);
    expect(idDepuisSegment(ID)).toBe(ID);
    expect(idDepuisSegment(ID.toUpperCase())).toBe(ID);
    // Titre modifié depuis le partage : l'id suffit
    expect(idDepuisSegment(`ansyen-tit-${ID}`)).toBe(ID);
  });

  it("refuse un segment sans id", () => {
    expect(idDepuisSegment("moto-haojue-125")).toBeNull();
    expect(idDepuisSegment(`${ID}-moto`)).toBeNull();
  });
});
