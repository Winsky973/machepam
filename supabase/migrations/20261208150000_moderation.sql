-- Phase 5, étape 4 : modération.
--
-- Trois décisions sur une annonce signalée, réservées à is_moderator() :
--   - remete       : l'annonce revient en ligne (si elle était masquée) ;
--   - kenbe-kache  : elle reste (ou passe) masquée ;
--   - bani         : le vendeur est banni, toutes ses annonces en ligne sont masquées.
-- Chaque décision clôt les signalements en attente (traite_le) et s'inscrit
-- dans actions_moderation, lisible par les modérateurs seulement. Ni la table
-- ni les signalements ne s'écrivent directement : tout passe par les fonctions
-- moderer_annonce() et bannir_vendeur() (security definer).
--
-- Un compte banni ne publie plus et ne modifie plus ses annonces (code MP014).
-- On lève un bannissement depuis l'éditeur SQL (supabase/README.md).
--
-- Codes : MP013 (réservé à la modération), MP014 (compte banni),
-- MP015 (décision impossible : annonce introuvable, vendeur modérateur…).

-- ---------- Journal ----------
create table if not exists public.actions_moderation (
  id uuid primary key default gen_random_uuid(),
  annonce_id uuid references public.annonces (id) on delete set null,
  vendeur_id uuid references auth.users (id) on delete set null,
  moderateur_id uuid references auth.users (id) on delete set null,
  action text not null constraint actions_moderation_action_valide
    check (action in ('remete', 'kenbe-kache', 'bani')),
  note text constraint actions_moderation_note_courte check (char_length(note) <= 500),
  -- Premier signalement en attente au moment de la décision : sert au temps moyen de traitement
  premier_signalement timestamptz,
  cree_le timestamptz not null default now()
);

create index if not exists actions_moderation_recentes on public.actions_moderation (cree_le desc);

alter table public.actions_moderation enable row level security;

drop policy if exists "modérateurs lisent le journal" on public.actions_moderation;
create policy "modérateurs lisent le journal" on public.actions_moderation
  for select to authenticated using ((select public.is_moderator()));

revoke all on public.actions_moderation from anon, authenticated;
grant select on public.actions_moderation to authenticated;

-- ---------- Compte banni : plus de publication ----------
-- Vise le vendeur lui-même (vendeur_id = auth.uid()), y compris à travers
-- renouveler_annonce() ; pas un modérateur ni le masquage automatique.
create or replace function public.refuser_vendeur_banni()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.vendeur_id = auth.uid()
     and exists (select 1 from public.profils p where p.id = new.vendeur_id and p.banni) then
    raise exception 'compte banni' using errcode = 'MP014';
  end if;
  return new;
end;
$$;

drop trigger if exists refuser_banni on public.annonces;
create trigger refuser_banni
  before insert or update on public.annonces
  for each row execute function public.refuser_vendeur_banni();

