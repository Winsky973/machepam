-- =====================================================================
-- MachePam · Migration 5 : limite des codes de connexion
--
-- Phase 2, étape 2. Au plus 5 codes par heure pour une même adresse email
-- depuis une même adresse IP. Le serveur (action envoyerCode) appelle
-- demander_code() avant de demander l'envoi à Supabase Auth.
--
-- Pourquoi email ET IP : la fonction est appelable sans compte (on n'est pas
-- encore connecté). Avec l'email seul, n'importe qui pourrait épuiser le quota
-- d'une autre personne et l'empêcher de se connecter pendant une heure.
-- Les limites propres à Supabase (60 s entre deux emails à la même adresse,
-- plafond d'emails par heure pour le projet) restent en place en plus.
--
-- Vie privée : seule une empreinte SHA-256 de « email|ip » est gardée, et
-- chaque ligne est effacée au bout d'une heure.
--
-- Codes d'erreur : MP005 limite atteinte · MP006 adresse invalide
-- =====================================================================

begin;

create table if not exists public.demandes_code (
  id bigint generated always as identity primary key,
  cle text not null check (cle ~ '^[0-9a-f]{64}$'),
  cree_le timestamptz not null default now()
);

create index if not exists demandes_code_cle on public.demandes_code (cle, cree_le desc);
create index if not exists demandes_code_date on public.demandes_code (cree_le);

comment on table public.demandes_code is
  'Demandes de code de connexion de la dernière heure (empreinte email|ip). Écrite seulement par demander_code().';

-- RLS sans politique : aucun accès direct par l'API
alter table public.demandes_code enable row level security;
revoke all on public.demandes_code from anon, authenticated;

create or replace function public.demander_code(p_email text, p_ip text default '')
returns integer -- codes encore possibles dans l'heure après celui-ci
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_cle text;
  v_recentes int;
begin
  if char_length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'adresse invalide' using errcode = 'MP006';
  end if;

  v_cle := encode(sha256(convert_to(v_email || '|' || left(coalesce(p_ip, ''), 64), 'UTF8')), 'hex');

  -- Deux demandes simultanées pour la même clé ne dépassent pas la limite
  perform pg_advisory_xact_lock(hashtextextended(v_cle, 0));

  -- Rien n'est gardé plus d'une heure
  delete from public.demandes_code where cree_le < now() - interval '1 hour';

  select count(*) into v_recentes from public.demandes_code d where d.cle = v_cle;
  if v_recentes >= 5 then
    raise exception 'limite de codes atteinte' using errcode = 'MP005';
  end if;

  insert into public.demandes_code (cle) values (v_cle);
  return 4 - v_recentes;
end;
$$;

comment on function public.demander_code(text, text) is
  'Compte une demande de code de connexion : 5 par heure au plus pour un même couple email + IP.';

revoke all on function public.demander_code(text, text) from public, anon, authenticated;
grant execute on function public.demander_code(text, text) to anon, authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.demandes_code'::regclass) then
    raise exception 'contrôle : RLS désactivée sur demandes_code';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demandes_code') then
    raise exception 'contrôle : demandes_code ne doit avoir aucune politique';
  end if;
  if has_table_privilege('anon', 'public.demandes_code', 'SELECT')
     or has_table_privilege('anon', 'public.demandes_code', 'INSERT')
     or has_table_privilege('authenticated', 'public.demandes_code', 'SELECT') then
    raise exception 'contrôle : demandes_code est accessible par l''API';
  end if;
  if not has_function_privilege('anon', 'public.demander_code(text, text)', 'EXECUTE') then
    raise exception 'contrôle : la page de connexion ne peut pas appeler demander_code';
  end if;
  if not (select prosecdef from pg_proc where oid = 'public.demander_code(text, text)'::regprocedure) then
    raise exception 'contrôle : demander_code doit être security definer';
  end if;
end;
$$;

commit;
