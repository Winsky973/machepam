import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, lireMigration } from "./banc";

const MIGRATION = "20261207020000_foto_webp.sql";

describe("migration foto_webp", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
  }, 60_000);

  it("n'accepte plus que le WebP, sans changer le reste du bucket", async () => {
    const r = await db.query("select public, file_size_limit::int as limite, allowed_mime_types from storage.buckets where id = 'foto'");
    expect(r.rows).toEqual([{ public: true, limite: 2097152, allowed_mime_types: ["image/webp"] }]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
