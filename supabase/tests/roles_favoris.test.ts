import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208120000_roles_favoris.sql";
const ALICE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const MODO = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";

const estModerateur = (db: PGlite, sub: string | null) =>
  commeRole(db, sub ? "authenticated" : "anon", sub, `select public.is_moderator() as m`).then((r) => r.rows[0].m);

describe("migration roles_favoris", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`
      insert into auth.users (id) values ('${ALICE}'), ('${BOB}'), ('${MODO}');
      insert into public.profils (id) values ('${ALICE}'), ('${BOB}'), ('${MODO}') on conflict do nothing;
      update public.profils set role = 'moderator' where id = '${MODO}';
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
        ('${MOTO}', '${BOB}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma'),
        ('${TELEFON}', '${BOB}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma');
    `);
  }, 60_000);

  it("donne le rôle user par défaut, et refuse un rôle inconnu", async () => {
    const r = await db.query(`select role, banni from public.profils where id = '${ALICE}'`);
    expect(r.rows).toEqual([{ role: "user", banni: false }]);
    await expect(db.query(`update public.profils set role = 'chef' where id = '${ALICE}'`)).rejects.toThrow(
      /profils_role_valide/,
    );
  });

  it("is_moderator : vrai pour un modérateur non banni seulement", async () => {
    expect(await estModerateur(db, MODO)).toBe(true);
    expect(await estModerateur(db, ALICE)).toBe(false);
    expect(await estModerateur(db, null)).toBe(false);
    await db.exec(`update public.profils set banni = true where id = '${MODO}'`);
    expect(await estModerateur(db, MODO)).toBe(false);
    await db.exec(`update public.profils set banni = false where id = '${MODO}'`);
  });

  it("interdit de se donner un rôle ou de lire les rôles par l'API", async () => {
    await expect(
      commeRole(db, "authenticated", ALICE, `update public.profils set role = 'admin' where id = '${ALICE}'`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "authenticated", ALICE, `update public.profils set banni = false where id = '${ALICE}'`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "anon", null, `select role from public.profils`)).rejects.toThrow(/permission denied/);
    // Le nom reste modifiable
    await expect(
      commeRole(db, "authenticated", ALICE, `update public.profils set nom = 'Alice' where id = '${ALICE}'`),
    ).resolves.toBeDefined();
  });

  it("enregistre un favori une seule fois, pour le compte connecté", async () => {
    await commeRole(db, "authenticated", ALICE, `insert into public.favoris (annonce_id) values ('${MOTO}')`);
    await expect(
      commeRole(db, "authenticated", ALICE, `insert into public.favoris (annonce_id) values ('${MOTO}')`),
    ).rejects.toThrow(/duplicate key/);
    const r = await db.query(`select utilisateur_id, annonce_id from public.favoris`);
    expect(r.rows).toEqual([{ utilisateur_id: ALICE, annonce_id: MOTO }]);
  });

  it("ne montre et ne laisse toucher à chacun que ses favoris", async () => {
    await commeRole(db, "authenticated", BOB, `insert into public.favoris (annonce_id) values ('${TELEFON}')`);
    const vusParAlice = await commeRole(db, "authenticated", ALICE, `select annonce_id from public.favoris`);
    expect(vusParAlice.rows).toEqual([{ annonce_id: MOTO }]);
    // Alice ne peut ni ajouter au nom de Bob, ni retirer un favori de Bob
    await expect(
      commeRole(db, "authenticated", ALICE, `insert into public.favoris (utilisateur_id, annonce_id) values ('${BOB}', '${MOTO}')`),
    ).rejects.toThrow(/row-level security/);
    await commeRole(db, "authenticated", ALICE, `delete from public.favoris where utilisateur_id = '${BOB}'`);
    expect((await db.query(`select count(*)::int as n from public.favoris where utilisateur_id = '${BOB}'`)).rows).toEqual([{ n: 1 }]);
    // Sans compte : rien
    await expect(commeRole(db, "anon", null, `select * from public.favoris`)).rejects.toThrow(/permission denied/);
  });

  it("efface les favoris d'une annonce supprimée", async () => {
    await db.exec(`delete from public.annonces where id = '${TELEFON}'`);
    expect((await db.query(`select count(*)::int as n from public.favoris where annonce_id = '${TELEFON}'`)).rows).toEqual([{ n: 0 }]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});

describe("migration favoris_auth_users", () => {
  it("relie favoris à auth.users, plus à profils (un seul chemin annonces → profils pour l'API)", async () => {
    const db = await baseNeuve("20261208130000_favoris_auth_users.sql");
    const r = await db.query<{ cible: string }>(`
      select confrelid::regclass::text as cible from pg_constraint
      where conrelid = 'public.favoris'::regclass and contype = 'f' order by 1`);
    expect(r.rows.map((l) => l.cible)).toEqual(["annonces", "auth.users"]);
    // Supprimer le compte efface ses favoris
    await db.exec(`
      insert into auth.users (id) values ('${ALICE}'), ('${BOB}');
      insert into public.profils (id) values ('${ALICE}'), ('${BOB}') on conflict do nothing;
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune)
        values ('${MOTO}', '${BOB}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma');
      insert into public.favoris (utilisateur_id, annonce_id) values ('${ALICE}', '${MOTO}');
      delete from auth.users where id = '${ALICE}';
    `);
    expect((await db.query(`select count(*)::int as n from public.favoris`)).rows).toEqual([{ n: 0 }]);
    await expect(db.exec(lireMigration("20261208130000_favoris_auth_users.sql"))).resolves.toBeDefined();
  }, 60_000);
});
