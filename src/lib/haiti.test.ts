import { describe, expect, it } from "vitest";
import { CATEGORIES, slugCategorieActuel } from "./haiti";

describe("slugCategorieActuel", () => {
  it("renvoie l'ancienne catégorie Tè vers kay-vann, laisse les autres", () => {
    expect(slugCategorieActuel("te")).toBe("kay-vann");
    expect(slugCategorieActuel("moto")).toBe("moto");
    expect(slugCategorieActuel("")).toBe("");
  });

  it("ne renvoie que vers une catégorie qui existe", () => {
    expect(CATEGORIES.some((c) => c.slug === slugCategorieActuel("te"))).toBe(true);
  });
});
