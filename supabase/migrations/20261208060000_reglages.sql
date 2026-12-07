-- Réglages modifiables sans déploiement, depuis l'éditeur SQL :
--   update public.reglages set valeur = 20 where cle = 'max_annonces_actives';
-- La nouvelle valeur s'applique tout de suite (limites et messages du site).
-- Pour commencer : les deux limites anti-spam de limites_publication.
-- Rejouable sans erreur ; une valeur déjà modifiée n'est jamais écrasée.

create table if not exists public.reglages (
  cle text primary key,
  valeur integer not null check (valeur > 0),
  description text not null,
  modifie_le timestamptz not null default now()
);

insert into public.reglages (cle, valeur, description) values
  ('max_annonces_actives', 10, 'Annonces actives au plus par compte (gratuites)'),
  ('max_publications_jour', 5, 'Publications au plus par compte sur 24 heures glissantes')
on conflict (cle) do nothing;

alter table public.reglages enable row level security;
drop policy if exists "reglages lisibles par tous" on public.reglages;
create policy "reglages lisibles par tous" on public.reglages for select using (true);
revoke all on public.reglages from anon, authenticated;
grant select on public.reglages to anon, authenticated;

-- modifie_le suit chaque changement de valeur
create or replace function public.dater_reglage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

drop trigger if exists a_chaque_modification on public.reglages;
create trigger a_chaque_modification
  before update on public.reglages
  for each row execute function public.dater_reglage();

-- Valeur d'un réglage ; si la ligne a été effacée par erreur, la valeur
-- d'origine s'applique (le site continue de fonctionner).
create or replace function public.reglage(p_cle text, p_defaut integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select valeur from public.reglages where cle = p_cle), p_defaut)
$$;

revoke all on function public.reglage(text, integer) from public, anon, authenticated;

-- ---------- Limites anti-spam : lues dans les réglages ----------
create or replace function public.mon_quota()
returns table (actives int, publiees_24h int, max_actives int, max_par_jour int)
language sql
stable
security definer
set search_path = ''
as $$
  select q.actives, q.publiees_24h,
    public.reglage('max_annonces_actives', 10),
    public.reglage('max_publications_jour', 5)
  from public.quota_publication(auth.uid()) q
$$;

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

  if v_devient_active and v_actives >= public.reglage('max_annonces_actives', 10) then
    raise exception 'limite d''annonces actives atteinte' using errcode = 'MP009';
  end if;

  if tg_op = 'INSERT' then
    if v_recentes >= public.reglage('max_publications_jour', 5) then
      raise exception 'limite de publications par jour atteinte' using errcode = 'MP010';
    end if;
    insert into public.journal_publications (vendeur_id) values (new.vendeur_id);
  end if;
  return new;
end;
$$;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if (select count(*) from public.reglages where cle in ('max_annonces_actives', 'max_publications_jour')) <> 2 then
    raise exception 'reglages : limites manquantes';
  end if;
  if has_table_privilege('authenticated', 'public.reglages', 'update')
     or has_table_privilege('anon', 'public.reglages', 'insert') then
    raise exception 'reglages : écriture ouverte à l''API';
  end if;
end $$;
