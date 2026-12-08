-- Correctif de 20261208120000_roles_favoris.
--
-- favoris.utilisateur_id pointait vers profils : avec annonce_id → annonces,
-- PostgREST voyait deux chemins entre annonces et profils (vendeur_id, et
-- favoris en table de liaison) et refusait la lecture
-- « annonces?select=…,vendeur:profils(nom) » de la fiche : « more than one
-- relationship was found ». Le compte est maintenant relié à auth.users (hors
-- de l'API) : un seul chemin reste, et la suppression d'un compte efface
-- toujours ses favoris.
--
-- Règle pour la suite : une table qui relie un compte à une annonce référence
-- auth.users, pas profils (ou le code nomme la relation : profils!vendeur_id).

alter table public.favoris drop constraint if exists favoris_utilisateur_id_fkey;
alter table public.favoris add constraint favoris_utilisateur_id_fkey
  foreign key (utilisateur_id) references auth.users (id) on delete cascade;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.favoris'::regclass and contype = 'f'
      and confrelid = 'public.profils'::regclass
  ) then
    raise exception 'favoris : encore relié à profils';
  end if;
end $$;
