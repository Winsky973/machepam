-- =====================================================================
-- MachePam · Migration 1 : état initial de la base (Supabase / PostgreSQL)
--
-- DÉJÀ APPLIQUÉE EN PRODUCTION (6 décembre 2026) : ne pas la relancer sur
-- la base en ligne. Elle décrit la base telle qu'elle est, pour pouvoir
-- recréer une base neuve (locale ou de test) en appliquant les migrations
-- dans l'ordre. Ancien nom du fichier : supabase/schema.sql.
--
-- Le script reste idempotent : relancé par erreur, il ne supprime aucune donnée.
-- =====================================================================

-- ---------- Recherche sans accents (telefon = telefòn) ----------
create extension if not exists unaccent with schema extensions;

create or replace function public.f_unaccent(text)
returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- ---------- Profils (un par compte) ----------
create table if not exists public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  nom text not null default '' check (char_length(nom) <= 60),
  whatsapp text check (whatsapp ~ '^[0-9]{10,15}$'),
  cree_le timestamptz not null default now()
);

alter table public.profils enable row level security;

-- Nom et WhatsApp sont affichés sur les annonces : lecture publique.
drop policy if exists "profils lisibles par tous" on public.profils;
create policy "profils lisibles par tous" on public.profils
  for select using (true);

drop policy if exists "chacun modifie son profil" on public.profils;
create policy "chacun modifie son profil" on public.profils
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Création automatique du profil à l'inscription
create or replace function public.creer_profil()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profils (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists a_l_inscription on auth.users;
create trigger a_l_inscription
  after insert on auth.users
  for each row execute function public.creer_profil();

-- Profils des comptes déjà créés avant ce script
insert into public.profils (id) select id from auth.users on conflict do nothing;

-- ---------- Annonces ----------
create table if not exists public.annonces (
  id uuid primary key default gen_random_uuid(),
  vendeur_id uuid not null references public.profils (id) on delete cascade,
  titre text not null check (char_length(titre) between 5 and 100),
  description text not null default '' check (char_length(description) <= 3000),
  prix numeric(14, 2) not null check (prix >= 0),
  devise text not null default 'HTG' check (devise in ('HTG', 'USD')),
  -- Prix converti en gourdes pour les filtres (taux indicatif 131 HTG = 1 USD,
  -- le même que TAUX_USD_HTG dans src/lib/format.ts)
  prix_htg numeric(16, 2) generated always as (
    case when devise = 'USD' then prix * 131 else prix end
  ) stored,
  categorie text not null,
  departement text not null,
  commune text not null check (char_length(commune) between 2 and 60),
  photos text[] not null default '{}' check (cardinality(photos) <= 5),
  statut text not null default 'aktif' check (statut in ('aktif', 'vann')),
  recherche text generated always as (
    public.f_unaccent(lower(titre || ' ' || description))
  ) stored,
  cree_le timestamptz not null default now()
);

create index if not exists annonces_recentes on public.annonces (statut, cree_le desc);
create index if not exists annonces_categorie on public.annonces (categorie);
create index if not exists annonces_departement on public.annonces (departement);
create index if not exists annonces_vendeur on public.annonces (vendeur_id);

alter table public.annonces enable row level security;

-- Tout le monde voit les annonces actives ; le vendeur voit aussi les siennes vendues.
drop policy if exists "annonces visibles" on public.annonces;
create policy "annonces visibles" on public.annonces
  for select using (statut = 'aktif' or (select auth.uid()) = vendeur_id);

drop policy if exists "publier en son nom" on public.annonces;
create policy "publier en son nom" on public.annonces
  for insert to authenticated
  with check ((select auth.uid()) = vendeur_id);

drop policy if exists "modifier ses annonces" on public.annonces;
create policy "modifier ses annonces" on public.annonces
  for update to authenticated
  using ((select auth.uid()) = vendeur_id)
  with check ((select auth.uid()) = vendeur_id);

drop policy if exists "supprimer ses annonces" on public.annonces;
create policy "supprimer ses annonces" on public.annonces
  for delete to authenticated
  using ((select auth.uid()) = vendeur_id);

-- ---------- Droits d'accès de l'API ----------
-- Les projets Supabase récents n'ouvrent plus les nouvelles tables par défaut.
-- On donne le strict nécessaire ; les règles RLS ci-dessus filtrent ensuite ligne par ligne.
grant usage on schema public to anon, authenticated;
grant select on public.annonces, public.profils to anon, authenticated;
grant insert, update, delete on public.annonces to authenticated;
-- Profil : seuls le nom et le WhatsApp sont modifiables (pas l'id ni la date)
grant update (nom, whatsapp) on public.profils to authenticated;
grant execute on function public.f_unaccent(text) to anon, authenticated;

-- ---------- Photos (Storage) ----------
-- Bucket public en lecture, 2 Mo max par photo, images seulement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Chacun n'écrit / ne supprime que dans son dossier : foto/<son id>/...
drop policy if exists "envoyer ses photos" on storage.objects;
create policy "envoyer ses photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'foto'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "supprimer ses photos" on storage.objects;
create policy "supprimer ses photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'foto'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
