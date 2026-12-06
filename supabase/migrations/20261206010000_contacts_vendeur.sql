-- =====================================================================
-- MachePam · Migration 2 : numéros WhatsApp dans une table protégée
--
-- Phase 1, étape 3. Le numéro quitte peu à peu profils.whatsapp (lisible par
-- tous) pour contacts_vendeur, lisible seulement par son propriétaire.
-- Rien n'est supprimé ici : profils.whatsapp reste en place tant que le site
-- en ligne s'en sert (une migration ultérieure la retirera).
--
-- À lancer en une fois dans l'éditeur SQL : tout est dans une transaction,
-- et les contrôles de la fin annulent tout si une règle manque.
-- =====================================================================

begin;

-- ---------- Table ----------
create table if not exists public.contacts_vendeur (
  utilisateur_id uuid primary key references public.profils (id) on delete cascade,
  -- Format international, chiffres seulement (ex. 50937123456)
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,15}$'),
  -- Rempli par le serveur quand le numéro aura été vérifié (code WhatsApp, plus tard)
  verifie_le timestamptz,
  modifie_le timestamptz not null default now()
);

comment on table public.contacts_vendeur is
  'Numéro WhatsApp des vendeurs. Jamais lisible par les autres comptes : il ne sort que par une fonction dédiée.';

-- Date de modification tenue par la base
create or replace function public.contacts_vendeur_horodater()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

drop trigger if exists horodater on public.contacts_vendeur;
create trigger horodater
  before update on public.contacts_vendeur
  for each row execute function public.contacts_vendeur_horodater();

-- ---------- Règles d'accès (RLS) ----------
alter table public.contacts_vendeur enable row level security;

drop policy if exists "lire son contact" on public.contacts_vendeur;
create policy "lire son contact" on public.contacts_vendeur
  for select to authenticated
  using ((select auth.uid()) = utilisateur_id);

drop policy if exists "créer son contact" on public.contacts_vendeur;
create policy "créer son contact" on public.contacts_vendeur
  for insert to authenticated
  with check ((select auth.uid()) = utilisateur_id);

drop policy if exists "modifier son contact" on public.contacts_vendeur;
create policy "modifier son contact" on public.contacts_vendeur
  for update to authenticated
  using ((select auth.uid()) = utilisateur_id)
  with check ((select auth.uid()) = utilisateur_id);

drop policy if exists "supprimer son contact" on public.contacts_vendeur;
create policy "supprimer son contact" on public.contacts_vendeur
  for delete to authenticated
  using ((select auth.uid()) = utilisateur_id);

-- ---------- Droits de l'API ----------
-- Rien pour anon. Pour un compte connecté : son propre numéro seulement (RLS),
-- et jamais la date de vérification, réservée au serveur.
revoke all on public.contacts_vendeur from anon, authenticated;
grant select, delete on public.contacts_vendeur to authenticated;
grant insert (utilisateur_id, whatsapp) on public.contacts_vendeur to authenticated;
grant update (whatsapp) on public.contacts_vendeur to authenticated;

-- ---------- Copie des numéros existants ----------
insert into public.contacts_vendeur (utilisateur_id, whatsapp)
select id, whatsapp from public.profils where whatsapp is not null
on conflict (utilisateur_id) do update set whatsapp = excluded.whatsapp;

-- ---------- Pont temporaire ----------
-- Le site en ligne enregistre encore le numéro dans profils.whatsapp : on le
-- recopie dans contacts_vendeur jusqu'à la migration qui retirera la colonne
-- (elle supprimera aussi ce déclencheur).
create or replace function public.profils_recopier_whatsapp()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.whatsapp is null then
    delete from public.contacts_vendeur where utilisateur_id = new.id;
  else
    insert into public.contacts_vendeur (utilisateur_id, whatsapp)
    values (new.id, new.whatsapp)
    on conflict (utilisateur_id) do update set whatsapp = excluded.whatsapp;
  end if;
  return new;
end;
$$;

revoke all on function public.profils_recopier_whatsapp() from public, anon, authenticated;

drop trigger if exists recopier_whatsapp on public.profils;
create trigger recopier_whatsapp
  after insert or update of whatsapp on public.profils
  for each row execute function public.profils_recopier_whatsapp();

-- ---------- Contrôles (lecture seule) ----------
-- Lisent le catalogue de Postgres : en cas d'écart, exception et tout est annulé.
do $$
declare
  manquants int;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.contacts_vendeur'::regclass) then
    raise exception 'contrôle : RLS désactivée sur contacts_vendeur';
  end if;

  if has_table_privilege('anon', 'public.contacts_vendeur', 'SELECT')
     or has_column_privilege('anon', 'public.contacts_vendeur', 'whatsapp', 'SELECT') then
    raise exception 'contrôle : anon peut lire contacts_vendeur';
  end if;

  if has_column_privilege('authenticated', 'public.contacts_vendeur', 'verifie_le', 'UPDATE')
     or has_column_privilege('authenticated', 'public.contacts_vendeur', 'verifie_le', 'INSERT') then
    raise exception 'contrôle : un compte peut écrire verifie_le';
  end if;

  if (select count(*) from pg_policies
      where schemaname = 'public' and tablename = 'contacts_vendeur'
        and roles = '{authenticated}'
        and coalesce(qual, with_check) like '%auth.uid()%utilisateur_id%') <> 4 then
    raise exception 'contrôle : les 4 politiques « son contact » ne sont pas en place';
  end if;

  select count(*) into manquants
  from public.profils p
  left join public.contacts_vendeur c on c.utilisateur_id = p.id and c.whatsapp = p.whatsapp
  where p.whatsapp is not null and c.utilisateur_id is null;
  if manquants > 0 then
    raise exception 'contrôle : % numéro(s) non recopié(s)', manquants;
  end if;
end;
$$;

commit;
