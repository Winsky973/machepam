-- Phase 3, étape 6 : limites anti-spam (PRD EF-17).
--   - 10 annonces actives au plus par compte (gratuites ; le forfait
--     boutique de la V1 permettra d'en avoir plus) ;
--   - 5 publications au plus sur 24 heures glissantes.
-- Les publications sont notées dans journal_publications, fermé à l'API :
-- effacer une annonce ne rend pas une publication.
-- Les limites s'appliquent aux actions d'un compte connecté (auth.uid()) :
-- publier, remettre en vente, renouveler. L'éditeur SQL et pg_cron ne sont
-- pas concernés.
-- Codes d'erreur : MP009 (10 actives), MP010 (5 par jour).
-- Rejouable sans erreur.

-- ---------- Journal ----------
create table if not exists public.journal_publications (
  id bigint generated always as identity primary key,
  vendeur_id uuid not null references public.profils (id) on delete cascade,
  cree_le timestamptz not null default now()
);

create index if not exists journal_publications_recentes
  on public.journal_publications (vendeur_id, cree_le desc);

alter table public.journal_publications enable row level security;
-- Aucune politique : ni lecture ni écriture par l'API
revoke all on public.journal_publications from anon, authenticated;

-- Publications des dernières 24 heures, notées une seule fois
insert into public.journal_publications (vendeur_id, cree_le)
select a.vendeur_id, a.cree_le from public.annonces a
where a.cree_le > now() - interval '24 hours'
  and not exists (select 1 from public.journal_publications);

-- ---------- Compteurs ----------
create or replace function public.quota_publication(p_vendeur uuid)
returns table (actives int, publiees_24h int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.annonces a
      where a.vendeur_id = p_vendeur and a.statut = 'aktif' and a.expire_le > now()),
    (select count(*)::int from public.journal_publications j
      where j.vendeur_id = p_vendeur and j.cree_le > now() - interval '24 hours')
$$;

revoke all on function public.quota_publication(uuid) from public, anon, authenticated;

-- Pour la page « Mete yon anons » : prévenir avant de remplir le formulaire
create or replace function public.mon_quota()
returns table (actives int, publiees_24h int, max_actives int, max_par_jour int)
language sql
stable
security definer
set search_path = ''
as $$
  select q.actives, q.publiees_24h, 10, 5 from public.quota_publication(auth.uid()) q
$$;

revoke all on function public.mon_quota() from public, anon;
grant execute on function public.mon_quota() to authenticated;

-- ---------- Limites ----------
create or replace function public.limiter_publications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actives int;
  v_recentes int;
  v_devient_active boolean;
begin
  -- Seulement pour un compte connecté (API, y compris renouveler_annonce)
  if auth.uid() is null then
    return new;
  end if;

  v_devient_active := new.statut = 'aktif' and new.expire_le > now()
    and (tg_op = 'INSERT' or not (old.statut = 'aktif' and old.expire_le > now()));
  if tg_op = 'UPDATE' and not v_devient_active then
    return new;
  end if;

  -- Un verrou par vendeur : deux envois simultanés ne dépassent pas les limites
  perform pg_advisory_xact_lock(hashtextextended('publication:' || new.vendeur_id::text, 0));
  select q.actives, q.publiees_24h into v_actives, v_recentes
  from public.quota_publication(new.vendeur_id) q;

  if v_devient_active and v_actives >= 10 then
    raise exception 'limite d''annonces actives atteinte' using errcode = 'MP009';
  end if;

  if tg_op = 'INSERT' then
    if v_recentes >= 5 then
      raise exception 'limite de publications par jour atteinte' using errcode = 'MP010';
    end if;
    insert into public.journal_publications (vendeur_id) values (new.vendeur_id);
  end if;
  return new;
end;
$$;

revoke all on function public.limiter_publications() from public, anon, authenticated;

drop trigger if exists limites_publication on public.annonces;
create trigger limites_publication
  before insert or update on public.annonces
  for each row execute function public.limiter_publications();

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.journal_publications'::regclass) then
    raise exception 'limites : RLS manquante sur journal_publications';
  end if;
  if has_table_privilege('authenticated', 'public.journal_publications', 'select')
     or has_function_privilege('authenticated', 'public.quota_publication(uuid)', 'execute') then
    raise exception 'limites : journal ou compteur ouvert à l''API';
  end if;
end $$;
