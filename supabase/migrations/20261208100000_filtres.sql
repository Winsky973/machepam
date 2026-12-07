-- Phase 4, étape 3 : filtre par commune.
--
-- La commune d'une annonce est un texte libre (« Delmas », « delma »,
-- « Dèlma »…). Le champ calculé komin(annonces) la ramène au nom kreyòl de la
-- liste officielle du même département, sans tenir compte des accents ni des
-- majuscules, et à défaut renvoie le texte saisi. PostgREST le filtre comme
-- une colonne : ?komin=eq.Dèlma (comme prix_htg).

create or replace function public.komin(a public.annonces)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select c.nom_ht
     from public.communes c
     where c.departement = a.departement
       and public.f_unaccent(lower(trim(a.commune))) in
         (public.f_unaccent(lower(c.nom_ht)), public.f_unaccent(lower(c.nom_fr)))
     limit 1),
    a.commune
  )
$$;

revoke all on function public.komin(public.annonces) from public;
grant execute on function public.komin(public.annonces) to anon, authenticated;
