import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208030000_huit_photos.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

const photos = (n: number) =>
  `array[${Array.from({ length: n }, (_, i) => `'${VENDEUR}/p${i}-gwo.webp'`).join(", ")}]::text[]`;

const insertion = (n: number) => `
  insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune, photos)
  values ('${VENDEUR}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', ${photos(n)})
  returning cardinality(photos) as n`;

describe("migration huit_photos", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`insert into auth.users (id) values ('${VENDEUR}')`);
  }, 60_000);

  it("remplace l'ancienne limite de 5 photos", async () => {
    const r = await db.query(
      `select conname from pg_constraint where conrelid = 'public.annonces'::regclass and contype = 'c' and conname like 'annonces_%photos%'`,
    );
    expect(r.rows).toEqual([{ conname: "annonces_huit_photos" }]);
  });

  it("accepte 8 photos, refuse la neuvième", async () => {
    const r = await commeRole(db, "authenticated", VENDEUR, insertion(8));
    expect(r.rows).toEqual([{ n: 8 }]);
    await expect(commeRole(db, "authenticated", VENDEUR, insertion(9))).rejects.toThrow(/annonces_huit_photos/);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
