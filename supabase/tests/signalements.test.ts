import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole } from "./banc";

const MIGRATION = "20261208140000_signalements.sql";
const VANDE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const A = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const B = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const C = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const D = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
const MODO = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";
const VANN = "10000000-0000-0000-0000-000000000003";
const KAY = "10000000-0000-0000-0000-000000000004";

const signaler = (db: PGlite, sub: string, annonce: string, motif = "eskwokri") =>
  commeRole(db, "authenticated", sub, `insert into public.signalements (annonce_id, motif) values ('${annonce}', '${motif}')`);

const statut = async (db: PGlite, id: string) =>
  (await db.query<{ statut: string }>(`select statut from public.annonces where id = '${id}'`)).rows[0].statut;

describe("migration signalements", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    const comptes = [VANDE, A, B, C, D, MODO].map((id) => `('${id}')`).join(", ");
    await db.exec(`
      insert into auth.users (id) values ${comptes};
      insert into public.profils (id) values ${comptes} on conflict do nothing;
      update public.profils set role = 'moderator' where id = '${MODO}';
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, statut) values
        ('${MOTO}', '${VANDE}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', 'aktif'),
        ('${TELEFON}', '${VANDE}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma', 'aktif'),
        ('${VANN}', '${VANDE}', 'Frijidè Samsung', 1000, 'HTG', 'meb', 'lwes', 'Dèlma', 'vann'),
        ('${KAY}', '${VANDE}', 'Kay pou lwe', 1000, 'HTG', 'kay-lwe', 'lwes', 'Dèlma', 'aktif');
    `);
  }, 60_000);

  it("enregistre le signalement au nom du compte connecté, une seule fois", async () => {
    await signaler(db, A, TELEFON, "double");
    await expect(signaler(db, A, TELEFON)).rejects.toThrow(/signalements_une_fois/);
    const r = await db.query(`select auteur_id, motif, traite_le from public.signalements`);
    expect(r.rows).toEqual([{ auteur_id: A, motif: "double", traite_le: null }]);
  });

  it("refuse un motif inconnu et un commentaire trop long", async () => {
    await expect(signaler(db, B, TELEFON, "pa-renmen")).rejects.toThrow(/signalements_motif_valide/);
    await expect(
      commeRole(
        db,
        "authenticated",
        B,
        `insert into public.signalements (annonce_id, motif, commentaire) values ('${TELEFON}', 'lot', repeat('a', 501))`,
      ),
    ).rejects.toThrow(/signalements_commentaire_court/);
  });

  it("refuse sa propre annonce, une annonce non active et un signalement sans compte", async () => {
    await expect(signaler(db, VANDE, KAY)).rejects.toThrow(/row-level security/);
    await expect(signaler(db, B, VANN)).rejects.toThrow(/row-level security/);
    await expect(
      commeRole(db, "anon", null, `insert into public.signalements (annonce_id, motif) values ('${KAY}', 'lot')`),
    ).rejects.toThrow(/permission denied/);
  });

  it("interdit de signer au nom d'un autre, de modifier ou d'effacer", async () => {
    await expect(
      commeRole(db, "authenticated", B, `insert into public.signalements (annonce_id, auteur_id, motif) values ('${KAY}', '${C}', 'lot')`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "authenticated", A, `update public.signalements set traite_le = now()`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "authenticated", A, `delete from public.signalements`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("ne montre à chacun que ses signalements ; le vendeur n'en voit aucun ; le modérateur tout", async () => {
    await signaler(db, B, TELEFON);
    const vusParA = await commeRole(db, "authenticated", A, `select auteur_id from public.signalements`);
    expect(vusParA.rows).toEqual([{ auteur_id: A }]);
    const vusParVandè = await commeRole(db, "authenticated", VANDE, `select auteur_id from public.signalements`);
    expect(vusParVandè.rows).toEqual([]);
    const vusParModo = await commeRole(db, "authenticated", MODO, `select count(*)::int as n from public.signalements`);
    expect(vusParModo.rows).toEqual([{ n: 2 }]);
    await expect(commeRole(db, "anon", null, `select * from public.signalements`)).rejects.toThrow(/permission denied/);
  });

  it("masque l'annonce au 3e signalement distinct, pas avant", async () => {
    expect(await statut(db, TELEFON)).toBe("aktif");
    await signaler(db, C, TELEFON);
    expect(await statut(db, TELEFON)).toBe("kache");
    // Le vendeur ne peut pas la remettre en ligne lui-même
    await commeRole(db, "authenticated", VANDE, `update public.annonces set statut = 'aktif' where id = '${TELEFON}'`).catch(() => {});
    expect(await statut(db, TELEFON)).toBe("kache");
  });

  it("ne compte ni les signalements traités ni ceux des comptes bannis", async () => {
    await signaler(db, A, MOTO);
    await signaler(db, B, MOTO);
    await db.exec(`update public.signalements set traite_le = now() where auteur_id = '${A}' and annonce_id = '${MOTO}'`);
    await db.exec(`update public.profils set banni = true where id = '${C}'`);
    await signaler(db, C, MOTO);
    expect(await statut(db, MOTO)).toBe("aktif");
    await signaler(db, D, MOTO);
    expect(await statut(db, MOTO)).toBe("aktif");
    await db.exec(`update public.profils set banni = false where id = '${C}'`);
  });

  it("suit le seuil de la table reglages", async () => {
    await db.exec(`update public.reglages set valeur = 1 where cle = 'signalements_masquage'`);
    await signaler(db, A, KAY);
    expect(await statut(db, KAY)).toBe("kache");
    await db.exec(`update public.reglages set valeur = 3 where cle = 'signalements_masquage'`);
  });

  it("limite les signalements par compte sur 24 heures (MP012)", async () => {
    await db.exec(`update public.reglages set valeur = 3 where cle = 'max_signalements_jour'`);
    // A a déjà signalé TELEFON, MOTO et KAY dans les 24 heures
    await db.exec(`
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, statut) values
        ('10000000-0000-0000-0000-000000000005', '${VANDE}', 'Bisiklèt', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', 'aktif');
    `);
    await expect(signaler(db, A, "10000000-0000-0000-0000-000000000005")).rejects.toMatchObject({ code: "MP012" });
    // Un signalement de plus de 24 heures ne compte plus
    await db.exec(`update public.signalements set cree_le = now() - interval '25 hours' where auteur_id = '${A}' and annonce_id = '${TELEFON}'`);
    await expect(signaler(db, A, "10000000-0000-0000-0000-000000000005")).resolves.toBeDefined();
  });
});
