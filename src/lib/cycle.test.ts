import { describe, expect, it } from "vitest";
import { dansOnglet, libelleRappel, lireOnglet, suiviExpiration, texteExpiration } from "./cycle";
import { ht } from "@/messages/ht";

const MAINTENANT = Date.parse("2026-12-08T12:00:00Z");
const dans = (heures: number) => new Date(MAINTENANT + heures * 3600_000).toISOString();

describe("suiviExpiration", () => {
  it("ne dit rien à plus de 3 jours", () => {
    expect(suiviExpiration({ statut: "aktif", expire_le: dans(24 * 10) }, MAINTENANT)).toEqual({
      expiree: false,
      joursRestants: null,
      renouvelable: false,
    });
  });

  it("prévient dans les 3 derniers jours, en jours entamés", () => {
    expect(suiviExpiration({ statut: "aktif", expire_le: dans(51) }, MAINTENANT)).toMatchObject({
      joursRestants: 3,
      renouvelable: true,
    });
    expect(suiviExpiration({ statut: "aktif", expire_le: dans(5) }, MAINTENANT).joursRestants).toBe(1);
  });

  it("traite comme expirée une annonce active dont la date est passée", () => {
    expect(suiviExpiration({ statut: "aktif", expire_le: dans(-1) }, MAINTENANT)).toEqual({
      expiree: true,
      joursRestants: null,
      renouvelable: true,
    });
    expect(suiviExpiration({ statut: "ekspire", expire_le: dans(-100) }, MAINTENANT).renouvelable).toBe(true);
  });

  it("ne propose rien pour une annonce vendue, cachée ou en revue", () => {
    for (const statut of ["vann", "kache", "ap-verifye"] as const) {
      expect(suiviExpiration({ statut, expire_le: dans(-1) }, MAINTENANT).renouvelable).toBe(false);
    }
  });
});

describe("libelleRappel", () => {
  it("annonce le nombre de jours en kreyòl", () => {
    expect(libelleRappel(3, ht.expiry)).toBe("Ekspire nan 3 jou");
    expect(libelleRappel(1, ht.expiry)).toBe("Ekspire jodi a oswa demen");
  });
});

describe("texteExpiration", () => {
  it("compte les jours restants, puis les jours passés", () => {
    expect(texteExpiration(dans(24 * 27 + 2), MAINTENANT, ht.expiry)).toBe("ekspire nan 28 jou");
    expect(texteExpiration(dans(-2), MAINTENANT, ht.expiry)).toBe("Ekspire jodi a");
    expect(texteExpiration(dans(-30), MAINTENANT, ht.expiry)).toBe("Ekspire yè");
    expect(texteExpiration(dans(-24 * 2 - 1), MAINTENANT, ht.expiry)).toBe("Ekspire 2 jou de sa");
  });
});

describe("onglets d'Anons mwen", () => {
  it("lit l'onglet de l'adresse, Tout par défaut", () => {
    expect(lireOnglet("vann")).toBe("vann");
    expect(lireOnglet("nenpòt")).toBe("tout");
    expect(lireOnglet(undefined)).toBe("tout");
  });

  it("range les annonces cachées avec celles en vérification", () => {
    expect(dansOnglet("verifye", "kache")).toBe(true);
    expect(dansOnglet("verifye", "ap-verifye")).toBe(true);
    expect(dansOnglet("aktif", "vann")).toBe(false);
    expect(dansOnglet("tout", "ekspire")).toBe(true);
  });

  it("garde une annonce masquée par décision de la modération hors de « N ap verifye l »", () => {
    expect(dansOnglet("verifye", "kache-ekip")).toBe(false);
    expect(dansOnglet("tout", "kache-ekip")).toBe(true);
  });
});
