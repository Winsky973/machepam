-- Phase 3, étape 1 : nouveaux champs d'annonce.
--   etat        : nef, tankou-nef, bon-eta, pou-repare (vide pour les annonces d'avant)
--   quartier    : texte court, jamais une adresse exacte (règle 1)
--   a_debattre  : le prix se discute
--   gratuit     : don, le prix vaut alors 0
-- Les droits de table (insert, update pour authenticated, select pour tous)
-- couvrent déjà les nouvelles colonnes : aucun GRANT à ajouter.
-- Rejouable sans erreur.

alter table public.annonces
  add column if not exists etat text,
  add column if not exists quartier text,
  add column if not exists a_debattre boolean not null default false,
  add column if not exists gratuit boolean not null default false;

alter table public.annonces drop constraint if exists annonces_etat_valide;
alter table public.annonces add constraint annonces_etat_valide
  check (etat in ('nef', 'tankou-nef', 'bon-eta', 'pou-repare'));

alter table public.annonces drop constraint if exists annonces_quartier_court;
alter table public.annonces add constraint annonces_quartier_court
  check (char_length(quartier) between 2 and 60);

-- Une annonce gratuite a un prix nul et ne se « discute » pas
alter table public.annonces drop constraint if exists annonces_gratuit_coherent;
alter table public.annonces add constraint annonces_gratuit_coherent
  check (not gratuit or (prix = 0 and not a_debattre));
