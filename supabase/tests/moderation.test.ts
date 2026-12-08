import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole } from "./banc";

const MIGRATION = "20261208150000_moderation.sql";
const VANDE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const A = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const B = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const C = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const MODO = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
const MODO2 = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";
const LAPTOP = "10000000-0000-0000-0000-000000000003";
const KAY = "10000000-0000-0000-0000-000000000004";
const ANONS_MODO2 = "10000000-0000-0000-0000-000000000005";

const signaler = (db: PGlite, sub: string, annonce: string) =>
  commeRole(db, "authenticated", sub, `insert into public.signalements (annonce_id, motif) values ('${annonce}', 'eskwokri')`);

const statut = async (db: PGlite, id: string) =>
  (await db.query<{ statut: string }>(`select statut from public.annonces where id = '${id}'`)).rows[0].statut;

const enAttente = async (db: PGlite, id: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from public.signalements where annonce_id = '${id}' and traite_le is null`))
    .rows[0].n;

describe("migration moderation", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    const comptes = [VANDE, A, B, C, MODO, MODO2].map((id) => `('${id}')`).join(", ");
    await db.exec(`
      insert into auth.users (id) values ${comptes};
      insert into public.profils (id) values ${comptes} on conflict do nothing;
      update public.profils set role = 'moderator' where id = '${MODO}';
      update public.profils set role = 'admin' where id = '${MODO2}';
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, statut) values
        ('${MOTO}', '${VANDE}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', 'aktif'),
        ('${TELEFON}', '${VANDE}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma', 'aktif'),
        ('${LAPTOP}', '${VANDE}', 'Laptop HP 15 pous', 1000, 'HTG', 'elektwonik', 'lwes', 'Dèlma', 'aktif'),
        ('${KAY}', '${VANDE}', 'Kay pou lwe', 1000, 'HTG', 'kay-lwe', 'lwes', 'Dèlma', 'vann'),
        ('${ANONS_MODO2}', '${MODO2}', 'Bisiklèt', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', 'aktif');
    `);
    // TELEFON : 3 signalements, masquée ; MOTO : 1 signalement
    for (const qui of [A, B, C]) await signaler(db, qui, TELEFON);
    await signaler(db, A, MOTO);
    await signaler(db, A, ANONS_MODO2);
  }, 60_000);

  it("réserve la file, les compteurs et les décisions aux modérateurs", async () => {
    for (const sql of [
      `select * from public.file_moderation()`,
      `select * from public.compteurs_moderation()`,
      `select public.moderer_annonce('${MOTO}', 'remete')`,
      `select public.bannir_vendeur('${MOTO}')`,
    ]) {
      await expect(commeRole(db, "authenticated", A, sql)).rejects.toMatchObject({ code: "MP013" });
      await expect(commeRole(db, "anon", null, sql)).rejects.toThrow(/permission denied/);
    }
    await expect(commeRole(db, "authenticated", A, `select * from public.actions_moderation`)).resolves.toMatchObject({
      rows: [],
    });
    await expect(
      commeRole(db, "authenticated", MODO, `insert into public.actions_moderation (action) values ('bani')`),
    ).rejects.toThrow(/permission denied/);
  });

  it("classe la file : masquée d'abord, puis la plus signalée", async () => {
    const r = await commeRole(db, "authenticated", MODO, `select annonce_id, statut, signalements, vendeur_annonces from public.file_moderation()`);
    expect(r.rows[0]).toEqual({ annonce_id: TELEFON, statut: "kache", signalements: 3, vendeur_annonces: 4 });
    expect(r.rows.map((l) => l.annonce_id).sort()).toEqual([MOTO, TELEFON, ANONS_MODO2].sort());
    const c = await commeRole(db, "authenticated", MODO, `select * from public.compteurs_moderation()`);
    expect(c.rows).toEqual([{ en_attente: 3, kache_otomatik: 1, tan_mwayen_minit: null, bani_semen: 0 }]);
  });

  it("remete : remet en ligne, clôt les signalements et l'inscrit au journal", async () => {
    await commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${TELEFON}', 'remete', '  Foto yo bon ')`);
    expect(await statut(db, TELEFON)).toBe("aktif");
    expect(await enAttente(db, TELEFON)).toBe(0);
    const j = await commeRole(db, "authenticated", MODO, `select annonce_id, vendeur_id, moderateur_id, action, note from public.actions_moderation`);
    expect(j.rows).toEqual([{ annonce_id: TELEFON, vendeur_id: VANDE, moderateur_id: MODO, action: "remete", note: "Foto yo bon" }]);
    // Un nouveau signalement ne la masque pas tout de suite : les anciens sont traités
    await db.exec(`delete from public.signalements where annonce_id = '${TELEFON}' and auteur_id = '${A}'`);
    await signaler(db, A, TELEFON);
    expect(await statut(db, TELEFON)).toBe("aktif");
  });

  it("kenbe-kache : masque une annonce en ligne, que le vendeur ne peut pas remettre", async () => {
    await commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${MOTO}', 'kenbe-kache')`);
    expect(await statut(db, MOTO)).toBe("kache");
    expect(await enAttente(db, MOTO)).toBe(0);
    await expect(
      commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${KAY}', 'kenbe-kache')`),
    ).rejects.toMatchObject({ code: "MP015" });
    await expect(
      commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${MOTO}', 'efase')`),
    ).rejects.toMatchObject({ code: "MP015" });
  });

  it("refuse de bannir un modérateur ou soi-même", async () => {
    await expect(commeRole(db, "authenticated", MODO, `select public.bannir_vendeur('${ANONS_MODO2}')`)).rejects.toMatchObject({
      code: "MP015",
    });
    await expect(commeRole(db, "authenticated", MODO2, `select public.bannir_vendeur('${ANONS_MODO2}')`)).rejects.toMatchObject({
      code: "MP015",
    });
  });

  it("bani : banni le vendeur, masque ses annonces en ligne, clôt tous ses signalements", async () => {
    await commeRole(db, "authenticated", MODO, `select public.bannir_vendeur('${TELEFON}', 'Eskwokri')`);
    expect((await db.query(`select banni from public.profils where id = '${VANDE}'`)).rows).toEqual([{ banni: true }]);
    expect(await statut(db, TELEFON)).toBe("kache");
    expect(await statut(db, LAPTOP)).toBe("kache");
    expect(await statut(db, KAY)).toBe("vann");
    expect(await enAttente(db, TELEFON)).toBe(0);
    const c = await commeRole(db, "authenticated", MODO, `select bani_semen, en_attente from public.compteurs_moderation()`);
    expect(c.rows).toEqual([{ bani_semen: 1, en_attente: 1 }]);
    // Une annonce d'un vendeur banni ne se remet pas en ligne
    await expect(
      commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${LAPTOP}', 'remete')`),
    ).rejects.toMatchObject({ code: "MP015" });
  });

  it("un compte banni ne publie plus et ne modifie plus ses annonces (MP014)", async () => {
    await expect(
      commeRole(
        db,
        "authenticated",
        VANDE,
        `insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
         values ('${VANDE}', 'Lòt moto', 1000, 'HTG', 'moto', 'lwes', 'Dèlma')`,
      ),
    ).rejects.toMatchObject({ code: "MP014" });
    await expect(
      commeRole(db, "authenticated", VANDE, `update public.annonces set titre = 'Kay pou lwe Dèlma' where id = '${KAY}'`),
    ).rejects.toMatchObject({ code: "MP014" });
    // Les autres publient toujours
    await expect(
      commeRole(
        db,
        "authenticated",
        B,
        `insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
         values ('${B}', 'Lòt moto', 1000, 'HTG', 'moto', 'lwes', 'Dèlma')`,
      ),
    ).resolves.toBeDefined();
  });

  it("calcule le temps moyen de traitement sur 7 jours", async () => {
    await db.exec(`update public.actions_moderation set premier_signalement = cree_le - interval '6 hours'`);
    const c = await commeRole(db, "authenticated", MODO, `select tan_mwayen_minit from public.compteurs_moderation()`);
    expect(c.rows).toEqual([{ tan_mwayen_minit: 360 }]);
  });
});
