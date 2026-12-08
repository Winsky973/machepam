import { describe, expect, it } from "vitest";
import { ekonomiActive, lireChoix } from "./ekonomi";

describe("ekonomiActive", () => {
  it("suit le choix de la personne avant le réglage du téléphone", () => {
    expect(ekonomiActive("1", false)).toBe(true);
    expect(ekonomiActive("0", true)).toBe(false);
  });

  it("sans choix, suit le réglage du téléphone (Save-Data)", () => {
    expect(ekonomiActive(undefined, true)).toBe(true);
    expect(ekonomiActive(undefined, false)).toBe(false);
    expect(ekonomiActive(undefined, undefined)).toBe(false);
    expect(ekonomiActive("autre", undefined)).toBe(false);
  });
});

describe("lireChoix", () => {
  it("trouve le cookie parmi les autres", () => {
    expect(lireChoix("a=1; ekonomi=1; b=2")).toBe("1");
    expect(lireChoix("ekonomi=0")).toBe("0");
    expect(lireChoix("")).toBeUndefined();
    expect(lireChoix("pa-ekonomi=1")).toBeUndefined();
  });
});
