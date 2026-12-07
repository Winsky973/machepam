import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baseNeuve, commeRole, lireMigration } from "./banc";

const MIGRATION = "20261207000000_demandes_code.sql";

const appel = (email: string, ip = "190.115.1.1") =>
  `select public.demander_code('${email}', '${ip}') as reste`;

async function codeErreur(promesse: Promise<unknown>) {
  try {
    await promesse;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return "aucune erreur";
}

describe("migration demandes_code", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await baseNeuve(MIGRATION);
  }, 60_000);

  it("peut être rejouée sans erreur", async () => {
    await expect(db.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });

  it("accepte 5 codes par heure puis refuse le 6e", async () => {
    const restes = [];
    for (let i = 0; i < 5; i++) {
      const r = await commeRole(db, "anon", null, appel("jean@gmail.com"));
      restes.push(r.rows[0].reste);
    }
    expect(restes).toEqual([4, 3, 2, 1, 0]);
    expect(await codeErreur(commeRole(db, "anon", null, appel("jean@gmail.com")))).toBe("MP005");
  });

  it("ne mélange pas les adresses, ni la casse", async () => {
    expect(await codeErreur(commeRole(db, "anon", null, appel(" JEAN@gmail.com ")))).toBe("MP005");
    const r = await commeRole(db, "anon", null, appel("marie@gmail.com"));
    expect(r.rows[0].reste).toBe(4);
  });

  it("ne laisse personne bloquer l'adresse d'un autre depuis une autre IP", async () => {
    const r = await commeRole(db, "anon", null, appel("jean@gmail.com", "200.1.2.3"));
    expect(r.rows[0].reste).toBe(4);
  });

  it("oublie les demandes de plus d'une heure", async () => {
    await db.exec("update public.demandes_code set cree_le = now() - interval '2 hours'");
    const r = await commeRole(db, "anon", null, appel("jean@gmail.com"));
    expect(r.rows[0].reste).toBe(4);
    const n = await db.query<{ n: number }>("select count(*)::int as n from public.demandes_code");
    expect(n.rows[0].n).toBe(1);
  });

  it("refuse une adresse invalide", async () => {
    expect(await codeErreur(commeRole(db, "anon", null, appel("pa-bon@")))).toBe("MP006");
  });

  it("ne garde ni l'email ni l'IP en clair", async () => {
    const r = await db.query<{ cle: string }>("select cle from public.demandes_code");
    for (const { cle } of r.rows) expect(cle).toMatch(/^[0-9a-f]{64}$/);
  });

  it("ne laisse pas lire ni écrire la table par l'API", async () => {
    await expect(commeRole(db, "anon", null, "select * from public.demandes_code")).rejects.toThrow(/permission denied/);
    await expect(
      commeRole(db, "anon", null, `insert into public.demandes_code (cle) values (repeat('a', 64))`),
    ).rejects.toThrow(/permission denied/);
  });
});
