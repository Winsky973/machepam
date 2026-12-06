-- =====================================================================
-- MachePam · Migration 3 : contact d'un vendeur, journalisé et limité
--
-- Phase 1, étape 4. Le numéro WhatsApp ne sort de contacts_vendeur que par la
-- fonction contact_vendeur(annonce), appelée avec la session de l'acheteur
-- (route /kontak/[id]). Elle :
--   1. exige un compte connecté ;
--   2. vérifie que l'annonce est en ligne ;
--   3. limite chaque compte à 30 contacts par heure ;
--   4. journalise le contact dans evenements_contact ;
--   5. renvoie le numéro et le titre, que le serveur transforme en lien wa.me.
-- Aucune clé secrète n'est nécessaire dans l'application.
--
-- Codes d'erreur (SQLSTATE) lus par la route :
--   MP001 connexion requise · MP002 limite atteinte
--   MP003 annonce introuvable ou plus en ligne · MP004 vendeur sans numéro
-- =====================================================================

begin;

-- ---------- Journal des contacts ----------
create table if not exists public.evenements_contact (
  id bigint generated always as identity primary key,
  annonce_id uuid not null references public.annonces (id) on delete cascade,
  acheteur_id uuid not null references auth.users (id) on delete cascade,
  cree_le timestamptz not null default now()
);

-- Limite de débit (contacts récents d'un compte) et statistiques par annonce
create index if not exists evenements_contact_acheteur on public.evenements_contact (acheteur_id, cree_le desc);
create index if not exists evenements_contact_annonce on public.evenements_contact (annonce_id);

comment on table public.evenements_contact is
  'Un clic « Kontakte sou WhatsApp » abouti. Écrit seulement par contact_vendeur() ; aucun accès direct par l''API.';

-- RLS sans aucune politique : ni anon ni les comptes n'y accèdent directement
alter table public.evenements_contact enable row level security;
revoke all on public.evenements_contact from anon, authenticated;

-- ---------- Fonction de contact ----------
create or replace function public.contact_vendeur(p_annonce uuid)
returns table (whatsapp text, titre text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_acheteur uuid := auth.uid();
  v_vendeur uuid;
  v_titre text;
  v_numero text;
  v_recents int;
begin
  if v_acheteur is null then
    raise exception 'connexion requise' using errcode = 'MP001';
  end if;

  select a.vendeur_id, a.titre into v_vendeur, v_titre
  from public.annonces a
  where a.id = p_annonce and a.statut = 'aktif';
  if not found then
    raise exception 'annonce introuvable' using errcode = 'MP003';
  end if;

  -- Un verrou par acheteur : deux clics simultanés ne dépassent pas la limite
  perform pg_advisory_xact_lock(hashtextextended(v_acheteur::text, 0));

  select count(*) into v_recents
  from public.evenements_contact e
  where e.acheteur_id = v_acheteur and e.cree_le > now() - interval '1 hour';
  if v_recents >= 30 then
    raise exception 'limite de contacts atteinte' using errcode = 'MP002';
  end if;

  select c.whatsapp into v_numero
  from public.contacts_vendeur c
  where c.utilisateur_id = v_vendeur;
  if v_numero is null then
    raise exception 'vendeur sans numéro' using errcode = 'MP004';
  end if;

  insert into public.evenements_contact (annonce_id, acheteur_id) values (p_annonce, v_acheteur);

  return query select v_numero, v_titre;
end;
$$;

comment on function public.contact_vendeur(uuid) is
  'Renvoie le WhatsApp du vendeur d''une annonce en ligne à un compte connecté, 30 fois par heure au plus, et journalise le contact.';

revoke all on function public.contact_vendeur(uuid) from public, anon, authenticated;
grant execute on function public.contact_vendeur(uuid) to authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.evenements_contact'::regclass) then
    raise exception 'contrôle : RLS désactivée sur evenements_contact';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'evenements_contact') then
    raise exception 'contrôle : evenements_contact ne doit avoir aucune politique';
  end if;
  if has_table_privilege('anon', 'public.evenements_contact', 'SELECT')
     or has_table_privilege('authenticated', 'public.evenements_contact', 'SELECT')
     or has_table_privilege('authenticated', 'public.evenements_contact', 'INSERT') then
    raise exception 'contrôle : evenements_contact est accessible par l''API';
  end if;
  if has_function_privilege('anon', 'public.contact_vendeur(uuid)', 'EXECUTE') then
    raise exception 'contrôle : anon peut appeler contact_vendeur';
  end if;
  if not has_function_privilege('authenticated', 'public.contact_vendeur(uuid)', 'EXECUTE') then
    raise exception 'contrôle : les comptes connectés ne peuvent pas appeler contact_vendeur';
  end if;
  if not (select prosecdef from pg_proc where oid = 'public.contact_vendeur(uuid)'::regprocedure) then
    raise exception 'contrôle : contact_vendeur doit être security definer';
  end if;
end;
$$;

commit;
