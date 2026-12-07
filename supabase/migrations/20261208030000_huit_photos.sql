-- Phase 3, étape 4 : jusqu'à 8 photos par annonce (PRD EF-14), au lieu de 5.
-- La contrainte d'origine, sans nom dans etat_initial, a reçu le nom
-- automatique annonces_photos_check : on la remplace par une contrainte nommée.
-- Rejouable sans erreur.

alter table public.annonces drop constraint if exists annonces_photos_check;
alter table public.annonces drop constraint if exists annonces_huit_photos;
alter table public.annonces add constraint annonces_huit_photos
  check (cardinality(photos) <= 8);
