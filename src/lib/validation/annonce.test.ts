import { describe, expect, it } from "vitest";
import { erreursParChamp, lirePrix, schemaAnnonce } from "./annonce";
import { ht } from "@/messages/ht";

const valide = {
  titre: "  Moto Haojue 125 2023 ",
  description: "Papye an règ",
  categorie: "moto",
  etat: "bon-eta",
  prix: "185 000",
  devise: "HTG",
  departement: "lwes",
  commune: "Dèlma",
  quartier: " Dèlma 33 ",
};

const erreurs = (entree: Record<string, unknown>) => {
  const r = schemaAnnonce.safeParse(entree);
  return r.success ? {} : erreursParChamp(r.error, ht);
};

describe("lirePrix", () => {
  it("lit un prix entier, avec ou sans séparateur de milliers", () => {
    expect(lirePrix("185000")).toBe(185000);
    expect(lirePrix("185 000")).toBe(185000);
    expect(lirePrix("185\u202f000")).toBe(185000);
    expect(lirePrix("185.000")).toBe(185000);
    expect(lirePrix("1,250,000")).toBe(1250000);
    expect(lirePrix("0")).toBe(0);
  });

  it("refuse les centimes, le texte, le négatif et l'énorme", () => {
    expect(lirePrix("1500,50")).toBeNull();
    expect(lirePrix("1500.5")).toBeNull();
    expect(lirePrix("")).toBeNull();
    expect(lirePrix("abc")).toBeNull();
    expect(lirePrix("-5")).toBeNull();
    expect(lirePrix("1e5")).toBeNull();
    expect(lirePrix("10000000000000")).toBeNull();
  });
});

describe("schemaAnnonce", () => {
  it("nettoie une annonce valable", () => {
    expect(schemaAnnonce.parse({ ...valide, a_debattre: "on" })).toEqual({
      titre: "Moto Haojue 125 2023",
      description: "Papye an règ",
      categorie: "moto",
      etat: "bon-eta",
      gratuit: false,
      prix: 185000,
      devise: "HTG",
      a_debattre: true,
      departement: "lwes",
      commune: "Dèlma",
      quartier: "Dèlma 33",
    });
  });

  it("refuse numéro, email ou adresse, sous le champ concerné", () => {
    expect(erreurs({ ...valide, description: "Rele m 3712 3456" }).description).toMatch(/nimewo telefòn/);
    expect(erreurs({ ...valide, titre: "Moto, ekri jan@gmail.com" }).titre).toMatch(/imèl/);
    expect(erreurs({ ...valide, quartier: "Ri Kapwa #12" }).quartier).toMatch(/adrès egzak/);
    // Le reste de l'annonce est bon : aucune autre erreur
    expect(Object.keys(erreurs({ ...valide, description: "wa.me/x" }))).toEqual(["description"]);
  });

  it("met le quartier à null quand il est vide", () => {
    expect(schemaAnnonce.parse({ ...valide, quartier: "" }).quartier).toBeNull();
    expect(schemaAnnonce.parse({ ...valide, quartier: undefined }).quartier).toBeNull();
  });

  it("une annonce gratuite vaut 0, sans « à débattre », quel que soit le prix saisi", () => {
    const r = schemaAnnonce.parse({ ...valide, prix: "n'importe", gratuit: "on", a_debattre: "on" });
    expect(r).toMatchObject({ gratuit: true, prix: 0, a_debattre: false });
  });

  it("exige l'état d'un objet, pas d'un terrain ni d'un service", () => {
    expect(erreurs({ ...valide, etat: "" }).etat).toMatch(/eta/);
    expect(erreurs({ ...valide, etat: "kase" }).etat).toMatch(/eta/);
    expect(schemaAnnonce.parse({ ...valide, categorie: "kay-vann", etat: "" }).etat).toBeNull();
    expect(schemaAnnonce.parse({ ...valide, categorie: "sevis", etat: "nef" }).etat).toBeNull();
  });

  it("donne toutes les erreurs d'un coup, en kreyòl", () => {
    const e = erreurs({ titre: "abc", prix: "", etat: "", devise: "EUR", quartier: "a" });
    expect(Object.keys(e).sort()).toEqual(
      ["categorie", "commune", "departement", "devise", "etat", "prix", "quartier", "titre"].sort(),
    );
    expect(e.titre).toMatch(/Tit la/);
    expect(e.prix).toMatch(/pri ki valab/);
  });

  it("refuse un quartier trop long", () => {
    expect(erreurs({ ...valide, quartier: "a".repeat(61) }).quartier).toMatch(/twò long/);
  });
});
