import { describe, expect, it } from "vitest";
import { limiteAtteinte, messageLimite } from "./limites";

describe("limites de publication", () => {
  it("traduit les codes de la base en kreyòl", () => {
    expect(messageLimite("MP009")).toMatch(/10 anons aktif/);
    expect(messageLimite("MP010")).toMatch(/5 anons nan 24 èdtan/);
    expect(messageLimite("23505")).toBeNull();
    expect(messageLimite(undefined)).toBeNull();
  });

  it("prévient avant le formulaire quand une limite est atteinte", () => {
    expect(limiteAtteinte({ actives: 9, publiees_24h: 4 })).toBeNull();
    expect(limiteAtteinte({ actives: 10, publiees_24h: 0 })).toMatch(/10 anons aktif/);
    expect(limiteAtteinte({ actives: 2, publiees_24h: 5 })).toMatch(/24 èdtan/);
    expect(limiteAtteinte(null)).toBeNull();
  });
});
