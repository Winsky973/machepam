import { describe, expect, it } from "vitest";
import { filtreActif, lienListe, lireCurseur, lireFiltres, lirePosition, nombreFiltres } from "./filtres";

const ID = "10000000-0000-0000-0000-000000000001";

describe("lireFiltres", () => {
  it("donne des valeurs vides par défaut, triées par date", () => {
    const f = lireFiltres({});
    expect(f).toEqual({ q: "", kat: "", dep: "", komin: "", min: undefined, max: undefined, dev: "HTG", eta: [], foto: false, tri: "resan" });
    expect(filtreActif(f)).toBe(false);
  });

  it("trie par pertinence quand on cherche un texte", () => {
    expect(lireFiltres({ q: "moto" }).tri).toBe("pertinans");
    expect(lireFiltres({ q: "moto", tri: "pri-ba" }).tri).toBe("pri-ba");
    // Pas de pertinence sans texte
    expect(lireFiltres({ tri: "pertinans" }).tri).toBe("resan");
  });

  it("écarte les valeurs inconnues", () => {
    const f = lireFiltres({ kat: "xx", dep: "Lwès", eta: ["nef", "kase"], tri: "nenpot", min: "-5", max: "abc", dev: "EUR" });
    expect(f).toMatchObject({ kat: "", dep: "", eta: ["nef"], tri: "resan", min: undefined, max: undefined, dev: "HTG" });
  });

  it("garde les anciens slugs de catégorie", () => {
    expect(lireFiltres({ kat: "te" }).kat).toBe("kay-vann");
  });

  it("n'accepte une commune que dans son département", () => {
    expect(lireFiltres({ dep: "lwes", komin: "Dèlma" }).komin).toBe("Dèlma");
    expect(lireFiltres({ dep: "sides", komin: "Dèlma" }).komin).toBe("");
    expect(lireFiltres({ komin: "Dèlma" }).komin).toBe("");
  });

  it("range les états dans l'ordre de la liste, sans doublon", () => {
    expect(lireFiltres({ eta: ["pou-repare", "nef", "nef"] }).eta).toEqual(["nef", "pou-repare"]);
  });

  it("compte les filtres du panneau", () => {
    expect(nombreFiltres(lireFiltres({ dep: "lwes", komin: "Dèlma", min: "10", max: "20", eta: "nef", foto: "1" }))).toBe(4);
    expect(nombreFiltres(lireFiltres({ q: "moto", kat: "moto", dep: "lwes" }))).toBe(0);
  });
});

describe("curseur", () => {
  it("lit une date ou un prix selon le tri", () => {
    expect(lireCurseur(`2026-12-08T10:00:00.123456+00:00~${ID}`, "resan")).toEqual({
      valeur: "2026-12-08T10:00:00.123456+00:00",
      id: ID,
    });
    expect(lireCurseur(`185000~${ID}`, "pri-ba")).toEqual({ valeur: "185000", id: ID });
    expect(lireCurseur(`1250.50~${ID}`, "pri-wo")).toEqual({ valeur: "1250.50", id: ID });
  });

  it("refuse un curseur mal formé ou d'un autre tri", () => {
    expect(lireCurseur(`185000~${ID}`, "resan")).toBeNull();
    expect(lireCurseur(`2026-12-08T10:00:00Z~${ID}`, "pri-ba")).toBeNull();
    expect(lireCurseur("185000~pa-yon-id", "pri-ba")).toBeNull();
    expect(lireCurseur(`185000~${ID}~x`, "pri-ba")).toBeNull();
    expect(lireCurseur(`1,5~${ID}`, "pri-ba")).toBeNull();
  });

  it("ignore le curseur en tri par pertinence, garde la page", () => {
    expect(lirePosition({ apre: `185000~${ID}`, paj: "3" }, "pertinans")).toEqual({ apre: null, paj: 3 });
    expect(lirePosition({ paj: "0" }, "resan")).toEqual({ apre: null, paj: 1 });
  });
});

describe("lienListe", () => {
  it("ne garde que les valeurs utiles", () => {
    expect(lienListe(lireFiltres({}))).toBe("/");
    expect(lienListe(lireFiltres({ q: "moto", tri: "pertinans" }))).toBe("/?q=moto");
    expect(lienListe(lireFiltres({ dev: "USD" }))).toBe("/");
  });

  it("réécrit tous les filtres, puis la position", () => {
    const f = lireFiltres({ q: "tab", dep: "lwes", komin: "Dèlma", min: "100", dev: "USD", eta: ["nef", "bon-eta"], foto: "1", tri: "pri-ba" });
    expect(lienListe(f, { apre: { valeur: "185000", id: ID } })).toBe(
      `/?q=tab&dep=lwes&komin=D%C3%A8lma&min=100&dev=USD&eta=nef&eta=bon-eta&foto=1&tri=pri-ba&apre=185000%7E${ID}`,
    );
    expect(lienListe(lireFiltres({ q: "tab" }), { paj: 2 })).toBe("/?q=tab&paj=2");
  });
});
