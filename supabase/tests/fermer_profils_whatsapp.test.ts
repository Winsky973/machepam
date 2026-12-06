import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261206030000_fermer_profils_whatsapp.sql";
const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

describe("migration fermer_profils_whatsapp", () => {
  let db: PGlite;

  beforeAll(async () => {
    // Avant : A a changé son numéro par le nouveau code (contacts_vendeur) ;
    // B n'a qu'un numéro dans profils, que le pont n'aurait pas copié.
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`
        insert into auth.users (id) values ('${A}'), ('${B}');
        update public.profils set nom = 'A', whatsapp = '50937000000' where id = '${A}';
        update public.contacts_vendeur set whatsapp = '50937123456' where utilisateur_id = '${A}';
        alter table public.profils disable trigger recopier_whatsapp;
        update public.profils set nom = 'B', whatsapp = '50938000000' where id = '${B}';
      `);
    });
  }, 60_000);

  it("supprime la colonne profils.whatsapp", async () => {
    await expect(db.query("select whatsapp from public.profils")).rejects.toThrow(/does not exist/);
  });

  it("garde le numéro le plus récent et recopie les oubliés", async () => {
    const r = await db.query(`select utilisateur_id, whatsapp from public.contacts_vendeur order by utilisateur_id`);
    expect(r.rows).toEqual([
      { utilisateur_id: A, whatsapp: "50937123456" },
      { utilisateur_id: B, whatsapp: "50938000000" },
    ]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("laisse anon lire le nom des vendeurs, et une colonne ajoutée plus tard n'est pas publique", async () => {
    const r = await commeRole(db, "anon", null, `select nom from public.profils where id = '${A}'`);
    expect(r.rows).toEqual([{ nom: "A" }]);
    await db.exec("alter table public.profils add column essai_prive text");
    try {
      await expect(commeRole(db, "anon", null, "select essai_prive from public.profils")).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await db.exec("alter table public.profils drop column essai_prive");
    }
  });

  it("laisse un compte changer son nom, et seulement son nom", async () => {
    await commeRole(db, "authenticated", A, `update public.profils set nom = 'A2' where id = '${A}'`);
    const r = await db.query(`select nom from public.profils where id = '${A}'`);
    expect(r.rows).toEqual([{ nom: "A2" }]);
    await expect(
      commeRole(db, "authenticated", A, `update public.profils set cree_le = now() where id = '${A}'`),
    ).rejects.toThrow(/permission denied/);
  });

  it("garde la fonction contact_vendeur fonctionnelle", async () => {
    await db.exec(`insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune)
      values ('10000000-0000-0000-0000-000000000001', '${A}', 'Moto Honda 125', 1500, 'USD', 'machin', 'Lwès', 'Pòtoprens')`);
    const r = await commeRole(db, "authenticated", B, `select whatsapp from public.contact_vendeur('10000000-0000-0000-0000-000000000001')`);
    expect(r.rows).toEqual([{ whatsapp: "50937123456" }]);
  });
});
