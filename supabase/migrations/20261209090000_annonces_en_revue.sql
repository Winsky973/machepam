-- Correctif : distinguer, pour le vendeur, une annonce masquée en attente de
-- revue (3 signalements, masquage automatique) d'une annonce masquée par une
-- décision de la modération (kenbe-kache, bannissement).
--
-- Le vendeur ne lit pas les signalements (RLS) : cette fonction lui donne
-- seulement l'id de ses annonces masquées qui ont encore des signalements en
-- attente. Ni le nombre, ni les motifs, ni les auteurs.

create or replace function public.mes_annonces_en_revue()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct s.annonce_id
  from public.signalements s
  join public.annonces a on a.id = s.annonce_id
  where a.vendeur_id = auth.uid() and a.statut = 'kache' and s.traite_le is null;
$$;

revoke all on function public.mes_annonces_en_revue() from public, anon;
grant execute on function public.mes_annonces_en_revue() to authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if has_function_privilege('anon', 'public.mes_annonces_en_revue()', 'EXECUTE') then
    raise exception 'mes_annonces_en_revue : ouverte à anon';
  end if;
end $$;
