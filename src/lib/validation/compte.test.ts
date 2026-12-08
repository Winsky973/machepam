import { describe, expect, it } from "vitest";
import { confirmationValide } from "./compte";

describe("confirmationValide", () => {
  it("accepte EFASE, sans tenir compte de la casse ni des espaces", () => {
    expect(confirmationValide("EFASE", "EFASE")).toBe(true);
    expect(confirmationValide(" efase ", "EFASE")).toBe(true);
  });

  it("refuse le reste", () => {
    for (const s of ["", "EFAS", "efase kont", "oui"]) expect(confirmationValide(s, "EFASE")).toBe(false);
  });
});
