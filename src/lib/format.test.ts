import { describe, expect, it } from "vitest";
import { equivalentPrix, formatPrix, initiales, libellePrix, lienWhatsApp, normaliserWhatsApp } from "./format";
import { ht } from "@/messages/ht";

const NBSP = " "; // espace insécable avant la devise
const FINE = " "; // espace fine insécable de Intl fr-FR entre les milliers

describe("formatPrix", () => {
  it("affiche les gourdes avec séparateur de milliers", () => {
    expect(formatPrix(38000, "HTG", "ht")).toBe(`38${FINE}000${NBSP}HTG`);
  });

  it("affiche les dollars US", () => {
    expect(formatPrix(290, "USD", "ht")).toBe(`290${NBSP}$${NBSP}US`);
  });

  it("ne coupe jamais le prix : aucune espace ordinaire", () => {
    expect(formatPrix(1250000, "HTG", "ht")).not.toContain(" ");
  });

  it("suit l'usage de la langue pour les milliers", () => {
    expect(formatPrix(38000, "HTG", "fr")).toBe(formatPrix(38000, "HTG", "ht"));
    expect(formatPrix(1250000, "HTG", "en")).toBe(`1,250,000${NBSP}HTG`);
  });
});

describe("equivalentPrix", () => {
  it("convertit dans l'autre devise, arrondi", () => {
    expect(equivalentPrix(1500, "USD", 132.5, "ht")).toBe(formatPrix(198800, "HTG", "ht"));
    expect(equivalentPrix(38000, "HTG", 131, "ht")).toBe(formatPrix(290, "USD", "ht"));
  });

  it("ne dit rien sans taux ou pour un prix nul", () => {
    expect(equivalentPrix(1500, "USD", 0, "ht")).toBeNull();
    expect(equivalentPrix(1500, "USD", Number.NaN, "ht")).toBeNull();
    expect(equivalentPrix(0, "HTG", 131, "ht")).toBeNull();
  });
});

describe("libellePrix", () => {
  it("affiche « Gratis » pour un don, le prix sinon", () => {
    expect(libellePrix({ prix: 0, devise: "HTG", gratuit: true }, ht.common.free, "ht")).toBe("Gratis");
    expect(libellePrix({ prix: 290, devise: "USD", gratuit: false }, ht.common.free, "ht")).toBe(formatPrix(290, "USD", "ht"));
  });
});

describe("normaliserWhatsApp", () => {
  it("ajoute 509 à un numéro haïtien à 8 chiffres", () => {
    expect(normaliserWhatsApp("3712 3456")).toBe("50937123456");
    expect(normaliserWhatsApp("3712-3456")).toBe("50937123456");
  });

  it("garde un numéro déjà au format international", () => {
    expect(normaliserWhatsApp("+509 3712 3456")).toBe("50937123456");
    expect(normaliserWhatsApp("00509 3712 3456")).toBe("50937123456");
    expect(normaliserWhatsApp("1 (305) 555-0100")).toBe("13055550100");
  });

  it("refuse les saisies invalides", () => {
    expect(normaliserWhatsApp("")).toBeNull();
    expect(normaliserWhatsApp("1234")).toBeNull();
    expect(normaliserWhatsApp("9712 3456")).toBeNull(); // 8 chiffres ne commençant pas par 2 à 5
    expect(normaliserWhatsApp("1234567890123456")).toBeNull(); // plus de 15 chiffres
  });
});

describe("lienWhatsApp", () => {
  it("vise wa.me avec un message pré-rempli contenant le titre", () => {
    const lien = new URL(lienWhatsApp("50937123456", "Moto Haojue 125", ht.whatsapp.message));
    expect(lien.origin).toBe("https://wa.me");
    expect(lien.pathname).toBe("/50937123456");
    expect(lien.searchParams.get("text")).toContain("“Moto Haojue 125”");
  });
});

describe("initiales", () => {
  it("prend les deux premiers mots du nom", () => {
    expect(initiales("Jean Pierre Louis")).toBe("JP");
    expect(initiales("  élise  ")).toBe("É");
  });
  it("se rabat sur l'email, puis sur « ? »", () => {
    expect(initiales("", "marie@example.com")).toBe("M");
    expect(initiales(null)).toBe("?");
  });
});
