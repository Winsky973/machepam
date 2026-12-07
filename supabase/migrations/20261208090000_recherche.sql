-- Phase 4, étape 2 : recherche plein texte.
--
-- Avant : un ILIKE sur la colonne « recherche » (titre + description sans
-- accents), qui ne trouve que la suite exacte de lettres saisie.
-- Maintenant :
--   - colonne « doc » (tsvector, configuration simple : le kreyòl n'a pas de
--     dictionnaire Postgres), pondérée : titre > lieu > description. Le lieu
--     contient le quartier, la commune saisie et ses deux noms officiels
--     (Tabarre trouve Taba et l'inverse) ;
--   - « doc » est tenue par un trigger, pas générée : une colonne générée ne
--     peut pas lire la table communes. Le trigger la recalcule à chaque
--     écriture, une valeur envoyée par l'API est donc ignorée ;
--   - pg_trgm sur « recherche » pour tolérer les fautes (samsong → Samsung) ;
--   - fonction chercher_annonces(q) : début de mot (tele → telefòn), tous les
--     mots demandés, ou à défaut une ressemblance ; triée par pertinence puis
--     par date. Elle s'exécute avec les droits de l'appelant : la RLS cache
--     toujours les annonces expirées ou non publiées.
--
-- Les filtres (catégorie, département, prix) s'enchaînent sur l'appel RPC
-- dans PostgREST, comme sur la table.

create extension if not exists pg_trgm with schema extensions;

alter table public.annonces add column if not exists doc tsvector;

-- Texte indexé d'une annonce (minuscules, sans accents)
create or replace function public.document_annonce(
  p_titre text, p_description text, p_quartier text, p_departement text, p_commune text
)
returns tsvector
language sql
stable
set search_path = ''
as $$
  select
    setweight(to_tsvector('simple', public.f_unaccent(lower(coalesce(p_titre, '')))), 'A')
    || setweight(to_tsvector('simple', public.f_unaccent(lower(
         concat_ws(' ', p_quartier, p_commune, (
           select c.nom_ht || ' ' || c.nom_fr
           from public.communes c
           where c.departement = p_departement
             and public.f_unaccent(lower(p_commune)) in
               (public.f_unaccent(lower(c.nom_ht)), public.f_unaccent(lower(c.nom_fr)))
           limit 1
         ))
       ))), 'B')
    || setweight(to_tsvector('simple', public.f_unaccent(lower(coalesce(p_description, '')))), 'C')
$$;

create or replace function public.indexer_annonce()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.doc := public.document_annonce(new.titre, new.description, new.quartier, new.departement, new.commune);
  return new;
end;
$$;

revoke all on function public.indexer_annonce() from public, anon, authenticated;

drop trigger if exists recherche_annonce on public.annonces;
create trigger recherche_annonce
  before insert or update on public.annonces
  for each row execute function public.indexer_annonce();

-- Annonces existantes (le trigger recalcule doc)
update public.annonces set doc = null;

create index if not exists annonces_doc on public.annonces using gin (doc);
create index if not exists annonces_recherche_trgm on public.annonces
  using gin (recherche extensions.gin_trgm_ops);

-- ---------- Recherche ----------
create or replace function public.chercher_annonces(q text)
returns setof public.annonces
language sql
stable
set search_path = ''
-- 0,6 par défaut : trop strict pour une lettre changée (samsong, telfon → 0,5)
set pg_trgm.word_similarity_threshold = 0.5
as $$
  with saisie as (
    select public.f_unaccent(lower(trim(coalesce(q, '')))) as texte
  ),
  requete as (
    -- Chaque mot (lettres et chiffres seulement) devient « mot:* », reliés par &
    select s.texte,
      (select to_tsquery('simple', string_agg(m || ':*', ' & '))
       from regexp_split_to_table(s.texte, '[^a-z0-9]+') m
       where m <> '') as tsq
    from saisie s
  )
  select a.*
  from public.annonces a, requete r
  where r.tsq is not null
    and (a.doc @@ r.tsq or r.texte operator(extensions.<%) a.recherche)
  order by ts_rank(a.doc, r.tsq) desc,
    extensions.word_similarity(r.texte, a.recherche) desc,
    a.cree_le desc
$$;

revoke all on function public.chercher_annonces(text) from public;
grant execute on function public.chercher_annonces(text) to anon, authenticated;
revoke all on function public.document_annonce(text, text, text, text, text) from public;
grant execute on function public.document_annonce(text, text, text, text, text) to anon, authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if exists (select 1 from public.annonces where doc is null) then
    raise exception 'recherche : des annonces sans doc';
  end if;
  if has_function_privilege('anon', 'public.indexer_annonce()', 'execute') then
    raise exception 'recherche : le trigger est appelable par l''API';
  end if;
end $$;
