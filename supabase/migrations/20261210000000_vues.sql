-- C4 : nombre de vues de chaque annonce, montré à son vendeur seulement
-- (Anons mwen : « 41 vizit », colonne Vizit). Jamais sur la fiche publique.
--
-- Une vue = un visiteur, une annonce, un jour (heure d'Haïti). Ne comptent pas :
-- le vendeur sur ses propres annonces, les annonces qui ne sont pas en ligne.
-- Les robots et les visites hors production sont écartés avant, par la route
-- vizit/[id] (src/lib/vues.ts).
--
-- Visiteur : son compte s'il est connecté, sinon l'adresse IP transmise par la
-- route. Vie privée : seule une empreinte SHA-256 de « visiteur|annonce » est
-- gardée, effacée au bout de 2 jours (purger_vues, pg_cron). Les totaux vivent
-- dans une table à part : une écriture dans annonces relancerait le calcul de
-- la recherche (trigger recherche_annonce) à chaque vue.
--
-- Limite connue : la fonction est appelable sans compte et l'IP vient de
-- l'appelant ; sans clé secrète dans l'application, un compteur peut être
-- gonflé par quelqu'un de décidé. Les chiffres restent indicatifs.
--
-- Rejouable sans erreur. pg_cron doit être activé pour la purge (déjà le cas
-- pour expirer_annonces).

begin;

-- ---------- Totaux ----------
create table if not exists public.vues_annonces (
  annonce_id uuid primary key references public.annonces (id) on delete cascade,
  total int not null default 0 check (total >= 0)
);

comment on table public.vues_annonces is
  'Nombre de vues de chaque annonce. Écrit seulement par compter_vue(), lu par vues_mes_annonces() ; aucun accès direct par l''API.';

alter table public.vues_annonces enable row level security;
revoke all on public.vues_annonces from anon, authenticated;

-- ---------- Visiteurs du jour (doublons) ----------
create table if not exists public.vues_du_jour (
  annonce_id uuid not null references public.annonces (id) on delete cascade,
  jour date not null,
  empreinte text not null,
  primary key (annonce_id, jour, empreinte)
);

create index if not exists vues_du_jour_jour on public.vues_du_jour (jour);

comment on table public.vues_du_jour is
  'Empreintes SHA-256 « visiteur|annonce » des 2 derniers jours, pour compter une vue par visiteur et par jour. Aucun accès direct par l''API.';

alter table public.vues_du_jour enable row level security;
revoke all on public.vues_du_jour from anon, authenticated;

-- ---------- Compter une vue ----------
create or replace function public.compter_vue(p_annonce uuid, p_ip text default '')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_compte uuid := auth.uid();
  v_vendeur uuid;
  v_visiteur text;
  v_nouvelle int;
begin
  select a.vendeur_id into v_vendeur
  from public.annonces a
  where a.id = p_annonce and a.statut = 'aktif' and a.expire_le > now();
  -- Annonce absente ou plus en ligne, ou vendeur chez lui : rien à compter
  if v_vendeur is null or v_vendeur = v_compte then
    return;
  end if;

  v_visiteur := case
    when v_compte is not null then 'compte:' || v_compte::text
    when coalesce(p_ip, '') <> '' then 'ip:' || left(p_ip, 64)
  end;
  -- Ni compte ni IP : impossible d'écarter les doublons, on ne compte pas
  if v_visiteur is null then
    return;
  end if;

  insert into public.vues_du_jour (annonce_id, jour, empreinte)
  values (
    p_annonce,
    (now() at time zone 'America/Port-au-Prince')::date,
    encode(sha256(convert_to(v_visiteur || '|' || p_annonce::text, 'UTF8')), 'hex')
  )
  on conflict do nothing;
  get diagnostics v_nouvelle = row_count;

  if v_nouvelle > 0 then
    insert into public.vues_annonces as v (annonce_id, total) values (p_annonce, 1)
    on conflict (annonce_id) do update set total = v.total + 1;
  end if;
end;
$$;

comment on function public.compter_vue(uuid, text) is
  'Compte une vue : un visiteur (compte, sinon IP) par annonce et par jour, sans le vendeur, annonces en ligne seulement.';

revoke all on function public.compter_vue(uuid, text) from public;
grant execute on function public.compter_vue(uuid, text) to anon, authenticated;

-- ---------- Lecture par le vendeur ----------
create or replace function public.vues_mes_annonces()
returns table (annonce_id uuid, vues int)
language sql
stable
security definer
set search_path = ''
as $$
  select v.annonce_id, v.total
  from public.vues_annonces v
  join public.annonces a on a.id = v.annonce_id
  where a.vendeur_id = auth.uid()
$$;

revoke all on function public.vues_mes_annonces() from public, anon;
grant execute on function public.vues_mes_annonces() to authenticated;

-- ---------- Purge des empreintes ----------
create or replace function public.purger_vues()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.vues_du_jour
  where jour < (now() at time zone 'America/Port-au-Prince')::date - 1
$$;

revoke all on function public.purger_vues() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Même nom : la tâche est remplacée, pas dupliquée
    perform cron.schedule('purger-vues', '23 9 * * *', 'select public.purger_vues()');
  else
    raise notice 'pg_cron absent : les empreintes de vues ne seront pas purgées';
  end if;
end $$;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if has_function_privilege('anon', 'public.vues_mes_annonces()', 'EXECUTE') then
    raise exception 'vues_mes_annonces : ouverte à anon';
  end if;
  if has_function_privilege('authenticated', 'public.purger_vues()', 'EXECUTE') then
    raise exception 'purger_vues : ouverte à l''API';
  end if;
  if has_table_privilege('anon', 'public.vues_du_jour', 'SELECT')
     or has_table_privilege('authenticated', 'public.vues_annonces', 'SELECT') then
    raise exception 'vues : tables ouvertes à l''API';
  end if;
end $$;

commit;
