import { describe, expect, it } from "vitest";
import { limiteAtteinte, messageLimite, type Quota } from "./limites";
import { ht } from "@/messages/ht";

const quota = (q: Partial<Quota>): Quota => ({ actives: 0, publiees_24h: 0, max_actives: 10, max_par_jour: 5, ...q });

describe("limites de publication", () => {
  it("traduit les codes de la base en kreyòl, avec les chiffres réglés en base", () => {
    expect(messageLimite("MP009", quota({}), ht.limits)).toMatch(/10 anons aktif/);
    expect(messageLimite("MP009", quota({ max_actives: 20 }), ht.limits)).toMatch(/20 anons aktif/);
    expect(messageLimite("MP010", quota({ max_par_jour: 3 }), ht.limits)).toMatch(/3 anons nan 24 èdtan/);
    expect(messageLimite("23505", quota({}), ht.limits)).toBeNull();
    expect(messageLimite(undefined, quota({}), ht.limits)).toBeNull();
  });

  it("reste juste sans chiffre si le quota est illisible", () => {
    expect(messageLimite("MP009", null, ht.limits)).toMatch(/kantite anons aktif ou gen dwa a/);
    expect(messageLimite("MP010", null, ht.limits)).toMatch(/24 èdtan/);
  });

  it("explique le refus d'un compte banni (MP014)", () => {
    expect(messageLimite("MP014", null, ht.limits)).toMatch(/bloke kont ou/);
  });

  it("prévient avant le formulaire quand une limite est atteinte", () => {
    expect(limiteAtteinte(quota({ actives: 9, publiees_24h: 4 }), ht.limits)).toBeNull();
    expect(limiteAtteinte(quota({ actives: 10 }), ht.limits)).toMatch(/10 anons aktif/);
    expect(limiteAtteinte(quota({ actives: 10, max_actives: 20 }), ht.limits)).toBeNull();
    expect(limiteAtteinte(quota({ publiees_24h: 5 }), ht.limits)).toMatch(/24 èdtan/);
    expect(limiteAtteinte(null, ht.limits)).toBeNull();
  });
});