-- ---------- Décisions ----------
create or replace function public.moderer_annonce(p_annonce uuid, p_action text, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_vendeur uuid;
  v_statut text;
  v_premier timestamptz;
begin
  if not public.is_moderator() then
    raise exception 'réservé à la modération' using errcode = 'MP013';
  end if;
  if p_action not in ('remete', 'kenbe-kache') then
    raise exception 'décision inconnue' using errcode = 'MP015';
  end if;

  select a.vendeur_id, a.statut into v_vendeur, v_statut
  from public.annonces a where a.id = p_annonce for update;
  if v_vendeur is null or v_statut not in ('aktif', 'kache') then
    raise exception 'annonce introuvable' using errcode = 'MP015';
  end if;

  if p_action = 'remete' then
    if exists (select 1 from public.profils p where p.id = v_vendeur and p.banni) then
      raise exception 'vendeur banni' using errcode = 'MP015';
    end if;
    update public.annonces set statut = 'aktif' where id = p_annonce and statut = 'kache';
  else
    update public.annonces set statut = 'kache' where id = p_annonce and statut = 'aktif';
  end if;

  select min(s.cree_le) into v_premier
  from public.signalements s where s.annonce_id = p_annonce and s.traite_le is null;
  update public.signalements set traite_le = now() where annonce_id = p_annonce and traite_le is null;

  insert into public.actions_moderation (annonce_id, vendeur_id, moderateur_id, action, note, premier_signalement)
  values (p_annonce, v_vendeur, auth.uid(), p_action, nullif(trim(p_note), ''), v_premier);
end;
$$;

create or replace function public.bannir_vendeur(p_annonce uuid, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_vendeur uuid;
  v_premier timestamptz;
begin
  if not public.is_moderator() then
    raise exception 'réservé à la modération' using errcode = 'MP013';
  end if;

  select a.vendeur_id into v_vendeur from public.annonces a where a.id = p_annonce;
  if v_vendeur is null then
    raise exception 'annonce introuvable' using errcode = 'MP015';
  end if;
  -- Ni soi-même, ni un autre modérateur : un rôle se retire depuis l'éditeur SQL
  if v_vendeur = auth.uid()
     or exists (select 1 from public.profils p where p.id = v_vendeur and p.role in ('moderator', 'admin')) then
    raise exception 'vendeur modérateur' using errcode = 'MP015';
  end if;

  update public.profils set banni = true where id = v_vendeur;
  update public.annonces set statut = 'kache'
  where vendeur_id = v_vendeur and statut in ('aktif', 'ap-verifye');

  select min(s.cree_le) into v_premier
  from public.signalements s where s.annonce_id = p_annonce and s.traite_le is null;
  update public.signalements s set traite_le = now()
  from public.annonces a
  where a.id = s.annonce_id and a.vendeur_id = v_vendeur and s.traite_le is null;

  insert into public.actions_moderation (annonce_id, vendeur_id, moderateur_id, action, note, premier_signalement)
  values (p_annonce, v_vendeur, auth.uid(), 'bani', nullif(trim(p_note), ''), v_premier);
end;
$$;

-- ---------- Lectures pour /moderasyon ----------
-- Une ligne par annonce qui a des signalements en attente, la plus urgente
-- d'abord : masquée, puis la plus signalée, puis la plus ancienne. Lit aussi
-- les annonces masquées, que la RLS cache au modérateur.
create or replace function public.file_moderation()
returns table (
  annonce_id uuid,
  titre text,
  description text,
  prix bigint,
  devise text,
  gratuit boolean,
  statut text,
  photo text,
  vendeur_id uuid,
  vendeur_nom text,
  vendeur_depuis timestamptz,
  vendeur_annonces integer,
  signalements integer,
  premier timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'réservé à la modération' using errcode = 'MP013';
  end if;
  return query
    select a.id, a.titre, a.description, a.prix, a.devise, a.gratuit, a.statut, a.photos[1],
      a.vendeur_id, p.nom, p.cree_le,
      (select count(*)::int from public.annonces x where x.vendeur_id = a.vendeur_id),
      count(s.id)::int, min(s.cree_le)
    from public.signalements s
    join public.annonces a on a.id = s.annonce_id
    left join public.profils p on p.id = a.vendeur_id
    where s.traite_le is null
    group by a.id, p.id
    order by (a.statut = 'kache') desc, count(s.id) desc, min(s.cree_le)
    limit 200;
end;
$$;

-- Les quatre compteurs de l'écran ; le temps moyen et les bannissements sur 7 jours
create or replace function public.compteurs_moderation()
returns table (en_attente integer, kache_otomatik integer, tan_mwayen_minit integer, bani_semen integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'réservé à la modération' using errcode = 'MP013';
  end if;
  return query
    select
      (select count(distinct s.annonce_id)::int from public.signalements s where s.traite_le is null),
      (select count(distinct s.annonce_id)::int from public.signalements s
        join public.annonces a on a.id = s.annonce_id
        where s.traite_le is null and a.statut = 'kache'),
      (select round(extract(epoch from avg(m.cree_le - m.premier_signalement)) / 60)::int
        from public.actions_moderation m
        where m.cree_le > now() - interval '7 days' and m.premier_signalement is not null),
      (select count(*)::int from public.actions_moderation m
        where m.action = 'bani' and m.cree_le > now() - interval '7 days');
end;
$$;

revoke all on function public.refuser_vendeur_banni() from public, anon, authenticated;
revoke all on function public.moderer_annonce(uuid, text, text) from public, anon;
revoke all on function public.bannir_vendeur(uuid, text) from public, anon;
revoke all on function public.file_moderation() from public, anon;
revoke all on function public.compteurs_moderation() from public, anon;
grant execute on function public.moderer_annonce(uuid, text, text) to authenticated;
grant execute on function public.bannir_vendeur(uuid, text) to authenticated;
grant execute on function public.file_moderation() to authenticated;
grant execute on function public.compteurs_moderation() to authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.actions_moderation'::regclass) then
    raise exception 'actions_moderation : RLS manquante';
  end if;
  if has_table_privilege('anon', 'public.actions_moderation', 'SELECT')
     or has_table_privilege('authenticated', 'public.actions_moderation', 'INSERT')
     or has_table_privilege('authenticated', 'public.actions_moderation', 'UPDATE')
     or has_table_privilege('authenticated', 'public.actions_moderation', 'DELETE') then
    raise exception 'actions_moderation : droits trop larges';
  end if;
  if has_function_privilege('anon', 'public.moderer_annonce(uuid, text, text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.bannir_vendeur(uuid, text)', 'EXECUTE') then
    raise exception 'modération : fonctions ouvertes à anon';
  end if;
end $$;
