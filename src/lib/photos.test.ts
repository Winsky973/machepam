import { describe, expect, it } from "vitest";
import { aTroisTailles, cheminMiniature, cheminMoyen, fichiersPhoto, nouveauChemin } from "./photos";

const NOUVELLE = nouveauChemin("u1", "abc");
const ANCIENNE = "u1/abc.webp";

describe("chemins des photos", () => {
  it("nomme une nouvelle photo en trois tailles", () => {
    expect(NOUVELLE).toBe("u1/abc-gwo.webp");
    expect(aTroisTailles(NOUVELLE)).toBe(true);
    expect(cheminMoyen(NOUVELLE)).toBe("u1/abc-mwayen.webp");
    expect(cheminMiniature(NOUVELLE)).toBe("u1/abc-ti.webp");
    expect(fichiersPhoto(NOUVELLE)).toEqual(["u1/abc-gwo.webp", "u1/abc-mwayen.webp", "u1/abc-ti.webp"]);
  });

  it("garde les anciennes photos en deux tailles, la grande servant de moyenne", () => {
    expect(aTroisTailles(ANCIENNE)).toBe(false);
    expect(cheminMoyen(ANCIENNE)).toBe(ANCIENNE);
    expect(cheminMiniature(ANCIENNE)).toBe("u1/abc-ti.webp");
    expect(fichiersPhoto(ANCIENNE)).toEqual(["u1/abc.webp", "u1/abc-ti.webp"]);
  });
});
