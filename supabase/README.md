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
| `20261207020000_foto_webp.sql` | Bucket `foto` limité au WebP (un envoi direct par l'API ne peut plus déposer un JPEG d'origine avec GPS) | **À appliquer** (correctifs) |
| `20261208000000_annonces_champs.sql` | Champs d'annonce `etat` (nef, tankou-nef, bon-eta, pou-repare), `quartier` (2 à 60 caractères), `a_debattre`, `gratuit` (prix nul). Ajout seul : sans effet sur le code déjà en ligne | Appliquée le 7 décembre 2026 |
| `20261208010000_referentiels.sql` | Tables `categories` (13 : PRD sans Bébé et enfants, + Travay et Sèvis, devise par défaut, `sans_etat`), `departements`, `communes` (noms ht et fr), lecture publique seule. Anciennes annonces `te` → `kay-vann`. Clés étrangères `annonces.categorie` et `annonces.departement` | **À appliquer avant le déploiement** (phase 3) |

Chaque migration qui crée une table contient aussi sa RLS, ses `GRANT` et ses contrôles : un bloc final en lecture seule qui annule la migration si une règle manque.

## Tests

`supabase/tests/` rejoue toutes les migrations sur un Postgres jetable en mémoire (PGlite), avec des bouchons pour les objets Supabase (`auth.uid()`, rôles, Storage), puis vérifie la RLS rôle par rôle. Ils tournent avec `npm test`, sans réseau ni base en ligne.

## Appliquer une migration sur la base en ligne

Il n'y a pas encore de Supabase local ni de CLI reliée au projet : les migrations se lancent à la main.

1. Supabase → **SQL Editor** → **New query**.
2. Coller le contenu du fichier, **Run**.
3. Mettre à jour la colonne « En production » du tableau ci-dessus dans le même commit que le code qui en dépend.

Quand la CLI Supabase sera branchée, marquer les migrations déjà passées comme appliquées (`supabase migration repair --status applied <version>`) avant tout `supabase db push`.

## Données de démonstration

`seed.sql` sert seulement à une base locale ou de test (`supabase db reset`). Il refuse de s'exécuter si la base contient déjà des comptes, ce qui protège la base en ligne.
