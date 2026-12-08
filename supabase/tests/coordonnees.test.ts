import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import cas from "@/lib/validation/coordonnees.cas.json";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208110000_coordonnees.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const ANCIENNE = "10000000-0000-0000-0000-000000000001";

const litteral = (texte: string) => `'${texte.replace(/'/g, "''")}'`;

describe("migration coordonnees", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      // Annonce d'avant la règle, avec un numéro dans la description
      if (nom === MIGRATION) {
        await base.exec(`
          insert into auth.users (id) values ('${VENDEUR}');
          insert into public.annonces (id, vendeur_id, titre, description, prix, devise, categorie, departement, commune)
          values ('${ANCIENNE}', '${VENDEUR}', 'Moto Haojue 125', 'Rele 3712 3456', 1000, 'HTG', 'moto', 'lwes', 'Dèlma');
        `);
      }
    });
  }, 60_000);

  // Même liste que le test du formulaire (src/lib/validation/coordonnees.test.ts)
  it.each(cas)("détecte comme le formulaire : $texte → $motif", async ({ texte, motif }) => {
    const r = await db.query<{ motif: string | null }>(`select public.coordonnees_interdites(${litteral(texte)}) as motif`);
    expect(r.rows[0].motif).toBe(motif);
  });

  it("refuse une annonce envoyée par l'API avec un numéro", async () => {
    await expect(
      commeRole(
        db,
        "authenticated",
        VENDEUR,
        `insert into public.annonces (vendeur_id, titre, description, prix, devise, categorie, departement, commune)
         values ('${VENDEUR}', 'Telefòn Samsung', 'WhatsApp +509 3712 3456', 1000, 'HTG', 'telefon', 'lwes', 'Dèlma')`,
      ),
    ).rejects.toMatchObject({ code: "MP011" });
  });

  it("refuse une adresse dans le quartier", async () => {
    await expect(
      commeRole(db, "authenticated", VENDEUR, `update public.annonces set quartier = 'Ri Kapwa #12' where id = '${ANCIENNE}'`),
    ).rejects.toMatchObject({ code: "MP011" });
  });

  it("laisse vivre une annonce d'avant tant que ses textes ne changent pas", async () => {
    await expect(
      commeRole(db, "authenticated", VENDEUR, `update public.annonces set statut = 'vann' where id = '${ANCIENNE}'`),
    ).resolves.toBeDefined();
    // Sa description garde le numéro : la modifier sans l'enlever est refusé
    await expect(
      commeRole(db, "authenticated", VENDEUR, `update public.annonces set description = 'Rele 3712 3456 vit' where id = '${ANCIENNE}'`),
    ).rejects.toMatchObject({ code: "MP011" });
  });

  it("garde le trigger hors de portée de l'API", async () => {
    await expect(commeRole(db, "anon", null, `select public.refuser_coordonnees()`)).rejects.toThrow();
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
