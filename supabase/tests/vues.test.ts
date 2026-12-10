import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261210000000_vues.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const AUTRE_VENDEUR = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ACHETEUR = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";
const AUTRE = "10000000-0000-0000-0000-000000000003";
const VANN = "10000000-0000-0000-0000-000000000004";
const EKSPIRE = "10000000-0000-0000-0000-000000000005";
const INKONI = "10000000-0000-0000-0000-000000000009";

const vue = (annonce: string, ip = "") => `select public.compter_vue('${annonce}', '${ip}')`;
const lecture = `select annonce_id, vues from public.vues_mes_annonces() order by annonce_id`;

describe("migration vues", () => {
  let db: PGlite;

  const total = async (annonce: string) =>
    (await db.query<{ total: number }>(`select total from public.vues_annonces where annonce_id = '${annonce}'`))
      .rows[0]?.total ?? 0;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`
      insert into auth.users (id) values ('${VENDEUR}'), ('${AUTRE_VENDEUR}'), ('${ACHETEUR}');
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
        ('${MOTO}', '${VENDEUR}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma'),
        ('${TELEFON}', '${VENDEUR}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma'),
        ('${AUTRE}', '${AUTRE_VENDEUR}', 'Machin Toyota', 1000, 'USD', 'machin', 'lwes', 'Dèlma'),
        ('${VANN}', '${VENDEUR}', 'Frijidè', 1000, 'HTG', 'elektwonik', 'lwes', 'Dèlma'),
        ('${EKSPIRE}', '${VENDEUR}', 'Bisiklèt', 1000, 'HTG', 'moto', 'lwes', 'Dèlma');
      update public.annonces set statut = 'vann' where id = '${VANN}';
      update public.annonces set expire_le = now() - interval '1 hour' where id = '${EKSPIRE}';
    `);
  }, 60_000);

  it("compte un visiteur sans compte une fois par jour et par adresse IP", async () => {
    await commeRole(db, "anon", null, vue(MOTO, "203.0.113.7"));
    await commeRole(db, "anon", null, vue(MOTO, "203.0.113.7"));
    await commeRole(db, "anon", null, vue(MOTO, "198.51.100.2"));
    expect(await total(MOTO)).toBe(2);
  });

  it("reconnaît un compte connecté par son compte, quelle que soit son IP", async () => {
    await commeRole(db, "authenticated", ACHETEUR, vue(MOTO, "203.0.113.7"));
    await commeRole(db, "authenticated", ACHETEUR, vue(MOTO, "192.0.2.50"));
    expect(await total(MOTO)).toBe(3);
  });

  it("ne compte ni le vendeur chez lui, ni une visite sans compte ni IP", async () => {
    await commeRole(db, "authenticated", VENDEUR, vue(MOTO, "192.0.2.99"));
    await commeRole(db, "anon", null, vue(MOTO));
    expect(await total(MOTO)).toBe(3);
  });

  it("ignore les annonces qui ne sont pas en ligne, sans erreur", async () => {
    for (const id of [VANN, EKSPIRE, INKONI]) {
      await expect(commeRole(db, "anon", null, vue(id, "203.0.113.7"))).resolves.toBeDefined();
      expect(await total(id)).toBe(0);
    }
  });

  it("ne garde que des empreintes, jamais l'IP ni le compte", async () => {
    const r = await db.query<{ empreinte: string }>(`select empreinte from public.vues_du_jour`);
    expect(r.rows.length).toBe(3);
    for (const { empreinte } of r.rows) expect(empreinte).toMatch(/^[0-9a-f]{64}$/);
  });

  it("donne au vendeur les totaux de ses seules annonces", async () => {
    await commeRole(db, "anon", null, vue(AUTRE, "203.0.113.7"));
    const r = await commeRole(db, "authenticated", VENDEUR, lecture);
    expect(r.rows).toEqual([{ annonce_id: MOTO, vues: 3 }]);
    const autre = await commeRole(db, "authenticated", AUTRE_VENDEUR, lecture);
    expect(autre.rows).toEqual([{ annonce_id: AUTRE, vues: 1 }]);
  });

  it("refuse la lecture à anon et garde les tables et la purge fermées", async () => {
    await expect(commeRole(db, "anon", null, lecture)).rejects.toThrow(/permission denied/);
    for (const sql of [
      `select * from public.vues_annonces`,
      `select * from public.vues_du_jour`,
      `update public.vues_annonces set total = 999`,
      `select public.purger_vues()`,
    ]) {
      await expect(commeRole(db, "authenticated", VENDEUR, sql)).rejects.toThrow(/permission denied/);
    }
  });

  it("purge les empreintes de plus de 2 jours sans toucher aux totaux", async () => {
    await db.exec(`
      insert into public.vues_du_jour (annonce_id, jour, empreinte)
      values ('${MOTO}', current_date - 5, 'ancienne');
      select public.purger_vues();
    `);
    const r = await db.query(`select 1 from public.vues_du_jour where empreinte = 'ancienne'`);
    expect(r.rows).toEqual([]);
    expect(await total(MOTO)).toBe(3);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
    expect(await total(MOTO)).toBe(3);
  });
});
