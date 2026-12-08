import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole } from "./banc";

const MIGRATION = "20261209090000_annonces_en_revue.sql";
const VANDE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const A = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const B = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const C = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const MODO = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
const MOTO = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";

const signaler = (db: PGlite, sub: string, annonce: string) =>
  commeRole(db, "authenticated", sub, `insert into public.signalements (annonce_id, motif) values ('${annonce}', 'eskwokri')`);

const enRevue = async (db: PGlite, sub: string) =>
  ((await commeRole(db, "authenticated", sub, `select * from public.mes_annonces_en_revue()`)).rows as { mes_annonces_en_revue: string }[])
    .map((r) => r.mes_annonces_en_revue)
    .sort();

describe("migration annonces_en_revue", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    const comptes = [VANDE, A, B, C, MODO].map((id) => `('${id}')`).join(", ");
    await db.exec(`
      insert into auth.users (id) values ${comptes};
      insert into public.profils (id) values ${comptes} on conflict do nothing;
      update public.profils set role = 'moderator' where id = '${MODO}';
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, statut) values
        ('${MOTO}', '${VANDE}', 'Moto Haojue 125', 1000, 'HTG', 'moto', 'lwes', 'Dèlma', 'aktif'),
        ('${TELEFON}', '${VANDE}', 'Telefòn Samsung', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma', 'aktif');
    `);
    // TELEFON : 3 signalements, masquée automatiquement ; MOTO : 1 signalement, en ligne
    for (const qui of [A, B, C]) await signaler(db, qui, TELEFON);
    await signaler(db, A, MOTO);
  }, 60_000);

  it("donne au vendeur ses annonces masquées en attente de revue, pas celles en ligne", async () => {
    expect(await enRevue(db, VANDE)).toEqual([TELEFON]);
  });

  it("ne montre rien aux autres comptes, et reste fermée à anon", async () => {
    expect(await enRevue(db, A)).toEqual([]);
    await expect(commeRole(db, "anon", null, `select * from public.mes_annonces_en_revue()`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("après la décision « kenbe-kache », l'annonce reste masquée mais n'est plus en revue", async () => {
    await commeRole(db, "authenticated", MODO, `select public.moderer_annonce('${TELEFON}', 'kenbe-kache')`);
    const { rows } = await db.query<{ statut: string }>(`select statut from public.annonces where id = '${TELEFON}'`);
    expect(rows[0].statut).toBe("kache");
    expect(await enRevue(db, VANDE)).toEqual([]);
  });
});
