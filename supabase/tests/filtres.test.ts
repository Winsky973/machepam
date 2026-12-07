import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208100000_filtres.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

describe("migration filtres", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`
      insert into auth.users (id) values ('${VENDEUR}');
      insert into public.annonces (vendeur_id, titre, prix, devise, categorie, departement, commune) values
        ('${VENDEUR}', 'Anons A', 100, 'HTG', 'lot', 'lwes', 'Dèlma'),
        ('${VENDEUR}', 'Anons B', 100, 'HTG', 'lot', 'lwes', 'Delmas'),
        ('${VENDEUR}', 'Anons C', 100, 'HTG', 'lot', 'lwes', '  delma '),
        ('${VENDEUR}', 'Anons D', 100, 'HTG', 'lot', 'lwes', 'Tabarre'),
        ('${VENDEUR}', 'Anons E', 100, 'HTG', 'lot', 'lwes', 'Fontamara'),
        ('${VENDEUR}', 'Anons F', 100, 'HTG', 'lot', 'sides', 'Delmas');
    `);
  }, 60_000);

  it("ramène la commune saisie au nom kreyòl officiel du département", async () => {
    const r = await commeRole(
      db,
      "anon",
      null,
      `select a.titre, public.komin(a) as komin from public.annonces a order by a.titre`,
    );
    expect(r.rows).toEqual([
      { titre: "Anons A", komin: "Dèlma" },
      { titre: "Anons B", komin: "Dèlma" },
      { titre: "Anons C", komin: "Dèlma" },
      { titre: "Anons D", komin: "Taba" },
      // Inconnue de la liste : le texte saisi
      { titre: "Anons E", komin: "Fontamara" },
      // Delmas n'est pas une commune du Sud-Est
      { titre: "Anons F", komin: "Delmas" },
    ]);
  });

  it("sert de filtre : toutes les écritures de Dèlma", async () => {
    const r = await commeRole(
      db,
      "anon",
      null,
      `select a.titre from public.annonces a where public.komin(a) = 'Dèlma' order by a.titre`,
    );
    expect(r.rows.map((l) => l.titre)).toEqual(["Anons A", "Anons B", "Anons C"]);
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
