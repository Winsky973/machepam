-- =====================================================================
-- MachePam · Données de démonstration (base LOCALE ou de TEST uniquement)
--
-- Jamais sur la base en ligne. Appliqué automatiquement par
-- `supabase db reset` après les migrations, quand Supabase local sera en place.
-- Garde-fou : le script s'arrête si la base contient déjà des comptes.
--
-- Les référentiels (départements, communes, catégories) sont encore dans
-- src/lib/haiti.ts ; ils viendront ici en phase 3, quand ils passeront en base.
-- =====================================================================

do $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'seed.sql : la base contient déjà des comptes, rien n''est inséré (base en ligne ?)';
  end if;
end;
$$;

-- Un vendeur de démonstration (connexion par lien magique, pas de mot de passe).
-- Le trigger a_l_inscription crée son profil.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '11111111-1111-1111-1111-111111111111',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'vande@machepam.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now()
);

update public.profils
set nom = 'Vandè Demo'
where id = '11111111-1111-1111-1111-111111111111';

insert into public.contacts_vendeur (utilisateur_id, whatsapp)
values ('11111111-1111-1111-1111-111111111111', '50900000000'); -- numéro fictif

-- Quelques annonces sans photo (les slugs viennent de src/lib/haiti.ts)
insert into public.annonces (vendeur_id, titre, description, prix, devise, categorie, departement, commune)
values
  ('11111111-1111-1111-1111-111111111111', 'Moto Haojue 125, 2023', 'Papye an règ, 8 000 km.', 185000, 'HTG', 'moto', 'lwes', 'Dèlma'),
  ('11111111-1111-1111-1111-111111111111', 'iPhone 12, 128 Go, ble', 'Tankou nèf, batri 89 %.', 38000, 'HTG', 'telefon', 'lwes', 'Petyonvil'),
  ('11111111-1111-1111-1111-111111111111', 'Tè 1 kawo bò lanmè', 'Papye notarye disponib.', 25000, 'USD', 'kay-vann', 'sides', 'Jakmèl');
