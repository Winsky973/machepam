import { describe, expect, it } from "vitest";
import { cheminApresErreur, cheminConnexion, estIdAnnonce } from "./kontak";

const ID = "10000000-0000-0000-0000-000000000001";

describe("kontak", () => {
  it("n'accepte qu'un identifiant d'annonce (UUID)", () => {
    expect(estIdAnnonce(ID)).toBe(true);
    expect(estIdAnnonce("abc")).toBe(false);
    expect(estIdAnnonce(`${ID}/../x`)).toBe(false);
  });

  it("renvoie vers la connexion puis vers le contact", () => {
    expect(cheminConnexion(ID)).toBe(`/konekte?next=%2Fkontak%2F${ID}`);
  });

  it("traduit chaque code d'erreur de contact_vendeur", () => {
    expect(cheminApresErreur(ID, "MP001")).toBe(cheminConnexion(ID));
    expect(cheminApresErreur(ID, "MP002")).toBe(`/anons/${ID}?kontak=limit`);
    expect(cheminApresErreur(ID, "MP003")).toBe(`/anons/${ID}`);
    expect(cheminApresErreur(ID, "MP004")).toBe(`/anons/${ID}?kontak=san-nimewo`);
    expect(cheminApresErreur(ID, "42501")).toBe(`/anons/${ID}?kontak=ere`);
    expect(cheminApresErreur(ID, undefined)).toBe(`/anons/${ID}?kontak=ere`);
  });
});
