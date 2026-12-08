import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOTIFS_SIGNALEMENT, schemaSignalement } from "./signalement";

describe("schemaSignalement", () => {
  it("accepte un motif connu, sans commentaire", () => {
    expect(schemaSignalement.parse({ motif: "eskwokri", commentaire: "  " })).toEqual({
      motif: "eskwokri",
      commentaire: null,
    });
  });

  it("garde le commentaire, sans espaces autour", () => {
    expect(schemaSignalement.parse({ motif: "lot", commentaire: " Foto a pa pou li " }).commentaire).toBe(
      "Foto a pa pou li",
    );
  });

  it("refuse un motif inconnu ou absent et un commentaire trop long", () => {
    expect(schemaSignalement.safeParse({ motif: "pa-renmen", commentaire: "" }).success).toBe(false);
    expect(schemaSignalement.safeParse({ motif: undefined, commentaire: "" }).success).toBe(false);
    expect(schemaSignalement.safeParse({ motif: "lot", commentaire: "a".repeat(501) }).success).toBe(false);
  });

  it("a les mêmes motifs que la contrainte SQL", () => {
    const sql = readFileSync(
      join(import.meta.dirname, "../../../supabase/migrations/20261208140000_signalements.sql"),
      "utf8",
    );
    const liste = sql.match(/motif in \(([^)]+)\)/)?.[1].match(/'[^']+'/g)?.map((s) => s.slice(1, -1));
    expect(liste).toEqual(MOTIFS_SIGNALEMENT.map((m) => m.slug));
  });
});
