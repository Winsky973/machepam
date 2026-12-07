-- Phase 3, étape 5 : cycle de vie des annonces (PRD EF-15, EF-16).
--   - statuts : poko-pibliye (brouillon), ap-verifye (en attente de
--     modération), aktif, vann,
--     ekspire (expirée), kache (masquée par la modération) ;
--   - expire_le : 30 jours après la publication, renouvelable en un clic
--     (renouveler_annonce) dans les 3 derniers jours ou une fois expirée ;
--   - trigger garder_cycle_annonce : par l'API, le vendeur ne peut ni
--     prolonger lui-même son annonce, ni la sortir de « kache » ou « ap-verifye »,
--     ni changer sa date de publication (pour remonter dans la liste) ;
--   - expirer_annonces() toutes les heures avec pg_cron. Sans attendre la
--     tâche, la RLS cache déjà une annonce dont la date est passée.
-- Rejouable sans erreur. pg_cron doit être activé avant (Database → Extensions) :
-- sinon la migration passe quand même, mais sans tâche planifiée.

-- ---------- Colonnes ----------
alter table public.annonces add column if not exists expire_le timestamptz;
-- Les annonces déjà en ligne ont 30 jours à partir d'aujourd'hui
update public.annonces set expire_le = now() + interval '30 days' where expire_le is null;
alter table public.annonces alter column expire_le set default now() + interval '30 days';
alter table public.annonces alter column expire_le set not null;

-- Contrainte d'origine sans nom : nom automatique annonces_statut_check
alter table public.annonces drop constraint if exists annonces_statut_check;
alter table public.annonces drop constraint if exists annonces_statut_valide;
alter table public.annonces add constraint annonces_statut_valide
  check (statut in ('poko-pibliye', 'ap-verifye', 'aktif', 'vann', 'ekspire', 'kache'));

create index if not exists annonces_a_expirer on public.annonces (expire_le) where statut = 'aktif';

-- ---------- Garde-fou ----------
-- Fonction « invoker » : current_user est le rôle de l'appelant. Les rôles de
-- l'API (anon, authenticated) sont encadrés ; les fonctions security definer,
-- pg_cron et l'éditeur SQL (propriétaire) passent.
create or replace function public.garder_cycle_annonce()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.statut <> 'aktif' then
        raise exception 'statut interdit à la publication' using errcode = 'MP007';
      end if;
      new.cree_le := now();
      new.expire_le := now() + interval '30 days';
    else
      new.cree_le := old.cree_le;
      new.expire_le := old.expire_le;
      -- Le vendeur peut seulement marquer vendue ou remettre en vente
      if new.statut is distinct from old.statut
         and not ((old.statut, new.statut) in (('aktif', 'vann'), ('vann', 'aktif'))) then
        raise exception 'changement de statut interdit' using errcode = 'MP007';
      end if;
    end if;
  end if;

  -- Une annonce remise en vente après sa date passe directement en expirée
  if new.statut = 'aktif' and new.expire_le <= now() then
    new.statut := 'ekspire';
  end if;
  return new;
end;
$$;

drop trigger if exists cycle_de_vie on public.annonces;
create trigger cycle_de_vie
  before insert or update on public.annonces
  for each row execute function public.garder_cycle_annonce();

-- ---------- Visibilité ----------
drop policy if exists "annonces visibles" on public.annonces;
create policy "annonces visibles" on public.annonces
  for select using (
    (statut = 'aktif' and expire_le > now())
    or (select auth.uid()) = vendeur_id
  );

-- ---------- Renouveler (vendeur) ----------
create or replace function public.renouveler_annonce(p_annonce uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_expire timestamptz;
begin
  if auth.uid() is null then
    raise exception 'connexion requise' using errcode = 'MP001';
  end if;

  update public.annonces a
  set expire_le = now() + interval '30 days', statut = 'aktif'
  where a.id = p_annonce
    and a.vendeur_id = auth.uid()
    and (a.statut = 'ekspire' or (a.statut = 'aktif' and a.expire_le < now() + interval '3 days'))
  returning a.expire_le into v_expire;

  if not found then
    raise exception 'renouvellement impossible' using errcode = 'MP008';
  end if;
  return v_expire;
end;
$$;

revoke all on function public.renouveler_annonce(uuid) from public, anon;
grant execute on function public.renouveler_annonce(uuid) to authenticated;

-- ---------- Expirer (tâche planifiée) ----------
create or replace function public.expirer_annonces()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with expirees as (
    update public.annonces set statut = 'ekspire'
    where statut = 'aktif' and expire_le <= now()
    returning 1
  )
  select count(*)::int from expirees
$$;

revoke all on function public.expirer_annonces() from public, anon, authenticated;

-- ---------- Contact : plus de numéro pour une annonce expirée ----------
create or replace function public.contact_vendeur(p_annonce uuid)
returns table (whatsapp text, titre text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_acheteur uuid := auth.uid();
  v_vendeur uuid;
  v_titre text;
  v_numero text;
  v_recents int;
begin
  if v_acheteur is null then
    raise exception 'connexion requise' using errcode = 'MP001';
  end if;

  select a.vendeur_id, a.titre into v_vendeur, v_titre
  from public.annonces a
  where a.id = p_annonce and a.statut = 'aktif' and a.expire_le > now();
  if not found then
    raise exception 'annonce introuvable' using errcode = 'MP003';
  end if;

  -- Un verrou par acheteur : deux clics simultanés ne dépassent pas la limite
  perform pg_advisory_xact_lock(hashtextextended(v_acheteur::text, 0));

  select count(*) into v_recents
  from public.evenements_contact e
  where e.acheteur_id = v_acheteur and e.cree_le > now() - interval '1 hour';
  if v_recents >= 30 then
    raise exception 'limite de contacts atteinte' using errcode = 'MP002';
  end if;

  select c.whatsapp into v_numero
  from public.contacts_vendeur c
  where c.utilisateur_id = v_vendeur;
  if v_numero is null then
    raise exception 'vendeur sans numéro' using errcode = 'MP004';
  end if;

  insert into public.evenements_contact (annonce_id, acheteur_id) values (p_annonce, v_acheteur);

  return query select v_numero, v_titre;
end;
$$;

-- ---------- Tâche horaire ----------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Même nom : la tâche est remplacée, pas dupliquée
    perform cron.schedule('expirer-annonces', '7 * * * *', 'select public.expirer_annonces()');
  else
    raise notice 'pg_cron absent : pas de tâche planifiée (la RLS cache quand même les annonces expirées)';
  end if;
end $$;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'cycle_de_vie' and tgrelid = 'public.annonces'::regclass) then
    raise exception 'cycle de vie : trigger manquant';
  end if;
  if has_function_privilege('anon', 'public.renouveler_annonce(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.expirer_annonces()', 'execute') then
    raise exception 'cycle de vie : droits de fonction trop ouverts';
  end if;
end $$;
