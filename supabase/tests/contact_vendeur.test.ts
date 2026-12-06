import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261206020000_contact_vendeur.sql";
const VENDEUR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const ACHETEUR = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const PRESSE = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const SANS_NUMERO = "dddddddd-dddd-dddd-dddd-dddddddddddd";

const EN_LIGNE = "10000000-0000-0000-0000-000000000001";
const VENDUE = "10000000-0000-0000-0000-000000000002";
const DU_SANS_NUMERO = "10000000-0000-0000-0000-000000000003";

const appel = (id: string) => `select * from public.contact_vendeur('${id}')`;

// Le code SQLSTATE d'une erreur levée par la fonction (MP001…MP004)
async function codeErreur(promesse: Promise<unknown>) {
  try {
    await promesse;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return "aucune erreur";
}

describe("migration contact_vendeur", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
    await db.exec(`
      insert into auth.users (id) values ('${VENDEUR}'), ('${ACHETEUR}'), ('${PRESSE}'), ('${SANS_NUMERO}');
      insert into public.contacts_vendeur (utilisateur_id, whatsapp) values ('${VENDEUR}', '50937123456');
      insert into public.annonces (id, vendeur_id, titre, prix, devise, categorie, departement, commune, statut) values
        ('${EN_LIGNE}', '${VENDEUR}', 'Moto Honda 125', 1500, 'USD', 'machin', 'Lwès', 'Pòtoprens', 'aktif'),
        ('${VENDUE}', '${VENDEUR}', 'Telefòn Samsung', 9000, 'HTG', 'telefon', 'Lwès', 'Pòtoprens', 'vann'),
        ('${DU_SANS_NUMERO}', '${SANS_NUMERO}', 'Tab an bwa', 4000, 'HTG', 'kay', 'Lwès', 'Pòtoprens', 'aktif');
    `);
  }, 60_000);

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("refuse l'appel à anon", async () => {
    await expect(commeRole(db, "anon", null, appel(EN_LIGNE))).rejects.toThrow(/permission denied/);
  });

  it("refuse un appel sans compte, même avec le rôle authenticated", async () => {
    expect(await codeErreur(commeRole(db, "authenticated", null, appel(EN_LIGNE)))).toBe("MP001");
  });

  it("renvoie le numéro et le titre, et journalise le contact", async () => {
    const r = await commeRole(db, "authenticated", ACHETEUR, appel(EN_LIGNE));
    expect(r.rows).toEqual([{ whatsapp: "50937123456", titre: "Moto Honda 125" }]);
    const journal = await db.query(
      `select annonce_id, acheteur_id from public.evenements_contact where acheteur_id = '${ACHETEUR}'`,
    );
    expect(journal.rows).toEqual([{ annonce_id: EN_LIGNE, acheteur_id: ACHETEUR }]);
  });

  it("refuse une annonce vendue ou inconnue", async () => {
    expect(await codeErreur(commeRole(db, "authenticated", ACHETEUR, appel(VENDUE)))).toBe("MP003");
    expect(
      await codeErreur(commeRole(db, "authenticated", ACHETEUR, appel("10000000-0000-0000-0000-000000000099"))),
    ).toBe("MP003");
  });

  it("signale un vendeur sans numéro, sans journaliser", async () => {
    expect(await codeErreur(commeRole(db, "authenticated", ACHETEUR, appel(DU_SANS_NUMERO)))).toBe("MP004");
    const r = await db.query(`select count(*)::int as n from public.evenements_contact where annonce_id = '${DU_SANS_NUMERO}'`);
    expect(r.rows).toEqual([{ n: 0 }]);
  });

  it("bloque le 31e contact de l'heure", async () => {
    // 29 contacts il y a moins d'une heure, plus un vieux qui ne compte plus
    await db.exec(`
      insert into public.evenements_contact (annonce_id, acheteur_id, cree_le)
      select '${EN_LIGNE}', '${PRESSE}', now() - interval '10 minutes' from generate_series(1, 29);
      insert into public.evenements_contact (annonce_id, acheteur_id, cree_le)
      values ('${EN_LIGNE}', '${PRESSE}', now() - interval '2 hours');
    `);
    await expect(commeRole(db, "authenticated", PRESSE, appel(EN_LIGNE))).resolves.toBeDefined(); // 30e
    expect(await codeErreur(commeRole(db, "authenticated", PRESSE, appel(EN_LIGNE)))).toBe("MP002");
  });

  it("ne laisse personne lire ni écrire le journal par l'API", async () => {
    await expect(commeRole(db, "authenticated", ACHETEUR, "select * from public.evenements_contact")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      commeRole(
        db,
        "authenticated",
        ACHETEUR,
        `insert into public.evenements_contact (annonce_id, acheteur_id) values ('${EN_LIGNE}', '${ACHETEUR}')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("ne donne pas accès à contacts_vendeur par la fonction (search_path vide, security definer)", async () => {
    const r = await db.query<{ prosecdef: boolean; proconfig: string[] }>(
      `select prosecdef, proconfig from pg_proc where oid = 'public.contact_vendeur(uuid)'::regprocedure`,
    );
    expect(r.rows[0].prosecdef).toBe(true);
    expect(r.rows[0].proconfig).toContain('search_path=""');
  });
});
