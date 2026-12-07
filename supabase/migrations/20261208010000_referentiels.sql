-- Phase 3, étape 2 : référentiels en base (catégories, départements, communes).
-- Ils restent recopiés dans src/lib/haiti.ts (aucune requête de plus pour les
-- pages) ; le test supabase/tests/referentiels.test.ts vérifie que les deux
-- listes sont identiques.
-- Catégories du PRD (EF-11) plus Travay et Sèvis. Les slugs existants sont
-- gardés (liens ?kat= déjà partagés) ; seul « te » rejoint « kay-vann ».
-- Rejouable sans erreur.

-- ---------- Catégories ----------
create table if not exists public.categories (
  slug text primary key,
  nom_ht text not null,
  nom_fr text not null,
  icone text not null,
  -- USD pour véhicules, terrains et logements (PRD), HTG sinon
  devise_defaut text not null default 'HTG' check (devise_defaut in ('HTG', 'USD')),
  -- L'état (nèf, bon eta…) n'a pas de sens : logement, terrain, emploi, service
  sans_etat boolean not null default false,
  ordre smallint not null
);

insert into public.categories (slug, nom_ht, nom_fr, icone, devise_defaut, sans_etat, ordre) values
  ('telefon',    'Telefòn & tablèt',              'Téléphones et tablettes',          '📱', 'HTG', false, 1),
  ('elektwonik', 'Elektwonik',                    'Électronique',                     '💻', 'HTG', false, 2),
  ('machin',     'Machin & veyikil',              'Véhicules',                        '🚗', 'USD', false, 3),
  ('moto',       'Moto',                          'Motos',                            '🏍️', 'HTG', false, 4),
  ('kay-lwe',    'Kay pou lwe',                   'Immobilier : location',            '🏠', 'USD', true,  5),
  ('kay-vann',   'Tè & kay pou vann',             'Terrains et maisons à vendre',     '🏡', 'USD', true,  6),
  ('meb',        'Mèb & kay',                     'Meubles et maison',                '🛋️', 'HTG', false, 7),
  ('rad',        'Rad, soulye & mòd',             'Mode',                             '👟', 'HTG', false, 8),
  ('bebe',       'Bebe & timoun',                 'Bébé et enfants',                  '🍼', 'HTG', false, 9),
  ('eneji',      'Aparèy kay, jeneratris & solè', 'Électroménager, générateurs et solaire', '☀️', 'HTG', false, 10),
  ('zouti',      'Zouti & materyo',               'Outils et matériaux',              '🧰', 'HTG', false, 11),
  ('travay',     'Travay',                        'Emplois',                          '💼', 'HTG', true,  12),
  ('sevis',      'Sèvis',                         'Services',                         '🔧', 'HTG', true,  13),
  ('lot',        'Lòt bagay',                     'Autres',                           '📦', 'HTG', false, 14)
on conflict (slug) do update set
  nom_ht = excluded.nom_ht, nom_fr = excluded.nom_fr, icone = excluded.icone,
  devise_defaut = excluded.devise_defaut, sans_etat = excluded.sans_etat, ordre = excluded.ordre;

-- Ancienne catégorie « Tè » : les terrains rejoignent « Tè & kay pou vann »
update public.annonces set categorie = 'kay-vann' where categorie = 'te';
-- Toute autre valeur inconnue (aucune attendue) part dans « Lòt bagay »
update public.annonces set categorie = 'lot'
  where categorie not in (select slug from public.categories);

-- ---------- Départements ----------
create table if not exists public.departements (
  slug text primary key,
  nom_ht text not null,
  nom_fr text not null,
  ordre smallint not null
);

insert into public.departements (slug, nom_ht, nom_fr, ordre) values
  ('lwes',      'Lwès',      'Ouest',      1),
  ('no',        'Nò',        'Nord',       2),
  ('latibonit', 'Latibonit', 'Artibonite', 3),
  ('sid',       'Sid',       'Sud',        4),
  ('sides',     'Sidès',     'Sud-Est',    5),
  ('sant',      'Sant',      'Centre',     6),
  ('grandans',  'Grandans',  'Grand''Anse', 7),
  ('nip',       'Nip',       'Nippes',     8),
  ('nodes',     'Nòdès',     'Nord-Est',   9),
  ('nodwes',    'Nòdwès',    'Nord-Ouest', 10)
