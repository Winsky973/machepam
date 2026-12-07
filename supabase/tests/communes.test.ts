import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { DEPARTEMENTS } from "@/lib/haiti";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208080000_communes.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

describe("migration communes", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      // Une annonce d'avant, avec une commune écrite à la française
      if (nom === MIGRATION) {
        await base.exec(`
          insert into auth.users (id) values ('${VENDEUR}') on conflict do nothing;
          insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
          values ('${VENDEUR}', 'Moto Haojue 125', 185000, 'HTG', 'moto', 'lwes', 'Tabarre');
        `);
      }
    });
  }, 60_000);

  it("compte 146 communes, identiques à src/lib/haiti.ts et dans le même ordre", async () => {
    const r = await db.query<{ slug: string; nom: string; communes: string[] }>(`
      select d.slug, d.nom_ht as nom,
        array(select c.nom_ht from public.communes c where c.departement = d.slug order by c.ordre) as communes
      from public.departements d order by d.ordre`);
    expect(r.rows).toEqual(DEPARTEMENTS);
    expect(DEPARTEMENTS.flatMap((d) => d.communes)).toHaveLength(146);
  });

  it("donne un nom français unique à chaque commune", async () => {
    const r = await db.query<{ n: number; fr: number }>(
      `select count(*)::int as n, count(distinct nom_fr)::int as fr from public.communes`,
    );
    expect(r.rows).toEqual([{ n: 146, fr: 146 }]);
  });

  it("ne touche pas aux annonces : la commune reste un texte libre", async () => {
    const r = await db.query(`select commune from public.annonces`);
    expect(r.rows).toEqual([{ commune: "Tabarre" }]);
  });

  it("reste lisible par tous et fermée en écriture", async () => {
    const r = await commeRole(db, "anon", null, `select count(*)::int as n from public.communes`);
    expect(r.rows).toEqual([{ n: 146 }]);
    await expect(
      commeRole(db, "authenticated", VENDEUR, `insert into public.communes values ('lwes', 'x', 'x', 99)`),
    ).rejects.toThrow(/permission denied/);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
    const r = await db.query(`select count(*)::int as n from public.communes`);
    expect(r.rows).toEqual([{ n: 146 }]);
  });
});
