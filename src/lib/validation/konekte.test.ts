import { describe, expect, it } from "vitest";
import { schemaCode, schemaEmail } from "./konekte";

describe("schemaEmail", () => {
  it("normalise l'adresse", () => {
    expect(schemaEmail.parse("  Jean@Gmail.COM ")).toBe("jean@gmail.com");
  });

  it("refuse une adresse invalide, avec un message en kreyòl", () => {
    const r = schemaEmail.safeParse("jean@");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("email"); // code, traduit par validation.email
  });
});

describe("schemaCode", () => {
  it("accepte 6 chiffres, même collés avec des espaces", () => {
    expect(schemaCode.parse("123456")).toBe("123456");
    expect(schemaCode.parse(" 123 456 ")).toBe("123456");
  });

  it("refuse le reste", () => {
    for (const k of ["12345", "1234567", "12a456", ""]) expect(schemaCode.safeParse(k).success).toBe(false);
  });
});
