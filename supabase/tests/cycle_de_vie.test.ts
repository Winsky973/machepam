import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208040000_cycle_de_vie.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const AUTRE = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ANCIENNE = "10000000-0000-0000-0000-000000000001";
const A = "20000000-0000-0000-0000-000000000001";

const vendeur = (sql: string) => commeRole(db, "authenticated", VENDEUR, sql);

// Le code SQLSTATE d'une erreur (MP007, MP008…)
async function codeErreur(promesse: Promise<unknown>) {
  try {
    await promesse;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return "aucune erreur";
}

// Met l'annonce A dans un état donné, trigger coupé : simule le temps qui passe
// (une annonce encore « aktif » dont la date vient de passer).
async function etat(statut: string, expireDans: string) {
  await db.exec(`
    alter table public.annonces disable trigger cycle_de_vie;
    update public.annonces set statut = '${statut}', expire_le = now() + interval '${expireDans}' where id = '${A}';
    alter table public.annonces enable trigger cycle_de_vie;
  `);
}

const lire = async () =>
  (await db.query<{ statut: string; jours: number }>(
    `select statut, round(extract(epoch from expire_le - now()) / 86400)::int as jours from public.annonces where id = '${A}'`,
  )).rows[0];

let db: PGlite;

describe("migration cycle_de_vie", () => {
  beforeAll(async () => {
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`
        insert into auth.users (id) values ('${VENDEUR}'), ('${AUTRE}');
        insert into public.contacts_vendeur (utilisateur_id, whatsapp) values ('${VENDEUR}', '50937123456');
        insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, cree_le)
        values ('${ANCIENNE}', '${VENDEUR}', 'Telefòn Samsung', 9000, 'HTG', 'telefon', 'lwes', 'Kafou', now() - interval '20 days');
      `);
    });
    await db.exec(`
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune)
      values ('${A}', '${VENDEUR}', 'Moto Haojue 125', 185000, 'HTG', 'moto', 'lwes', 'Dèlma');
    `);
  }, 60_000);

  beforeEach(() => etat("aktif", "30 days"));

  it("donne 30 jours aux annonces déjà en ligne", async () => {
    const r = await db.query<{ jours: number }>(
      `select round(extract(epoch from expire_le - now()) / 86400)::int as jours from public.annonces where id = '${ANCIENNE}'`,
    );
    expect(r.rows[0].jours).toBe(30);
  });

  it("publie pour 30 jours, à la date du jour, quoi qu'envoie le vendeur", async () => {
    const r = await vendeur(`
      insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune, cree_le, expire_le)
      values ('${VENDEUR}', 'Telefòn iPhone 12', 38000, 'HTG', 'telefon', 'lwes', 'Dèlma', now() + interval '1 year', now() + interval '1 year')
      returning statut, (cree_le <= now()) as cree_aujourdhui,
        round(extract(epoch from expire_le - now()) / 86400)::int as jours`);
    expect(r.rows).toEqual([{ statut: "aktif", cree_aujourdhui: true, jours: 30 }]);
  });

  it("refuse de publier directement en vendue, cachée ou en revue", async () => {
    for (const statut of ["vann", "kache", "ap-verifye", "ekspire"]) {
      const r = vendeur(`
        insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune, statut)
        values ('${VENDEUR}', 'Telefòn iPhone 12', 38000, 'HTG', 'telefon', 'lwes', 'Dèlma', '${statut}')`);
      expect(await codeErreur(r)).toBe("MP007");
    }
  });

  it("empêche le vendeur de prolonger ou de remonter son annonce", async () => {
    await vendeur(`update public.annonces set expire_le = now() + interval '1 year', cree_le = now() + interval '1 day',
      titre = 'Moto Haojue 125 (nouvo pri)' where id = '${A}'`);
    const r = await db.query(`select titre, cree_le <= now() as cree_inchange from public.annonces where id = '${A}'`);
    expect(r.rows).toEqual([{ titre: "Moto Haojue 125 (nouvo pri)", cree_inchange: true }]);
    expect((await lire()).jours).toBe(30);
  });

  it("laisse marquer vendue et remettre en vente", async () => {
    await vendeur(`update public.annonces set statut = 'vann' where id = '${A}'`);
    expect((await lire()).statut).toBe("vann");
    await vendeur(`update public.annonces set statut = 'aktif' where id = '${A}'`);
    expect((await lire()).statut).toBe("aktif");
  });

  it("remet en expirée une annonce vendue remise en vente après sa date", async () => {
    await etat("vann", "-1 day");
    await vendeur(`update public.annonces set statut = 'aktif' where id = '${A}'`);
    expect((await lire()).statut).toBe("ekspire");
  });

  it("interdit au vendeur de sortir son annonce de kache, ap-verifye ou ekspire", async () => {
    for (const depart of ["kache", "ap-verifye", "ekspire"]) {
      await etat(depart, "10 days");
      expect(await codeErreur(vendeur(`update public.annonces set statut = 'aktif' where id = '${A}'`))).toBe("MP007");
      expect((await lire()).statut).toBe(depart);
    }
  });

  it("renouvelle dans les 3 derniers jours ou après expiration, pas avant", async () => {
    const renouveler = () => vendeur(`select public.renouveler_annonce('${A}')`);

    expect(await codeErreur(renouveler())).toBe("MP008"); // 30 jours restants

    await etat("aktif", "2 days");
    await renouveler();
    expect(await lire()).toEqual({ statut: "aktif", jours: 30 });

    await etat("ekspire", "-5 days");
    await renouveler();
    expect(await lire()).toEqual({ statut: "aktif", jours: 30 });

    await etat("kache", "-5 days");
    expect(await codeErreur(renouveler())).toBe("MP008");
  });

  it("ne renouvelle que ses propres annonces, et jamais sans compte", async () => {
    await etat("ekspire", "-1 day");
    expect(await codeErreur(commeRole(db, "authenticated", AUTRE, `select public.renouveler_annonce('${A}')`))).toBe("MP008");
    expect(await codeErreur(commeRole(db, "authenticated", null, `select public.renouveler_annonce('${A}')`))).toBe("MP001");
    await expect(commeRole(db, "anon", null, `select public.renouveler_annonce('${A}')`)).rejects.toThrow(/permission denied/);
  });

  it("cache tout de suite au public une annonce dont la date est passée", async () => {
    await etat("aktif", "-1 minute");
    const publique = await commeRole(db, "anon", null, `select id from public.annonces where id = '${A}'`);
    expect(publique.rows).toEqual([]);
    const sienne = await vendeur(`select id from public.annonces where id = '${A}'`);
    expect(sienne.rows).toEqual([{ id: A }]);
  });

  it("expirer_annonces passe les annonces dépassées en ekspire, réservée au propriétaire", async () => {
    await etat("aktif", "-1 hour");
    const r = await db.query<{ n: number }>(`select public.expirer_annonces() as n`);
    expect(r.rows[0].n).toBe(1);
    expect((await lire()).statut).toBe("ekspire");
    await expect(vendeur(`select public.expirer_annonces()`)).rejects.toThrow(/permission denied/);
  });

  it("ne donne plus le numéro pour une annonce expirée", async () => {
    await etat("aktif", "-1 minute");
    expect(await codeErreur(commeRole(db, "authenticated", AUTRE, `select * from public.contact_vendeur('${A}')`))).toBe(
      "MP003",
    );
    await etat("aktif", "5 days");
    const r = await commeRole(db, "authenticated", AUTRE, `select * from public.contact_vendeur('${A}')`);
    expect(r.rows).toEqual([{ whatsapp: "50937123456", titre: "Moto Haojue 125 (nouvo pri)" }]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
