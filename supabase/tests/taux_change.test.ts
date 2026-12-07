import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208020000_taux_change.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const EN_USD = "10000000-0000-0000-0000-000000000001";
const EN_HTG = "10000000-0000-0000-0000-000000000002";

// Prix en gourdes de chaque annonce, comme PostgREST le calcule pour un filtre
const prixHtg = `select a.id, a.prix, public.prix_htg(a) as htg from public.annonces a order by a.id`;

describe("migration taux_change", () => {
  let db: PGlite;

  beforeAll(async () => {
    // Annonces d'avant : prix décimal et colonne prix_htg générée au taux 131
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      if (nom !== MIGRATION) return;
      await base.exec(`
        insert into auth.users (id) values ('${VENDEUR}');
        insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune) values
          ('${EN_USD}', '${VENDEUR}', 'Machin Toyota 2015', 1500.60, 'USD', 'machin', 'lwes', 'Dèlma'),
          ('${EN_HTG}', '${VENDEUR}', 'Telefòn Samsung', 9000, 'HTG', 'telefon', 'lwes', 'Kafou');
      `);
    });
  }, 60_000);

  it("arrondit les prix en entiers et garde le taux 131 comme premier taux", async () => {
    const r = await db.query(prixHtg);
    expect(r.rows).toEqual([
      { id: EN_USD, prix: 1501, htg: "196631" },
      { id: EN_HTG, prix: 9000, htg: "9000" },
    ]);
  });

  it("n'a plus de colonne prix_htg fixe", async () => {
    const r = await db.query(
      `select 1 from information_schema.columns where table_name = 'annonces' and column_name = 'prix_htg'`,
    );
    expect(r.rows).toEqual([]);
  });

  it("arrondit un prix décimal (le prix est un entier)", async () => {
    const r = await db.query<{ prix: number }>(`
      insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune)
      values ('${VENDEUR}', 'Moto Haojue 125', 100.4, 'HTG', 'moto', 'lwes', 'Dèlma') returning prix`);
    expect(r.rows[0].prix).toBe(100);
  });

  it("suit le dernier taux saisi, sans tenir compte d'un taux futur", async () => {
    await db.exec(`
      insert into public.taux_change (jour, usd_htg) values (current_date, 132.5)
        on conflict (jour) do update set usd_htg = excluded.usd_htg;
      insert into public.taux_change (jour, usd_htg) values (current_date + 1, 200);
    `);
    const r = await db.query<{ taux: string }>(`select public.taux_du_jour()::text as taux`);
    expect(r.rows[0].taux).toBe("132.50");
    const prix = await db.query(`select public.prix_htg(a) as htg from public.annonces a where id = '${EN_USD}'`);
    expect(prix.rows).toEqual([{ htg: "198883" }]);
  });

  it("refuse une faute de frappe dans le taux", async () => {
    await expect(db.query(`insert into public.taux_change (jour, usd_htg) values ('2020-01-01', 1.31)`)).rejects.toThrow(
      /check/,
    );
  });

  it("laisse tout le monde lire le taux et filtrer par prix_htg", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      const r = await commeRole(
        db,
        role,
        role === "anon" ? null : VENDEUR,
        `select public.taux_du_jour() is not null as taux,
                (select count(*)::int from public.annonces a where public.prix_htg(a) >= 10000) as cheres`,
      );
      expect(r.rows).toEqual([{ taux: true, cheres: 1 }]);
    }
  });

  it("interdit de modifier le taux par l'API", async () => {
    await expect(
      commeRole(db, "authenticated", VENDEUR, `insert into public.taux_change (jour, usd_htg) values ('2020-01-01', 140)`),
    ).rejects.toThrow(/permission denied/);
    await expect(commeRole(db, "anon", null, `update public.taux_change set usd_htg = 60`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("peut être rejouée sans erreur, sans ajouter de taux", async () => {
    const avant = await db.query<{ n: number }>(`select count(*)::int as n from public.taux_change`);
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
    const apres = await db.query<{ n: number }>(`select count(*)::int as n from public.taux_change`);
    expect(apres.rows[0].n).toBe(avant.rows[0].n);
  });
});
