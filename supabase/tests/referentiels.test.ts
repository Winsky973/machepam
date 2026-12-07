import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { CATEGORIES, DEPARTEMENTS } from "@/lib/haiti";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208010000_referentiels.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const TERRAIN = "10000000-0000-0000-0000-000000000001";
const MOTO = "10000000-0000-0000-0000-000000000002";
const INCONNUE = "10000000-0000-0000-0000-000000000003";

// Annonces publiées avant la migration, avec les anciens slugs
async function anciennesAnnonces(db: PGlite, departement = "lwes") {
  await db.exec(`
    insert into auth.users (id) values ('${VENDEUR}') on conflict do nothing;
    insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
      ('${TERRAIN}', '${VENDEUR}', 'Tè 1 kawo bò lanmè', 25000, 'USD', 'te', 'sides', 'Jakmèl'),
      ('${MOTO}', '${VENDEUR}', 'Moto Haojue 125', 185000, 'HTG', 'moto', '${departement}', 'Dèlma'),
      ('${INCONNUE}', '${VENDEUR}', 'Bagay san kategori', 500, 'HTG', 'kategori-ki-pa-egziste', 'lwes', 'Kafou');
  `);
}

const insertion = (categorie: string, departement: string) => `
  insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
  values ('${VENDEUR}', 'Nouvo anons', 100, 'HTG', '${categorie}', '${departement}', 'Dèlma')`;

describe("migration referentiels", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom === MIGRATION) await anciennesAnnonces(base);
    });
  }, 60_000);

  it("reprend les anciennes annonces : Tè rejoint kay-vann, l'inconnu part dans lot", async () => {
    const r = await db.query(`select id, categorie from public.annonces order by id`);
    expect(r.rows).toEqual([
      { id: TERRAIN, categorie: "kay-vann" },
      { id: MOTO, categorie: "moto" },
      { id: INCONNUE, categorie: "lot" },
    ]);
  });

  it("est identique aux listes de src/lib/haiti.ts", async () => {
    const categories = await db.query(
      `select slug, nom_ht as nom, icone, devise_defaut as devise, sans_etat from public.categories order by ordre`,
    );
    expect(categories.rows).toEqual(
      CATEGORIES.map((c) => ({ slug: c.slug, nom: c.nom, icone: c.icone, devise: c.devise, sans_etat: !!c.sansEtat })),
    );

    const departements = await db.query<{ slug: string; nom: string; communes: string[] }>(`
      select d.slug, d.nom_ht as nom,
        array(select c.nom_ht from public.communes c where c.departement = d.slug order by c.ordre) as communes
      from public.departements d order by d.ordre`);
    expect(departements.rows).toEqual(DEPARTEMENTS);
  });

  it("met la devise USD par défaut pour véhicules, terrains et logements", async () => {
    const r = await db.query(`select slug from public.categories where devise_defaut = 'USD' order by ordre`);
    expect(r.rows.map((l) => (l as { slug: string }).slug)).toEqual(["machin", "kay-lwe", "kay-vann"]);
  });

  it("laisse tout le monde lire les référentiels", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      const r = await commeRole(
        db,
        role,
        role === "anon" ? null : VENDEUR,
        `select (select count(*) from public.categories)::int as c,
                (select count(*) from public.departements)::int as d,
                (select count(*) from public.communes)::int as m`,
      );
      expect(r.rows).toEqual([{ c: 13, d: 10, m: 23 }]);
    }
  });

  it("interdit d'écrire dans les référentiels par l'API", async () => {
    await expect(
      commeRole(db, "authenticated", VENDEUR, `insert into public.categories (slug, nom_ht, nom_fr, icone, ordre) values ('x', 'x', 'x', 'x', 99)`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "anon", null, `delete from public.communes`)).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "authenticated", VENDEUR, `update public.departements set nom_ht = 'x'`),
    ).rejects.toThrow(/permission denied/);
  });

  it("refuse une annonce dont la catégorie ou le département n'existe pas", async () => {
    await expect(db.query(insertion("te", "lwes"))).rejects.toThrow(/annonces_categorie_connue/);
    await expect(db.query(insertion("moto", "Lwès"))).rejects.toThrow(/annonces_departement_connu/);
    await expect(db.query(insertion("zouti", "nodwes"))).resolves.toBeDefined();
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("s'arrête sans rien deviner si une annonce a un département inconnu", async () => {
    await expect(
      baseNeuve(MIGRATION, async (base, nom) => {
        if (nom === MIGRATION) await anciennesAnnonces(base, "Lwès");
      }),
    ).rejects.toThrow(/annonces_departement_connu/);
  }, 60_000);
});