on conflict (slug) do update set nom_ht = excluded.nom_ht, nom_fr = excluded.nom_fr, ordre = excluded.ordre;

-- ---------- Communes ----------
-- Suggestions du formulaire : la commune d'une annonce reste un texte libre.
create table if not exists public.communes (
  departement text not null references public.departements (slug) on update cascade,
  nom_ht text not null,
  nom_fr text not null,
  ordre smallint not null,
  primary key (departement, nom_ht)
);

insert into public.communes (departement, nom_ht, nom_fr, ordre) values
  ('lwes', 'Pòtoprens', 'Port-au-Prince', 1),
  ('lwes', 'Petyonvil', 'Pétion-Ville', 2),
  ('lwes', 'Dèlma', 'Delmas', 3),
  ('lwes', 'Kafou', 'Carrefour', 4),
  ('lwes', 'Tabarre', 'Tabarre', 5),
  ('lwes', 'Kwadebouke', 'Croix-des-Bouquets', 6),
  ('lwes', 'Leyogàn', 'Léogâne', 7),
  ('lwes', 'Kenscoff', 'Kenscoff', 8),
  ('no', 'Okap', 'Cap-Haïtien', 1),
  ('no', 'Limonad', 'Limonade', 2),
  ('no', 'Milo', 'Milot', 3),
  ('latibonit', 'Gonayiv', 'Gonaïves', 1),
  ('latibonit', 'Sen Mak', 'Saint-Marc', 2),
  ('sid', 'Okay', 'Les Cayes', 1),
  ('sid', 'Pòsali', 'Port-Salut', 2),
  ('sides', 'Jakmèl', 'Jacmel', 1),
  ('sant', 'Ench', 'Hinche', 1),
  ('sant', 'Mibalè', 'Mirebalais', 2),
  ('grandans', 'Jeremi', 'Jérémie', 1),
  ('nip', 'Miragwàn', 'Miragoâne', 1),
  ('nodes', 'Fò Libète', 'Fort-Liberté', 1),
  ('nodes', 'Wanament', 'Ouanaminthe', 2),
  ('nodwes', 'Pòdepè', 'Port-de-Paix', 1)
on conflict (departement, nom_ht) do update set nom_fr = excluded.nom_fr, ordre = excluded.ordre;

-- ---------- Lecture publique, écriture réservée (éditeur SQL) ----------
alter table public.categories enable row level security;
alter table public.departements enable row level security;
alter table public.communes enable row level security;

drop policy if exists "categories lisibles par tous" on public.categories;
create policy "categories lisibles par tous" on public.categories for select using (true);
drop policy if exists "departements lisibles par tous" on public.departements;
create policy "departements lisibles par tous" on public.departements for select using (true);
drop policy if exists "communes lisibles par tous" on public.communes;
create policy "communes lisibles par tous" on public.communes for select using (true);

revoke all on public.categories, public.departements, public.communes from anon, authenticated;
grant select on public.categories, public.departements, public.communes to anon, authenticated;

-- ---------- Annonces reliées aux référentiels ----------
alter table public.annonces drop constraint if exists annonces_categorie_connue;
alter table public.annonces add constraint annonces_categorie_connue
  foreign key (categorie) references public.categories (slug) on update cascade;

-- Ajoutée « not valid » puis validée : si une annonce porte un département
-- inconnu, la migration s'arrête ici avec un message clair au lieu de deviner.
alter table public.annonces drop constraint if exists annonces_departement_connu;
alter table public.annonces add constraint annonces_departement_connu
  foreign key (departement) references public.departements (slug) on update cascade not valid;
alter table public.annonces validate constraint annonces_departement_connu;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if (select count(*) from public.categories) <> 14 then
    raise exception 'référentiels : 14 catégories attendues';
  end if;
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('categories', 'departements', 'communes')
      and not c.relrowsecurity
  ) then
    raise exception 'référentiels : RLS manquante';
  end if;
  if has_table_privilege('anon', 'public.categories', 'insert')
     or has_table_privilege('authenticated', 'public.categories', 'update') then
    raise exception 'référentiels : écriture ouverte à l''API';
  end if;
end $$;
