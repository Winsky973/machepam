import { describe, expect, it } from "vitest";
import { brouillonDepuisFormulaire, cleBrouillon, estVide, lireBrouillon } from "./brouillon";

const UID = "u1";
const MAINTENANT = Date.parse("2026-12-08T12:00:00Z");

function formulaire(champs: Record<string, string | string[]>) {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) {
    for (const v of Array.isArray(valeur) ? valeur : [valeur]) f.append(nom, v);
  }
  return f;
}

describe("brouillon d'annonce", () => {
  it("garde la saisie et les photos, et la relit à l'identique", () => {
    const b = brouillonDepuisFormulaire(
      formulaire({ titre: "Moto Haojue", prix: "185 000", devise: "HTG", a_debattre: "on", photos: ["u1/a-gwo.webp"] }),
      MAINTENANT,
    );
    expect(b.valeurs).toMatchObject({ titre: "Moto Haojue", prix: "185 000", a_debattre: true, gratuit: false, etat: "" });
    expect(lireBrouillon(JSON.stringify(b), UID, MAINTENANT + 1000)).toEqual(b);
  });

  it("une clé par compte", () => {
    expect(cleBrouillon("u1")).not.toBe(cleBrouillon("u2"));
  });

  it("ignore un brouillon vide, illisible ou trop vieux", () => {
    const vide = brouillonDepuisFormulaire(formulaire({ devise: "HTG", categorie: "moto" }), MAINTENANT);
    expect(estVide(vide)).toBe(true);
    expect(lireBrouillon(JSON.stringify(vide), UID, MAINTENANT)).toBeNull();
    expect(lireBrouillon("{pa json", UID, MAINTENANT)).toBeNull();
    expect(lireBrouillon(null, UID, MAINTENANT)).toBeNull();
    const vieux = brouillonDepuisFormulaire(formulaire({ titre: "Moto" }), MAINTENANT - 31 * 86_400_000);
    expect(lireBrouillon(JSON.stringify(vieux), UID, MAINTENANT)).toBeNull();
  });

  it("ne reprend que les photos du compte, 8 au plus, et des champs du bon type", () => {
    const stocke = JSON.stringify({
      sauveLe: MAINTENANT,
      valeurs: { titre: 42, description: "Bon eta", gratuit: "oui" },
      photos: ["u2/autre-gwo.webp", ...Array.from({ length: 10 }, (_, i) => `u1/p${i}-gwo.webp`)],
    });
    const b = lireBrouillon(stocke, UID, MAINTENANT);
    expect(b?.valeurs).toMatchObject({ titre: "", description: "Bon eta", gratuit: false });
    expect(b?.photos).toHaveLength(8);
    expect(b?.photos.every((p) => p.startsWith("u1/"))).toBe(true);
  });
});
