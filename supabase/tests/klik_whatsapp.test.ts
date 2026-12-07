import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208070000_klik_whatsapp.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const AUTRE_VENDEUR = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ACHETEUR = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";
const AUTRE = "10000000-0000-0000-0000-000000000003";

const appel = `select annonce_id, klik from public.klik_mes_annonces() order by annonce_id`;

describe("migration klik_whatsapp", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`
      insert into auth.users (id) values ('${VENDEUR}'), ('${AUTRE_VENDEUR}'), ('${ACHETEUR}');
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
        ('${MOTO}', '${VENDEUR}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma'),
        ('${TELEFON}', '${VENDEUR}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma'),
        ('${AUTRE}', '${AUTRE_VENDEUR}', 'Machin Toyota', 1000, 'USD', 'machin', 'lwes', 'Dèlma');
      insert into public.evenements_contact (annonce_id, acheteur_id) values
        ('${MOTO}', '${ACHETEUR}'), ('${MOTO}', '${ACHETEUR}'), ('${MOTO}', '${AUTRE_VENDEUR}'),
        ('${AUTRE}', '${ACHETEUR}');
    `);
  }, 60_000);

  it("donne au vendeur le total de ses annonces, sans les annonces sans clic", async () => {
    const r = await commeRole(db, "authenticated", VENDEUR, appel);
    expect(r.rows).toEqual([{ annonce_id: MOTO, klik: 3 }]);
  });

  it("ne montre jamais les chiffres d'un autre vendeur", async () => {
    const r = await commeRole(db, "authenticated", AUTRE_VENDEUR, appel);
    expect(r.rows).toEqual([{ annonce_id: AUTRE, klik: 1 }]);
    const sansCompte = await commeRole(db, "authenticated", null, appel);
    expect(sansCompte.rows).toEqual([]);
  });

  it("refuse anon et garde le journal fermé", async () => {
    await expect(commeRole(db, "anon", null, appel)).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "authenticated", VENDEUR, `select * from public.evenements_contact`),
    ).rejects.toThrow(/permission denied/);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
