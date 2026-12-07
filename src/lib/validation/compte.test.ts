import { describe, expect, it } from "vitest";
import { confirmationValide } from "./compte";

describe("confirmationValide", () => {
  it("accepte EFASE, sans tenir compte de la casse ni des espaces", () => {
    expect(confirmationValide("EFASE")).toBe(true);
    expect(confirmationValide(" efase ")).toBe(true);
  });

  it("refuse le reste", () => {
    for (const s of ["", "EFAS", "efase kont", "oui"]) expect(confirmationValide(s)).toBe(false);
  });
});
