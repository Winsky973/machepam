import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208000000_annonces_champs.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const ANCIENNE = "10000000-0000-0000-0000-000000000001";

const insertion = (colonnes: string, valeurs: string) => `
  insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune${colonnes})
  values ('${VENDEUR}', 'Moto Honda 125', 1500, 'USD', 'moto', 'lwes', 'Dèlma'${valeurs})
  returning etat, quartier, a_debattre, gratuit`;

describe("migration annonces_champs", () => {
  let db: PGlite;

  beforeAll(async () => {
    // Une annonce publiée avant la migration doit rester valable
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`
        insert into auth.users (id) values ('${VENDEUR}');
        insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune)
        values ('${ANCIENNE}', '${VENDEUR}', 'Telefòn Samsung', 9000, 'HTG', 'telefon', 'lwes', 'Kafou');
      `);
    });
  }, 60_000);

  it("garde les annonces existantes, avec des valeurs par défaut", async () => {
    const r = await db.query(`select etat, quartier, a_debattre, gratuit from public.annonces where id = '${ANCIENNE}'`);
    expect(r.rows).toEqual([{ etat: null, quartier: null, a_debattre: false, gratuit: false }]);
  });

  it("laisse le vendeur publier avec les nouveaux champs", async () => {
    const r = await commeRole(
      db,
      "authenticated",
      VENDEUR,
      insertion(", etat, quartier, a_debattre", ", 'bon-eta', 'Dèlma 33', true"),
    );
    expect(r.rows).toEqual([{ etat: "bon-eta", quartier: "Dèlma 33", a_debattre: true, gratuit: false }]);
  });

  it("refuse un état inconnu", async () => {
    await expect(db.query(insertion(", etat", ", 'kase'"))).rejects.toThrow(/annonces_etat_valide/);
  });

  it("refuse un quartier trop long ou d'une lettre", async () => {
    await expect(db.query(insertion(", quartier", `, '${"a".repeat(61)}'`))).rejects.toThrow(/annonces_quartier_court/);
    await expect(db.query(insertion(", quartier", ", 'a'"))).rejects.toThrow(/annonces_quartier_court/);
  });

  it("exige un prix nul pour une annonce gratuite, sans « à débattre »", async () => {
    await expect(db.query(insertion(", gratuit", ", true"))).rejects.toThrow(/annonces_gratuit_coherent/);
    await expect(
      db.query(insertion(", gratuit, a_debattre", ", true, true").replace("1500", "0")),
    ).rejects.toThrow(/annonces_gratuit_coherent/);
    const r = await db.query(insertion(", gratuit", ", true").replace("1500", "0"));
    expect(r.rows).toEqual([{ etat: null, quartier: null, a_debattre: false, gratuit: true }]);
  });

  it("rend les nouveaux champs lisibles par anon sur une annonce active", async () => {
    const r = await commeRole(db, "anon", null, `select etat, gratuit from public.annonces where id = '${ANCIENNE}'`);
    expect(r.rows).toEqual([{ etat: null, gratuit: false }]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
