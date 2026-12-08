-- Phase 5, étape 2 : rôles et favoris.
--
-- Rôles : profils.role (user, moderator, admin) et profils.banni. Ces deux
-- colonnes ne sont ni lisibles ni modifiables par l'API (droits colonne par
-- colonne sur profils depuis 20261206030000) : personne ne se nomme
-- modérateur. Un rôle se donne depuis l'éditeur SQL (supabase/README.md).
-- is_moderator() les lit pour le compte connecté.
--
-- Favoris : un compte enregistre une annonce une fois ; il ne voit et ne
-- touche que les siens.

-- ---------- Rôles ----------
alter table public.profils add column if not exists role text not null default 'user';
alter table public.profils drop constraint if exists profils_role_valide;
alter table public.profils add constraint profils_role_valide check (role in ('user', 'moderator', 'admin'));
alter table public.profils add column if not exists banni boolean not null default false;

-- Vrai pour un modérateur ou un administrateur non banni
create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profils p
    where p.id = (select auth.uid()) and p.role in ('moderator', 'admin') and not p.banni
  )
$$;

revoke all on function public.is_moderator() from public;
grant execute on function public.is_moderator() to anon, authenticated;

-- ---------- Favoris ----------
create table if not exists public.favoris (
  utilisateur_id uuid not null default auth.uid() references public.profils (id) on delete cascade,
  annonce_id uuid not null references public.annonces (id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (utilisateur_id, annonce_id)
);

create index if not exists favoris_annonce on public.favoris (annonce_id);
create index if not exists favoris_recents on public.favoris (utilisateur_id, cree_le desc);

alter table public.favoris enable row level security;

drop policy if exists "chacun voit ses favoris" on public.favoris;
create policy "chacun voit ses favoris" on public.favoris
  for select to authenticated using ((select auth.uid()) = utilisateur_id);

drop policy if exists "chacun ajoute ses favoris" on public.favoris;
create policy "chacun ajoute ses favoris" on public.favoris
  for insert to authenticated with check ((select auth.uid()) = utilisateur_id);

drop policy if exists "chacun retire ses favoris" on public.favoris;
create policy "chacun retire ses favoris" on public.favoris
  for delete to authenticated using ((select auth.uid()) = utilisateur_id);

revoke all on public.favoris from anon, authenticated;
grant select, insert, delete on public.favoris to authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if has_column_privilege('authenticated', 'public.profils', 'role', 'UPDATE')
     or has_column_privilege('authenticated', 'public.profils', 'banni', 'UPDATE')
     or has_column_privilege('anon', 'public.profils', 'role', 'SELECT') then
    raise exception 'rôles : role ou banni ouverts à l''API';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.favoris'::regclass) then
    raise exception 'favoris : RLS manquante';
  end if;
  if has_table_privilege('anon', 'public.favoris', 'SELECT')
     or has_table_privilege('authenticated', 'public.favoris', 'UPDATE') then
    raise exception 'favoris : droits trop larges';
  end if;
end $$;
