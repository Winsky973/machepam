-- Phase 5, étape 1 : pas de coordonnées dans une annonce.
--
-- Règles 1 et 3 : l'acheteur contacte le vendeur par le bouton WhatsApp
-- (/kontak/[id], connexion exigée, limite de débit) et aucune adresse exacte
-- n'est publiée. Le formulaire refuse déjà ces textes (Zod) ; ce trigger
-- bloque aussi un envoi direct par l'API.
--
-- coordonnees_interdites(texte) renvoie le motif trouvé (telefon, whatsapp,
-- imel, adres) ou null. Expressions identiques à src/lib/validation/coordonnees.ts,
-- vérifiées sur les mêmes cas (coordonnees.cas.json) des deux côtés.
--
-- Seuls le titre, la description et le quartier sont contrôlés, et seulement
-- quand ils changent : une annonce déjà en ligne n'est pas bloquée tant que
-- son vendeur ne modifie pas ces champs. Les écritures depuis l'éditeur SQL
-- (postgres) ne sont pas contrôlées.

create or replace function public.coordonnees_interdites(texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when texte ~* any (array[
      '(?<!\d)(\+|00)?509[\s.\-]*\d{4}[\s.\-]*\d{4}(?!\d)',
      '(?<!\d)(2[2-9]|[3-5]\d)\d{2}[\s.\-]?\d{4}(?!\d)',
      '(?<!\d)(2[2-9]|[3-5]\d)([\s.\-]\d{2}){3}(?!\d)',
      '\+\d[\d\s.\-()]{8,}\d',
      '(?<!\d)\(?\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}(?!\d)'
    ]) then 'telefon'
    when texte ~* any (array[
      'wa\.me|whatsapp\.com'
    ]) then 'whatsapp'
    when texte ~* any (array[
      '[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}'
    ]) then 'imel'
    when texte ~* any (array[
      '(?<![a-z])(ri|rue|lari|riyel|riyèl|ruelle|avenue|av\.?|enpas|impasse)\s[^\n#]{0,40}(#|(?<![a-z])no\.?\s*|n°|nimewo\s)\s*\d+'
    ]) then 'adres'
  end
$$;

create or replace function public.refuser_coordonnees()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_motif text;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.titre is not distinct from old.titre
     and new.description is not distinct from old.description
     and new.quartier is not distinct from old.quartier then
    return new;
  end if;

  -- « | » sépare les champs : il n'entre dans aucune expression
  v_motif := public.coordonnees_interdites(concat_ws(' | ', new.titre, new.description, new.quartier));
  if v_motif is not null then
    raise exception 'coordonnées interdites dans l''annonce : %', v_motif
      using errcode = 'MP011', detail = v_motif;
  end if;
  return new;
end;
$$;

revoke all on function public.refuser_coordonnees() from public, anon, authenticated;
revoke all on function public.coordonnees_interdites(text) from public;
grant execute on function public.coordonnees_interdites(text) to anon, authenticated;

drop trigger if exists coordonnees_interdites on public.annonces;
create trigger coordonnees_interdites
  before insert or update on public.annonces
  for each row execute function public.refuser_coordonnees();

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if public.coordonnees_interdites('Rele m nan 3712 3456') is distinct from 'telefon'
     or public.coordonnees_interdites('Moto Haojue 125 2023') is not null then
    raise exception 'coordonnées : la détection ne répond pas comme prévu';
  end if;
end $$;
