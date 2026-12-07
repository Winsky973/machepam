import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261208090000_recherche.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const ANCIENNE = "10000000-0000-0000-0000-000000000001";
const TELEFON = "10000000-0000-0000-0000-000000000002";
const MOTO = "10000000-0000-0000-0000-000000000003";
const CASQUE = "10000000-0000-0000-0000-000000000004";
const EXPIREE = "10000000-0000-0000-0000-000000000005";
const TABARRE = "10000000-0000-0000-0000-000000000006";

// Titres trouvés par un visiteur sans compte, dans l'ordre renvoyé
async function chercher(db: PGlite, q: string) {
  const r = await commeRole(db, "anon", null, `select titre from public.chercher_annonces(${litteral(q)})`);
  return r.rows.map((l) => l.titre);
}

const litteral = (texte: string) => `'${texte.replace(/'/g, "''")}'`;

describe("migration recherche", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION, async (base, nom) => {
      // Une annonce publiée avant la migration : elle doit être indexée aussi
      if (nom === MIGRATION) {
        await base.exec(`
          insert into auth.users (id) values ('${VENDEUR}');
          insert into public.annonces (id, vendeur_id, titre, description, prix, devise, categorie, departement, commune) values
            ('${ANCIENNE}', '${VENDEUR}', 'Frijidè LG', 'Mache byen', 30000, 'HTG', 'eneji', 'lwes', 'Kafou');
        `);
      }
    });
    await db.exec(`
      insert into public.annonces (id, vendeur_id, titre, description, prix, devise, categorie, departement, commune, quartier, expire_le) values
        ('${TELEFON}', '${VENDEUR}', 'Telefòn Samsung Galaxy A14', 'Batri a bon', 15000, 'HTG', 'telefon', 'lwes', 'Dèlma', 'Dèlma 33', now() + interval '30 days'),
        ('${MOTO}', '${VENDEUR}', 'Moto Haojue 125', 'Papye an règ', 185000, 'HTG', 'moto', 'lwes', 'Dèlma', null, now() + interval '30 days'),
        ('${CASQUE}', '${VENDEUR}', 'Kas pou chofè', 'Bon pou moto ak bisiklèt', 2000, 'HTG', 'lot', 'lwes', 'Petyonvil', null, now() + interval '30 days'),
        ('${EXPIREE}', '${VENDEUR}', 'Moto Honda ekspire', 'Pa vizib', 90000, 'HTG', 'moto', 'lwes', 'Dèlma', null, now() - interval '1 day'),
        ('${TABARRE}', '${VENDEUR}', 'Tab an bwa', 'Tab pou 6 moun', 8000, 'HTG', 'meb', 'lwes', 'Tabarre', null, now() + interval '30 days');
    `);
  }, 60_000);

  it("indexe aussi les annonces publiées avant la migration", async () => {
    expect(await chercher(db, "frijide")).toEqual(["Frijidè LG"]);
  });

  it("trouve un début de mot, sans tenir compte des accents ni des majuscules", async () => {
    expect(await chercher(db, "tele")).toEqual(["Telefòn Samsung Galaxy A14"]);
    expect(await chercher(db, "TELEFÒN")).toEqual(["Telefòn Samsung Galaxy A14"]);
  });

  it("tolère une faute de frappe", async () => {
    expect(await chercher(db, "samsong")).toEqual(["Telefòn Samsung Galaxy A14"]);
  });

  it("exige tous les mots : moto delma ne renvoie pas le téléphone", async () => {
    expect(await chercher(db, "moto delma")).toEqual(["Moto Haojue 125"]);
  });

  it("classe une annonce qui a le mot dans son titre avant celle qui l'a dans sa description", async () => {
    expect(await chercher(db, "moto")).toEqual(["Moto Haojue 125", "Kas pou chofè"]);
  });

  it("trouve la commune sous ses deux noms, kreyòl et français", async () => {
    expect(await chercher(db, "taba")).toContain("Tab an bwa");
    expect(await chercher(db, "tabarre")).toEqual(["Tab an bwa"]);
    expect(await chercher(db, "carrefour")).toEqual(["Frijidè LG"]);
    expect(await chercher(db, "delmas 33")).toEqual(["Telefòn Samsung Galaxy A14"]);
  });

  it("ne montre jamais une annonce expirée", async () => {
    expect(await chercher(db, "honda")).toEqual([]);
  });

  it("ignore une saisie vide ou faite de symboles, sans erreur", async () => {
    expect(await chercher(db, "")).toEqual([]);
    expect(await chercher(db, "  !!! ")).toEqual([]);
    expect(await chercher(db, "moto & | :* ' (")).toEqual(["Moto Haojue 125", "Kas pou chofè"]);
  });

  it("recalcule doc : un vendeur ne peut pas y ajouter des mots-clés par l'API", async () => {
    await commeRole(
      db,
      "authenticated",
      VENDEUR,
      `update public.annonces set doc = to_tsvector('simple', 'iphone') where id = '${MOTO}'`,
    );
    expect(await chercher(db, "iphone")).toEqual([]);
    // Une modification du titre est bien prise en compte
    await commeRole(db, "authenticated", VENDEUR, `update public.annonces set titre = 'Moto Haojue 150' where id = '${MOTO}'`);
    expect(await chercher(db, "150")).toEqual(["Moto Haojue 150"]);
  });

  it("garde le trigger hors de portée de l'API", async () => {
    await expect(commeRole(db, "anon", null, `select public.indexer_annonce()`)).rejects.toThrow();
  });

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
    expect(await chercher(db, "frijide")).toEqual(["Frijidè LG"]);
  });
});
