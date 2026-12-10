# Base de données MachePam (Supabase)

## Migrations

Chaque changement de schéma est un fichier de `migrations/`, nommé `AAAAMMJJHHMMSS_nom.sql` (format de la CLI Supabase). Les fichiers s'appliquent **dans l'ordre des noms** et une migration appliquée n'est **jamais modifiée** : on en écrit une nouvelle.

| Migration | Contenu | En production |
| --- | --- | --- |
| `20261206000000_etat_initial.sql` | Profils, annonces, recherche sans accents, RLS, GRANT, bucket `foto` (ancien `schema.sql`) | Appliquée le 6 décembre 2026 |
| `20261206010000_contacts_vendeur.sql` | Table `contacts_vendeur` (numéro WhatsApp lisible par son seul propriétaire), copie des numéros, pont temporaire depuis `profils.whatsapp` | Appliquée le 6 décembre 2026 |
| `20261206020000_contact_vendeur.sql` | Journal `evenements_contact` (fermé à l'API) et fonction `contact_vendeur(annonce)` : connexion exigée, 30 contacts par heure, journal, renvoie le numéro | Appliquée le 6 décembre 2026 |
| `20261206030000_fermer_profils_whatsapp.sql` | Suppression de `profils.whatsapp` et du pont, lecture publique de `profils` limitée à `id`, `nom`, `cree_le` | Appliquée le 6 décembre 2026 |
| `20261207000000_demandes_code.sql` | Limite des codes de connexion : 5 par heure pour un même email + IP (`demander_code`), empreintes seulement, effacées après une heure | Appliquée le 7 décembre 2026 |
| `20261207010000_supprimer_compte.sql` | Règle Storage « lire ses photos » (nécessaire pour lister et supprimer) et fonction `supprimer_mon_compte()` (cascade sur toutes les données du compte) | Appliquée le 7 décembre 2026 |
| `20261207020000_foto_webp.sql` | Bucket `foto` limité au WebP (un envoi direct par l'API ne peut plus déposer un JPEG d'origine avec GPS) | Appliquée (vérifiée le 7 décembre 2026) |
| `20261208000000_annonces_champs.sql` | Champs d'annonce `etat` (nef, tankou-nef, bon-eta, pou-repare), `quartier` (2 à 60 caractères), `a_debattre`, `gratuit` (prix nul). Ajout seul : sans effet sur le code déjà en ligne | Appliquée le 7 décembre 2026 |
| `20261208010000_referentiels.sql` | Tables `categories` (13 : PRD sans Bébé et enfants, + Travay et Sèvis, devise par défaut, `sans_etat`), `departements`, `communes` (noms ht et fr), lecture publique seule. Anciennes annonces `te` → `kay-vann`. Clés étrangères `annonces.categorie` et `annonces.departement` | Appliquée le 7 décembre 2026 |
| `20261208020000_taux_change.sql` | Table `taux_change` (un taux USD/HTG par jour, saisi à la main, premier taux 131), `taux_du_jour()`. `prix_htg` devient un champ calculé au taux du jour (fonction `prix_htg(annonces)`). Prix en entiers (arrondis) | Appliquée le 7 décembre 2026 |
| `20261208030000_huit_photos.sql` | Jusqu'à 8 photos par annonce (contrainte `annonces_huit_photos` à la place de la limite de 5) | Appliquée le 7 décembre 2026 |
| `20261208040000_cycle_de_vie.sql` | Statuts `poko-pibliye`, `ap-verifye`, `aktif`, `vann`, `ekspire`, `kache` ; `expire_le` (30 jours) ; trigger `garder_cycle_annonce` (le vendeur ne prolonge pas, ne remonte pas, ne sort pas de `kache`) ; `renouveler_annonce()` ; `expirer_annonces()` planifiée chaque heure par `pg_cron` ; RLS et `contact_vendeur` ignorent les annonces expirées | Appliquée le 7 décembre 2026 |
| `20261208050000_limites_publication.sql` | Anti-spam : 10 annonces actives et 5 publications par 24 h par compte (trigger `limiter_publications`, codes MP009 et MP010), journal `journal_publications` fermé à l'API, `mon_quota()` pour la page de publication | Appliquée le 7 décembre 2026 |
| `20261208060000_reglages.sql` | Table `reglages` (lisible par tous, modifiable depuis l'éditeur SQL seulement) ; les limites anti-spam y sont lues (`max_annonces_actives`, `max_publications_jour`) | Appliquée le 7 décembre 2026 |
| `20261208070000_klik_whatsapp.sql` | Fonction `klik_mes_annonces()` : nombre de clics WhatsApp par annonce, pour le vendeur connecté seulement (Anons mwen) | Appliquée le 7 décembre 2026 |
| `20261208080000_communes.sql` | Les 146 communes (au lieu de 23), noms ht et fr ; Tabarre → Taba, Kenscoff → Kenskòf. Les annonces ne sont pas touchées | Appliquée le 8 décembre 2026 |
| `20261208090000_recherche.sql` | Recherche plein texte : extension `pg_trgm`, colonne `doc` (tenue par un trigger, avec les deux noms de la commune), index GIN, fonction `chercher_annonces(q)` (début de mot, fautes tolérées, triée par pertinence) | Appliquée le 8 décembre 2026 |
| `20261208100000_filtres.sql` | Champ calculé `komin(annonces)` : la commune saisie ramenée au nom kreyòl officiel (Delmas, delma → Dèlma), pour le filtre par commune | Appliquée le 8 décembre 2026 |
| `20261208110000_coordonnees.sql` | Ni numéro, ni lien WhatsApp, ni email, ni adresse dans le titre, la description ou le quartier : fonction `coordonnees_interdites()` et trigger (code `MP011`), mêmes règles que le formulaire | Appliquée le 8 décembre 2026 |
| `20261208120000_roles_favoris.sql` | Rôles (`profils.role`, `profils.banni`, fermés à l'API) et `is_moderator()` ; table `favoris` (chacun les siens) | Appliquée le 8 décembre 2026 |
| `20261208130000_favoris_auth_users.sql` | Correctif : `favoris.utilisateur_id` relié à `auth.users` au lieu de `profils` (deux chemins annonces → profils rendaient la fiche illisible pour PostgREST) | Appliquée le 8 décembre 2026 |
| `20261208140000_signalements.sql` | Table `signalements` (une fois par annonce et par compte, motif, commentaire, `traite_le`) : l'auteur ne lit que les siens, les modérateurs tous ; 3 signalements distincts non traités masquent l'annonce (`kache`) ; 20 par compte et par 24 heures (code `MP012`). Réglages `signalements_masquage` et `max_signalements_jour` | Appliquée le 8 décembre 2026 |
| `20261208150000_moderation.sql` | Modération : journal `actions_moderation` (lisible par les modérateurs), fonctions `moderer_annonce()` (remete, kenbe-kache), `bannir_vendeur()`, `file_moderation()`, `compteurs_moderation()` réservées à `is_moderator()` (code `MP013`) ; un compte banni ne publie ni ne modifie plus (trigger `refuser_banni`, code `MP014`) ; décision impossible `MP015` | Appliquée le 8 décembre 2026 |
| `20261209090000_annonces_en_revue.sql` | Fonction `mes_annonces_en_revue()` : le vendeur voit lesquelles de ses annonces masquées attendent encore la modération (ids seulement, ni motifs ni auteurs) ; Anons mwen distingue « Kache otomatikman » de « Ekip la kache l » | Appliquée le 9 décembre 2026 |
| `20261210000000_vues.sql` | Nombre de vues, pour le vendeur seulement : `compter_vue(annonce, ip)` (un visiteur, compte sinon IP, par annonce et par jour, sans le vendeur, annonces en ligne seulement), totaux dans `vues_annonces`, empreintes SHA-256 dans `vues_du_jour` (fermées à l'API) purgées après 2 jours par `purger_vues()` (`pg_cron`, chaque jour) ; lecture par `vues_mes_annonces()` | À appliquer |

Chaque migration qui crée une table contient aussi sa RLS, ses `GRANT` et ses contrôles : un bloc final en lecture seule qui annule la migration si une règle manque.

## Tests

`supabase/tests/` rejoue toutes les migrations sur un Postgres jetable en mémoire (PGlite), avec des bouchons pour les objets Supabase (`auth.uid()`, rôles, Storage), puis vérifie la RLS rôle par rôle. Ils tournent avec `npm test`, sans réseau ni base en ligne.

## Appliquer une migration sur la base en ligne

Il n'y a pas encore de Supabase local ni de CLI reliée au projet : les migrations se lancent à la main.

1. Supabase → **SQL Editor** → **New query**.
2. Coller le contenu du fichier, **Run**.
3. Mettre à jour la colonne « En production » du tableau ci-dessus dans le même commit que le code qui en dépend.

Quand la CLI Supabase sera branchée, marquer les migrations déjà passées comme appliquées (`supabase migration repair --status applied <version>`) avant tout `supabase db push`.

## Saisir le taux du jour

Le taux USD/HTG se saisit à la main dans l'éditeur SQL (nombre de gourdes pour 1 $ US). Il sert aux filtres de prix et à l'équivalent affiché sur les fiches (mis en cache une heure). Sans nouvelle saisie, le dernier taux reste en vigueur.

```sql
insert into public.taux_change (jour, usd_htg) values (current_date, 132.50)
on conflict (jour) do update set usd_htg = excluded.usd_htg, saisi_le = now();
```

## Modifier un réglage

Les réglages de `public.reglages` s'appliquent tout de suite, sans déploiement : limites et messages du site suivent.

```sql
select cle, valeur, description, modifie_le from public.reglages;
update public.reglages set valeur = 20 where cle = 'max_annonces_actives';
```

| Clé | Valeur d'origine | Rôle |
| --- | --- | --- |
| `max_annonces_actives` | 10 | Annonces actives au plus par compte |
| `max_publications_jour` | 5 | Publications au plus par compte sur 24 heures glissantes |
| `signalements_masquage` | 3 | Signalements distincts non traités qui masquent une annonce |
| `max_signalements_jour` | 20 | Signalements au plus par compte sur 24 heures glissantes |

## Donner un rôle

Rôles : `user` (par défaut), `moderator`, `admin`. Ils ne se donnent que depuis l'éditeur SQL : l'API ne peut ni les lire ni les modifier. Remplacer l'adresse par celle du compte concerné.

```sql
update public.profils set role = 'admin'
where id = (select id from auth.users where email = 'adres@egzanp.com');

-- Vérifier
select u.email, p.role, p.banni from public.profils p join auth.users u on u.id = p.id
where p.role <> 'user';
```

## Lever un bannissement

Le bouton « Bani vandè a » de `/moderasyon` bannit un vendeur et masque ses annonces. Le retour en arrière se fait ici : le compte peut de nouveau publier ; ses annonces restent masquées, à remettre une par une si besoin (dernière ligne).

```sql
-- Comptes bannis et dernière décision
select u.email, m.cree_le, m.note from public.profils p
join auth.users u on u.id = p.id
left join lateral (select cree_le, note from public.actions_moderation
  where vendeur_id = p.id and action = 'bani' order by cree_le desc limit 1) m on true
where p.banni;

update public.profils set banni = false
where id = (select id from auth.users where email = 'adres@egzanp.com');

-- Remettre en ligne ses annonces masquées (facultatif)
update public.annonces set statut = 'aktif'
where statut = 'kache' and vendeur_id = (select id from auth.users where email = 'adres@egzanp.com');
```

Retirer un rôle : `set role = 'user'`.

## Données de démonstration

`seed.sql` sert seulement à une base locale ou de test (`supabase db reset`). Il refuse de s'exécuter si la base contient déjà des comptes, ce qui protège la base en ligne.
