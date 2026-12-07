import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208050000_limites_publication.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const AUTRE = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

let db: PGlite;

const publier = (qui = VENDEUR) =>
  commeRole(
    db,
    "authenticated",
    qui,
    `insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
     values ('${qui}', 'Telefòn Samsung A14', 9000, 'HTG', 'telefon', 'lwes', 'Kafou') returning id`,
  );

async function codeErreur(promesse: Promise<unknown>) {
  try {
    await promesse;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return "aucune erreur";
}

// Prépare des annonces en propriétaire, sans compte connecté (comme l'éditeur SQL)
async function preparer(sql: string) {
  await db.exec(`select set_config('request.jwt.claim.sub', '', false); ${sql}`);
}

// n annonces actives et j publications dans les dernières 24 h pour VENDEUR
async function situation(actives: number, publieesRecemment: number) {
  await preparer(`
    delete from public.annonces;
    delete from public.journal_publications;
    insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
    select '${VENDEUR}', 'Annonce ' || i, 1000, 'HTG', 'telefon', 'lwes', 'Kafou' from generate_series(1, ${actives}) i;
    insert into public.journal_publications (vendeur_id, cree_le)
    select '${VENDEUR}', now() - interval '1 hour' from generate_series(1, ${publieesRecemment});
  `);
}

describe("migration limites_publication", () => {
  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`insert into auth.users (id) values ('${VENDEUR}'), ('${AUTRE}')`);
  }, 60_000);

  beforeEach(() => situation(0, 0));

  it("reprend dans le journal les publications des dernières 24 h", async () => {
    // Une publication récente et une d'il y a 3 jours, avant la migration
    const neuve = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`
        insert into auth.users (id) values ('${VENDEUR}');
        insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune) values
          ('${VENDEUR}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma'),
          ('${VENDEUR}', 'Telefòn iPhone 12', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma');
        update public.annonces set cree_le = now() - interval '3 days' where titre = 'Telefòn iPhone 12';
      `);
    });
    const r = await neuve.query<{ n: number }>(`select count(*)::int as n from public.journal_publications`);
    expect(r.rows[0].n).toBe(1);
    await neuve.close();
  }, 60_000);

  it("laisse publier et note chaque publication", async () => {
    await publier();
    const r = await db.query<{ n: number }>(`select count(*)::int as n from public.journal_publications`);
    expect(r.rows[0].n).toBe(1);
  });

  it("refuse une 11e annonce active", async () => {
    await situation(10, 0);
    expect(await codeErreur(publier())).toBe("MP009");
    await situation(9, 0);
    await expect(publier()).resolves.toBeDefined();
  });

  it("refuse une 6e publication en 24 h, même après avoir effacé les précédentes", async () => {
    for (let i = 0; i < 5; i++) await publier();
    await preparer(`delete from public.annonces`);
    expect(await codeErreur(publier())).toBe("MP010");
  });

  it("compte sur 24 heures glissantes", async () => {
    await situation(0, 5);
    await preparer(`update public.journal_publications set cree_le = now() - interval '25 hours'`);
    await expect(publier()).resolves.toBeDefined();
  });

  it("ne mélange pas les comptes", async () => {
    await situation(10, 5);
    await expect(publier(AUTRE)).resolves.toBeDefined();
  });

  it("ne compte ni les vendues ni les expirées, mais les bloque au retour", async () => {
    await situation(10, 0);
    await preparer(`
      update public.annonces set statut = 'vann' where titre = 'Annonce 1';
      update public.annonces set statut = 'ekspire', expire_le = now() - interval '1 day' where titre = 'Annonce 2';
    `);
    // 8 actives : 2 places
    await publier();
    const [vendue] = (await db.query<{ id: string }>(`select id from public.annonces where titre = 'Annonce 1'`)).rows;
    const [expiree] = (await db.query<{ id: string }>(`select id from public.annonces where titre = 'Annonce 2'`)).rows;
    await commeRole(db, "authenticated", VENDEUR, `update public.annonces set statut = 'aktif' where id = '${vendue.id}'`);
    // 10 actives : ni remise en vente, ni renouvellement
    await commeRole(db, "authenticated", VENDEUR, `update public.annonces set statut = 'vann' where id = '${vendue.id}'`);
    await publier();
    expect(
      await codeErreur(
        commeRole(db, "authenticated", VENDEUR, `update public.annonces set statut = 'aktif' where id = '${vendue.id}'`),
      ),
    ).toBe("MP009");
    expect(
      await codeErreur(commeRole(db, "authenticated", VENDEUR, `select public.renouveler_annonce('${expiree.id}')`)),
    ).toBe("MP009");
  });

  it("laisse modifier une annonce active quand la limite est atteinte", async () => {
    await situation(10, 5);
    const r = await commeRole(
      db,
      "authenticated",
      VENDEUR,
      `update public.annonces set titre = 'Annonce modifiée' where titre = 'Annonce 1' returning titre`,
    );
    expect(r.rows).toEqual([{ titre: "Annonce modifiée" }]);
  });

  it("donne au vendeur ses compteurs, et à personne d'autre", async () => {
    await situation(3, 2);
    const r = await commeRole(db, "authenticated", VENDEUR, `select * from public.mon_quota()`);
    expect(r.rows).toEqual([{ actives: 3, publiees_24h: 2, max_actives: 10, max_par_jour: 5 }]);
    const autre = await commeRole(db, "authenticated", AUTRE, `select actives from public.mon_quota()`);
    expect(autre.rows).toEqual([{ actives: 0 }]);
    await expect(commeRole(db, "anon", null, `select * from public.mon_quota()`)).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "authenticated", AUTRE, `select * from public.quota_publication('${VENDEUR}')`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "authenticated", VENDEUR, `select * from public.journal_publications`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("ne limite pas l'éditeur SQL ni pg_cron (sans compte connecté)", async () => {
    await situation(10, 5);
    await expect(
      preparer(`insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
        values ('${VENDEUR}', 'Annonce de reprise', 1000, 'HTG', 'telefon', 'lwes', 'Kafou')`),
    ).resolves.toBeUndefined();
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
