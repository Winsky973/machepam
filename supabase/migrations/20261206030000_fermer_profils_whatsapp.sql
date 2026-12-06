-- =====================================================================
-- MachePam · Migration 4 : le numéro WhatsApp quitte profils
--
-- Phase 1, étape 6. Le code lit et écrit désormais le numéro dans
-- contacts_vendeur ; profils.whatsapp, lisible par tous, disparaît.
--
-- ⚠ À appliquer APRÈS le déploiement en production du code de la phase 1
-- (fiche via /kontak/[id], profil écrit dans contacts_vendeur). L'ancien code
-- lit profils.whatsapp : il casserait si la colonne disparaissait avant.
-- =====================================================================

begin;

-- Dernière recopie : un numéro enregistré par l'ancien code et pas encore
-- copié (le pont s'en charge déjà, ceci ne fait que couvrir un oubli).
-- On n'écrase jamais un numéro déjà présent dans contacts_vendeur.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profils' and column_name = 'whatsapp') then
    insert into public.contacts_vendeur (utilisateur_id, whatsapp)
    select id, whatsapp from public.profils where whatsapp is not null
    on conflict (utilisateur_id) do nothing;
  end if;
end;
$$;

-- Le pont temporaire n'a plus lieu d'être
drop trigger if exists recopier_whatsapp on public.profils;
drop function if exists public.profils_recopier_whatsapp();

-- Lecture publique de profils limitée colonne par colonne : une colonne ajoutée
-- plus tard ne sera pas publique par défaut.
revoke select, update on public.profils from anon, authenticated;
alter table public.profils drop column if exists whatsapp;
grant select (id, nom, cree_le) on public.profils to anon, authenticated;
grant update (nom) on public.profils to authenticated;

comment on policy "profils lisibles par tous" on public.profils is
  'Seul le nom est affiché sur les annonces. Le WhatsApp est dans contacts_vendeur.';

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profils' and column_name = 'whatsapp') then
    raise exception 'contrôle : profils.whatsapp existe encore';
  end if;
  if exists (select 1 from pg_trigger where tgname = 'recopier_whatsapp') then
    raise exception 'contrôle : le pont recopier_whatsapp existe encore';
  end if;
  if has_table_privilege('anon', 'public.profils', 'SELECT') then
    raise exception 'contrôle : anon lit encore toutes les colonnes de profils';
  end if;
  if not has_column_privilege('anon', 'public.profils', 'nom', 'SELECT') then
    raise exception 'contrôle : le nom du vendeur n''est plus lisible';
  end if;
  if has_column_privilege('authenticated', 'public.profils', 'id', 'UPDATE') then
    raise exception 'contrôle : un compte peut modifier profils.id';
  end if;
end;
$$;

commit;
