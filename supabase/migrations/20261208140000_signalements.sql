-- Phase 5, étape 3 : signalements et masquage automatique.
--
-- Un compte signale une annonce active (pas la sienne) une seule fois, avec un
-- motif et un commentaire facultatif. Le vendeur ne voit pas qui l'a signalé :
-- chacun ne lit que ses propres signalements ; les modérateurs les lisent tous.
--
-- Quand une annonce active atteint `signalements_masquage` (3) signalements
-- non traités, venant de comptes distincts et non bannis, elle passe en
-- « kache » : elle disparaît du site en attendant la revue (étape 4, qui
-- remplira traite_le).
--
-- Limite : `max_signalements_jour` (20) signalements par compte sur 24 heures
-- glissantes, code MP012. Les deux valeurs sont dans la table reglages.
--
-- La table référence auth.users, pas profils : sinon PostgREST verrait deux
-- chemins entre annonces et profils (voir 20261208130000).

insert into public.reglages (cle, valeur, description) values
  ('signalements_masquage', 3, 'Signalements distincts non traités qui masquent une annonce'),
  ('max_signalements_jour', 20, 'Signalements au plus par compte sur 24 heures glissantes')
on conflict (cle) do nothing;

create table if not exists public.signalements (
  id uuid primary key default gen_random_uuid(),
  annonce_id uuid not null references public.annonces (id) on delete cascade,
  auteur_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  motif text not null constraint signalements_motif_valide
    check (motif in ('eskwokri', 'atik-entedi', 'double', 'move-kategori', 'lot')),
  commentaire text constraint signalements_commentaire_court check (char_length(commentaire) <= 500),
  cree_le timestamptz not null default now(),
  traite_le timestamptz,
  constraint signalements_une_fois unique (annonce_id, auteur_id)
);

create index if not exists signalements_en_attente on public.signalements (annonce_id) where traite_le is null;
create index if not exists signalements_par_auteur on public.signalements (auteur_id, cree_le desc);

alter table public.signalements enable row level security;

-- Seulement une annonce active que l'auteur voit et qui n'est pas la sienne
drop policy if exists "signaler une annonce" on public.signalements;
create policy "signaler une annonce" on public.signalements
  for insert to authenticated with check (
    (select auth.uid()) = auteur_id
    and exists (
      select 1 from public.annonces a
      where a.id = annonce_id and a.statut = 'aktif' and a.vendeur_id <> (select auth.uid())
    )
  );

drop policy if exists "lire ses signalements" on public.signalements;
create policy "lire ses signalements" on public.signalements
  for select to authenticated using ((select auth.uid()) = auteur_id or (select public.is_moderator()));

-- Ni modification ni suppression par l'API ; traite_le n'est jamais saisi par l'auteur
revoke all on public.signalements from anon, authenticated;
grant select on public.signalements to authenticated;
grant insert (annonce_id, motif, commentaire) on public.signalements to authenticated;

-- ---------- Limite par compte ----------
create or replace function public.limiter_signalements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  -- Un verrou par compte : deux envois simultanés ne dépassent pas la limite
  perform pg_advisory_xact_lock(hashtextextended('signalement:' || new.auteur_id::text, 0));
  if (select count(*) from public.signalements s
      where s.auteur_id = new.auteur_id and s.cree_le > now() - interval '24 hours')
     >= public.reglage('max_signalements_jour', 20) then
    raise exception 'limite de signalements atteinte' using errcode = 'MP012';
  end if;
  return new;
end;
$$;

drop trigger if exists limiter on public.signalements;
create trigger limiter
  before insert on public.signalements
  for each row execute function public.limiter_signalements();

-- ---------- Masquage automatique ----------
-- security definer : l'auteur n'a aucun droit sur l'annonce d'un autre. La
-- fonction appartient à postgres, le trigger garder_cycle_annonce la laisse
-- donc passer de « aktif » à « kache ».
create or replace function public.masquer_si_signalee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre int;
begin
  -- Un verrou par annonce : deux signalements simultanés sont comptés ensemble
  perform pg_advisory_xact_lock(hashtextextended('signalee:' || new.annonce_id::text, 0));
  select count(distinct s.auteur_id) into v_nombre
  from public.signalements s
  where s.annonce_id = new.annonce_id
    and s.traite_le is null
    and not exists (select 1 from public.profils p where p.id = s.auteur_id and p.banni);

  if v_nombre >= public.reglage('signalements_masquage', 3) then
    update public.annonces set statut = 'kache'
    where id = new.annonce_id and statut = 'aktif';
  end if;
  return null;
end;
$$;

drop trigger if exists masquer on public.signalements;
create trigger masquer
  after insert on public.signalements
  for each row execute function public.masquer_si_signalee();

revoke all on function public.limiter_signalements() from public, anon, authenticated;
revoke all on function public.masquer_si_signalee() from public, anon, authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.signalements'::regclass) then
    raise exception 'signalements : RLS manquante';
  end if;
  if has_table_privilege('anon', 'public.signalements', 'SELECT')
     or has_table_privilege('anon', 'public.signalements', 'INSERT')
     or has_table_privilege('authenticated', 'public.signalements', 'UPDATE')
     or has_table_privilege('authenticated', 'public.signalements', 'DELETE')
     or has_column_privilege('authenticated', 'public.signalements', 'traite_le', 'INSERT')
     or has_column_privilege('authenticated', 'public.signalements', 'auteur_id', 'INSERT') then
    raise exception 'signalements : droits trop larges';
  end if;
  if (select count(*) from public.reglages where cle in ('signalements_masquage', 'max_signalements_jour')) <> 2 then
    raise exception 'signalements : réglages manquants';
  end if;
end $$;
