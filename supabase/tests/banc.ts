// Banc d'essai des migrations : un Postgres jetable en mémoire (PGlite), sans
// réseau ni Docker. Les objets propres à Supabase (rôles anon et authenticated,
// auth.users, auth.uid(), Storage) sont remplacés par des bouchons minimaux.
// Rien ici ne touche la base en ligne.
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DOSSIER = join(import.meta.dirname, "..", "migrations");

const BOUCHONS = `
create role anon nologin;
create role authenticated nologin;
create schema extensions;
-- Comme Supabase : les rôles de l'API utilisent les extensions (unaccent, pg_trgm)
grant usage on schema extensions to anon, authenticated;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean,
  file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
-- Comme Supabase : droits de table ouverts, c'est la RLS qui filtre
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant execute on function storage.foldername(text) to anon, authenticated;
`;

export const migrations = readdirSync(DOSSIER)
  .filter((f) => f.endsWith(".sql"))
  .sort();

export function lireMigration(nom: string) {
  return readFileSync(join(DOSSIER, nom), "utf8");
}

// Base neuve avec les bouchons ; `avant` reçoit le nom de chaque migration juste
// avant son application (pour insérer des données « d'avant »).
export async function baseNeuve(
  jusqua = migrations.at(-1),
  avant?: (db: PGlite, migration: string) => Promise<void>,
) {
  const db = new PGlite({ extensions: { unaccent, pg_trgm } });
  await db.exec(BOUCHONS);
  for (const nom of migrations) {
    await avant?.(db, nom);
    await db.exec(lireMigration(nom));
    if (nom === jusqua) break;
  }
  return db;
}

// Exécute une requête comme le ferait l'API Supabase : rôle anon (sub = null)
// ou authenticated (sub = id du compte).
export async function commeRole(db: PGlite, role: "anon" | "authenticated", sub: string | null, sql: string) {
  await db.exec(
    `reset role; select set_config('request.jwt.claim.sub', '${sub ?? ""}', false); set role ${role};`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role;");
  }
}
