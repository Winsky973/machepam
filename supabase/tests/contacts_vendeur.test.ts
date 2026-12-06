import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261206010000_contacts_vendeur.sql";
const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

describe("migration contacts_vendeur", () => {
  let db: PGlite;

  beforeAll(async () => {
    // Avant la migration : A a un numéro dans profils (comme en production), B n'en a pas
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`insert into auth.users (id) values ('${A}'), ('${B}');
        update public.profils set nom = 'A', whatsapp = '50937123456' where id = '${A}';`);
    });
  }, 60_000);

  it("recopie les numéros existants", async () => {
    const r = await db.query(`select whatsapp from public.contacts_vendeur where utilisateur_id = '${A}'`);
    expect(r.rows).toEqual([{ whatsapp: "50937123456" }]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("refuse toute lecture à anon", async () => {
    await expect(commeRole(db, "anon", null, "select * from public.contacts_vendeur")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("ne montre à un compte que son propre numéro", async () => {
    const parB = await commeRole(db, "authenticated", B, "select * from public.contacts_vendeur");
    expect(parB.rows).toHaveLength(0);
    const parA = await commeRole(db, "authenticated", A, "select whatsapp from public.contacts_vendeur");
    expect(parA.rows).toEqual([{ whatsapp: "50937123456" }]);
  });

  it("empêche de créer un contact au nom d'un autre", async () => {
    await expect(
      commeRole(db, "authenticated", B, `insert into public.contacts_vendeur (utilisateur_id, whatsapp) values ('${A}', '50900000000')`),
    ).rejects.toThrow(/row-level security/);
  });

  it("laisse un compte créer son propre contact, mais pas écrire verifie_le", async () => {
    await commeRole(db, "authenticated", B, `insert into public.contacts_vendeur (utilisateur_id, whatsapp) values ('${B}', '50938000000')`);
    await expect(
      commeRole(db, "authenticated", B, `update public.contacts_vendeur set verifie_le = now() where utilisateur_id = '${B}'`),
    ).rejects.toThrow(/permission denied/);
  });

  it("refuse un numéro mal formé", async () => {
    await expect(
      commeRole(db, "authenticated", A, `update public.contacts_vendeur set whatsapp = '12' where utilisateur_id = '${A}'`),
    ).rejects.toThrow(/check constraint/);
  });

  it("recopie un numéro encore enregistré dans profils par l'ancien code", async () => {
    await commeRole(db, "authenticated", A, `update public.profils set whatsapp = '50931111111' where id = '${A}'`);
    const r = await db.query(`select whatsapp from public.contacts_vendeur where utilisateur_id = '${A}'`);
    expect(r.rows).toEqual([{ whatsapp: "50931111111" }]);
  });
});
