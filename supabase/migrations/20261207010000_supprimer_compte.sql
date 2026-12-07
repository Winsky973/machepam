-- =====================================================================
-- MachePam · Migration 6 : suppression du compte en libre-service
--
-- Phase 2, étape 3. Sans clé secrète dans l'application :
--   1. le serveur supprime d'abord les photos du compte par l'API Storage,
--      avec la session de l'utilisateur ;
--   2. il appelle supprimer_mon_compte(), qui supprime la ligne auth.users
--      du compte connecté. Les suppressions en cascade emportent le profil,
--      les annonces, le numéro WhatsApp et les contacts journalisés.
--
-- Corrige aussi Storage : Supabase exige une règle de LECTURE pour lister
-- et supprimer des fichiers. Sans elle, remove() ne supprimait rien.
-- Chacun ne voit que son propre dossier foto/<son id>/ ; l'affichage public
-- des photos (bucket public) ne passe pas par ces règles.
--
-- Code d'erreur : MP001 connexion requise
-- =====================================================================

begin;

-- ---------- Storage : lire (lister) ses propres photos ----------
drop policy if exists "lire ses photos" on storage.objects;
create policy "lire ses photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'foto'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------- Suppression du compte connecté ----------
create or replace function public.supprimer_mon_compte()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_compte uuid := auth.uid();
begin
  if v_compte is null then
    raise exception 'connexion requise' using errcode = 'MP001';
  end if;
  -- Cascade : profils → annonces, contacts_vendeur ; evenements_contact
  delete from auth.users where id = v_compte;
end;
$$;

comment on function public.supprimer_mon_compte() is
  'Supprime le compte connecté et, en cascade, son profil, ses annonces, son numéro et ses contacts. Les photos sont supprimées avant par le serveur.';

revoke all on function public.supprimer_mon_compte() from public, anon, authenticated;
grant execute on function public.supprimer_mon_compte() to authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if has_function_privilege('anon', 'public.supprimer_mon_compte()', 'EXECUTE') then
    raise exception 'contrôle : anon peut appeler supprimer_mon_compte';
  end if;
  if not (select prosecdef from pg_proc where oid = 'public.supprimer_mon_compte()'::regprocedure) then
    raise exception 'contrôle : supprimer_mon_compte doit être security definer';
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'storage' and tablename = 'objects' and policyname = 'lire ses photos') then
    raise exception 'contrôle : règle « lire ses photos » absente';
  end if;
  -- Toutes les données d'un compte doivent partir avec lui
  if exists (
    select 1 from pg_constraint
    where contype = 'f' and confdeltype <> 'c'
      and conrelid in ('public.profils'::regclass, 'public.annonces'::regclass,
                       'public.contacts_vendeur'::regclass, 'public.evenements_contact'::regclass)
  ) then
    raise exception 'contrôle : une clé étrangère ne supprime pas en cascade';
  end if;
end;
$$;

commit;
