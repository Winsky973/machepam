import { describe, expect, it } from "vitest";
import { libelleRappel, suiviExpiration } from "./cycle";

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
    expect(libelleRappel(3)).toBe("Ekspire nan 3 jou");
    expect(libelleRappel(1)).toBe("Ekspire jodi a oswa demen");
  });
});
