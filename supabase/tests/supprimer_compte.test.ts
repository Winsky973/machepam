import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261207010000_supprimer_compte.sql";
const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ANNONCE_A = "10000000-0000-0000-0000-00000000000a";
const ANNONCE_B = "10000000-0000-0000-0000-00000000000b";

const compter = async (db: PGlite, table: string, condition: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${table} where ${condition}`)).rows[0].n;

describe("migration supprimer_compte", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    // A vend une annonce et a contacté B ; B a contacté A
    await db.exec(`
      insert into auth.users (id) values ('${A}'), ('${B}');
      insert into public.contacts_vendeur (utilisateur_id, whatsapp) values ('${A}', '50937123456'), ('${B}', '50938123456');
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
        ('${ANNONCE_A}', '${A}', 'Moto Honda 125', 1500, 'USD', 'moto', 'lwes', 'Dèlma'),
        ('${ANNONCE_B}', '${B}', 'Telefòn Samsung', 9000, 'HTG', 'telefon', 'lwes', 'Dèlma');
      insert into public.evenements_contact (annonce_id, acheteur_id) values ('${ANNONCE_B}', '${A}'), ('${ANNONCE_A}', '${B}');
      insert into storage.objects (bucket_id, name) values ('foto', '${A}/x.webp'), ('foto', '${B}/y.webp');
    `);
  }, 60_000);

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("laisse chacun lister ses photos, et seulement les siennes", async () => {
    const r = await commeRole(db, "authenticated", A, "select name from storage.objects");
    expect(r.rows).toEqual([{ name: `${A}/x.webp` }]);
  });

  it("refuse l'appel sans compte", async () => {
    await expect(commeRole(db, "anon", null, "select public.supprimer_mon_compte()")).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "authenticated", null, "select public.supprimer_mon_compte()")).rejects.toThrow(
      /connexion requise/,
    );
  });

  it("supprime le compte connecté et toutes ses données, rien d'autre", async () => {
    await commeRole(db, "authenticated", A, "select public.supprimer_mon_compte()");

    expect(await compter(db, "auth.users", `id = '${A}'`)).toBe(0);
    expect(await compter(db, "public.profils", `id = '${A}'`)).toBe(0);
    expect(await compter(db, "public.contacts_vendeur", `utilisateur_id = '${A}'`)).toBe(0);
    expect(await compter(db, "public.annonces", `vendeur_id = '${A}'`)).toBe(0);
    expect(await compter(db, "public.evenements_contact", `acheteur_id = '${A}' or annonce_id = '${ANNONCE_A}'`)).toBe(0);

    // B n'est pas touché
    expect(await compter(db, "auth.users", `id = '${B}'`)).toBe(1);
    expect(await compter(db, "public.annonces", `id = '${ANNONCE_B}'`)).toBe(1);
    expect(await compter(db, "public.contacts_vendeur", `utilisateur_id = '${B}'`)).toBe(1);
  });
});
