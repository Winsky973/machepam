import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208060000_reglages.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

let db: PGlite;

const publier = () =>
  commeRole(
    db,
    "authenticated",
    VENDEUR,
    `insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
     values ('${VENDEUR}', 'Telefòn Samsung A14', 9000, 'HTG', 'telefon', 'lwes', 'Kafou')`,
  );

async function codeErreur(promesse: Promise<unknown>) {
  try {
    await promesse;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return "aucune erreur";
}

// En propriétaire, sans compte connecté (comme l'éditeur SQL)
const editeur = (sql: string) => db.exec(`select set_config('request.jwt.claim.sub', '', false); ${sql}`);

describe("migration reglages", () => {
  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`insert into auth.users (id) values ('${VENDEUR}')`);
  }, 60_000);

  beforeEach(() =>
    editeur(`
      delete from public.annonces;
      delete from public.journal_publications;
      update public.reglages set valeur = 10 where cle = 'max_annonces_actives';
      update public.reglages set valeur = 5 where cle = 'max_publications_jour';
    `),
  );

  it("reprend les limites d'origine, 10 actives et 5 par jour", async () => {
    const r = await commeRole(db, "authenticated", VENDEUR, `select max_actives, max_par_jour from public.mon_quota()`);
    expect(r.rows).toEqual([{ max_actives: 10, max_par_jour: 5 }]);
  });

  it("applique tout de suite une limite changée dans l'éditeur SQL", async () => {
    await editeur(`update public.reglages set valeur = 2 where cle = 'max_publications_jour'`);
    await publier();
    await publier();
    expect(await codeErreur(publier())).toBe("MP010");

    await editeur(`
      update public.reglages set valeur = 50 where cle = 'max_publications_jour';
      update public.reglages set valeur = 3 where cle = 'max_annonces_actives';
    `);
    await publier();
    expect(await codeErreur(publier())).toBe("MP009");
    const r = await commeRole(db, "authenticated", VENDEUR, `select max_actives, max_par_jour from public.mon_quota()`);
    expect(r.rows).toEqual([{ max_actives: 3, max_par_jour: 50 }]);
  });

  it("date chaque modification", async () => {
    await editeur(`update public.reglages set modifie_le = '2020-01-01' where cle = 'max_annonces_actives'`);
    const r = await db.query<{ recent: boolean }>(
      `select modifie_le > now() - interval '1 minute' as recent from public.reglages where cle = 'max_annonces_actives'`,
    );
    expect(r.rows).toEqual([{ recent: true }]);
  });

  it("refuse une limite nulle ou négative", async () => {
    await expect(editeur(`update public.reglages set valeur = 0 where cle = 'max_annonces_actives'`)).rejects.toThrow(
      /check/,
    );
  });

  it("garde la valeur d'origine si une ligne est effacée par erreur", async () => {
    await editeur(`delete from public.reglages where cle = 'max_annonces_actives'`);
    const r = await commeRole(db, "authenticated", VENDEUR, `select max_actives from public.mon_quota()`);
    expect(r.rows).toEqual([{ max_actives: 10 }]);
    await db.exec(lireMigration(MIGRATION)); // la remet
  });

  it("se lit par tous, ne s'écrit pas par l'API", async () => {
    const r = await commeRole(db, "anon", null, `select count(*)::int as n from public.reglages`);
    expect(r.rows).toEqual([{ n: 2 }]);
    await expect(
      commeRole(db, "authenticated", VENDEUR, `update public.reglages set valeur = 1000 where cle = 'max_annonces_actives'`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "authenticated", VENDEUR, `select public.reglage('max_annonces_actives', 1)`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("peut être rejouée sans écraser une valeur modifiée", async () => {
    await editeur(`update public.reglages set valeur = 25 where cle = 'max_annonces_actives'`);
    await db.exec(lireMigration(MIGRATION));
    const r = await db.query(`select valeur from public.reglages where cle = 'max_annonces_actives'`);
    expect(r.rows).toEqual([{ valeur: 25 }]);
  });
});
