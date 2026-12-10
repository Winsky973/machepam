@AGENTS.md

# MachePam

Place de marché d'occasion pour Haïti, en kreyòl d'abord. Les annonces sont structurées et cherchables (catégorie, prix, zone) ; la vente se conclut sur WhatsApp. MachePam ne gère jamais l'argent d'une transaction entre acheteur et vendeur.

Une V1 tourne sur https://machepam-zeta.vercel.app/. Le projet **s'élargit** vers le périmètre du PRD (`docs/PRD-MachePam.pdf`, copie du document en ligne), qui fait foi en cas de doute. Les écrans cibles sont décrits dans `docs/maquette.md`.

**On fait évoluer le code existant, on ne repart jamais de zéro.** Chaque étape de la [feuille de route](#feuille-de-route-de-lélargissement) part du dépôt tel qu'il est.

## Règles non négociables

Elles passent avant la rapidité, l'esthétique et la conversion. Celles marquées ⚠ ne sont pas encore respectées par le code actuel : la feuille de route les corrige.

1. **Aucune adresse exacte.** Il n'existe aucun champ adresse, latitude/longitude ou carte de position. La localisation publique est : département, commune, quartier (texte court).
2. **EXIF supprimées.** Toute photo est réencodée côté client (canvas → WebP) avant l'envoi. Ce réencodage retire les métadonnées GPS. Réglages dans [src/lib/compression.ts](src/lib/compression.ts), vérifiés par `e2e/exif.spec.ts`. Le bucket `foto` n'accepte que le WebP. Le Web Worker de compression charge son script depuis `/vendor/` (copié par `scripts/copier-compression.mjs` avant `dev` et `build`), jamais depuis un CDN.
3. **Numéro WhatsApp jamais dans le HTML ni dans une réponse publique.**
   - Le numéro vit dans `contacts_vendeur`, lisible seulement par son propriétaire.
   - Il n'en sort que par la fonction SQL `contact_vendeur(annonce)` (`security definer`), appelée avec la session de l'acheteur : elle vérifie la connexion, applique la limite de 30 contacts par heure, journalise le clic et renvoie le numéro.
   - Le Route Handler `kontak/[id]` appelle cette fonction puis redirige (302) vers `wa.me`. Le numéro n'apparaît jamais dans une page. **Aucune clé secrète dans l'application.**
4. **Kreyòl par défaut.** L'interface est en kreyòl (adresses sans préfixe), le français (`/fr/…`) et l'anglais (`/en/…`) en option. Les textes sont dans `src/messages/` (voir [Textes](#textes)).
5. **Pas de Stripe.** Les paiements (V1 : boosts, forfaits) passent uniquement par MonCash et NatCash, derrière une interface `PaymentProvider`.
6. **RLS partout.** Chaque table du schéma `public` a RLS activée, ses politiques explicites et ses `GRANT` : le projet Supabase n'en donne pas automatiquement.
7. **Chaque octet compte.**
   - Premier affichage < 2,5 s en Slow 3G (grâce à `inlineCss`). LCP < 2,5 s, sauf sur l'Akèy : la maquette y met les photos des dernières annonces dans le premier écran du téléphone, et la première arrive après le JS. Exception choisie le 9 décembre 2026 : LCP de l'Akèy < 5,5 s (~5 s), avec les deux premières miniatures préchargées dès l'en-tête de la page.
   - JS initial < 155 Ko gzip : le socle de Next 16 (React, routeur) pèse ~140 Ko à lui seul, les 100 Ko du PRD ne sont pas tenables ; il reste ~15 Ko pour notre code. Pas de `next/image` (miniatures déjà prêtes : `<img>`), pas de police à télécharger.
   - Accueil < 220 Ko hors images (200 Ko au PRD ; `inlineCss` recopie le CSS dans les données React, ~20 Ko), miniature < 15 Ko.
   - Vérifiés par `e2e/budgets.spec.ts` : un budget dépassé fait échouer les tests.
   - Les miniatures des photos publiées avant la phase 3 font ~30 Ko ; les nouvelles restent sous 15 Ko (`e2e/exif.spec.ts`).

## Règles de travail avec Claude

- **Clés** :
  - ne jamais demander, lire, écrire ni stocker la clé secrète / `service_role` de Supabase, le mot de passe de la base, ni les identifiants MonCash et NatCash ;
  - l'utilisateur les place lui-même dans les variables d'environnement Vercel ;
  - le code les lit par `process.env`.
- **Base en ligne** : aucune écriture de test sur la base de production. Les vérifications sur la prod se font en lecture seule.
- **Question ou demande** : une question appelle une réponse et une proposition. Ne coder qu'après un accord explicite (« fais-le », « vas-y », « oui »).
- **Périmètre** : ne rien implémenter hors périmètre sans demande explicite.
- **Git** :
  - commiter seulement sur demande, avec l'auteur `Winsky973 <30198191+Winsky973@users.noreply.github.com>` (config locale du dépôt) ;
  - le `git push` est fait par l'utilisateur ;
  - un push sur `main` déploie en production sur Vercel : demander avant.

## Stack

| Couche | Aujourd'hui | Cible |
| --- | --- | --- |
| Framework | Next.js 16.5 (App Router, Turbopack, `cacheComponents`), React 19, TypeScript strict | Idem |
| Style | Tailwind v4, composants maison | Idem, pas de librairie UI lourde |
| Langues | `ht` (défaut, sans préfixe), `fr` et `en` : dictionnaires maison lus côté serveur (pas de librairie, 0 octet de JS), routes sous `app/[langue]/` | Idem |
| Validation | Zod dans `src/lib/validation/` (connexion, compte, annonce) | Idem, pour toutes les entrées |
| Données | Supabase Postgres, migrations dans `supabase/migrations/` (appliquées à la main), `supabase/seed.sql` pour une base locale | Idem, appliquées par la CLI Supabase |
| Auth | Code à 6 chiffres par email, lien en secours. Envoi par Resend (domaine `eventh.fr`, expéditeur `no-reply@eventh.fr`) branché dans le SMTP de Supabase : aucune clé Resend dans l'application. Longueur du code réglée à 6 dans Supabase | **Email d'abord** (gratuit), envoyé par un service dédié (Resend) pour lever la limite. **Code par WhatsApp plus tard**, quand le budget le permet (~0,011 $ par code). **Pas de SMS** (~0,29 $ par code) |
| Tâches | `pg_cron` : `expirer_annonces()` toutes les heures | `pg_cron` et Edge Functions (expiration, rappels, taux, réconciliation) |
| Tests | Vitest (unitaires et RLS des migrations sur PGlite), Playwright (mobile, Slow 3G, lecture seule) | Idem |
| Hébergement | Vercel, production sur `main` | Idem, prévisualisation par branche |

Gestionnaire de paquets : **npm** (il y a un `package-lock.json`, pas pnpm).

## Commandes

```bash
npm run dev      # http://localhost:3000
npm run build    # obligatoire avant un commit : détecte les erreurs de prérendu de cacheComponents
npm run lint
npm run typecheck   # tsc --noEmit
npm test            # Vitest : tests unitaires (src/) et tests des migrations sur un Postgres jetable (supabase/tests/)
npm run test:e2e    # Playwright : parcours e2e/*.spec.ts sur téléphone en Slow 3G (build de production, port 3100)
```

Les tests Playwright lisent la base en ligne : ils ne doivent **jamais** y écrire (ni connexion, ni publication). Le schéma Supabase s'applique encore à la main dans l'éditeur SQL. Pas de Supabase local tant que Docker n'est pas en place.

## Structure actuelle

```text
src/
  proxy.ts                      # remplace middleware.ts (Next 16) : langue (réécrit /… en /ht/…, pose x-langue), session, pages privées
  app/
    sitemap.ts, robots.ts       # annonces actives pour Google (avec leurs versions fr et en), pages de compte fermées dans les trois langues
    icones/[nom]/route.tsx      # icônes PNG de l'application (192, 512, maskable, iPhone), générées au build
    [langue]/                   # toutes les pages, une version par langue (layout racine : generateStaticParams ht, fr, en)
      layout.tsx                # <html lang>, en-tête, pied de page avec le sélecteur de langue (components/SelecteurLangue)
      page.tsx                  # accueil : recherche, catégories, résultats paginés
      anons/[id]/page.tsx       # fiche annonce (segment « titre-<id> », ancien « <id> » accepté, canonique, hreflang), bouton vers /kontak/[id]
      opengraph-image.tsx       # aperçu MachePam par défaut, un par langue (/opengraph-image/apercu, /fr/opengraph-image/apercu…)
      manifest.webmanifest/     # manifeste de l'application installable, un par langue (route)
      san-koneksyon/            # page affichée par le service worker quand le réseau manque
      kontak/[id]/route.ts      # contact : contact_vendeur() puis 302 vers wa.me (message prérempli dans la langue de l'acheteur)
      vizit/[id]/route.ts       # vue d'une fiche (POST, envoyé par components/CompterVue) : compter_vue(), en production seulement
      mete-anons/               # publier sur une page (FormAnnonce, SelecteurPhotos, actions) ; brouillon local (FormNouvelleAnnonce)
      anons-mwen/               # mes annonces par onglets (?onglet=), vues et clics WhatsApp ; ListeAnnonces : cartes (mobile, 2 colonnes sur tablette) et tableau (ordinateur), menu « … » ; [id]/modifye pour modifier
      konekte/, auth/callback/  # connexion : email → code à 6 chiffres (lien de l'email en secours)
      pwofil/                   # profil (nom, WhatsApp), suppression du compte (EfaseKont)
      favori/                   # favoris du compte ; cœur de la fiche dans components/BoutonFavori (formulaire, sans JS)
      moderasyon/               # file des signalements, compteurs, décisions (modérateurs seulement)
  components/                   # Header (menu du compte : MenuDeroulant ; RechercheEntete), NavigationBas (barre du bas, mobile), Icones, AnnonceCard (versions « akey » et « chache »), BadgeStatut, BadgeEtat, Avis (bandeaux de retour), Champ, Lien (à la place de next/link), SelecteurLangue et BoutonEkonomi (pied de page), EnregistrerSW (service worker)
  lib/
    supabase/                   # config, public (sans session), server (cookies), client
    annonces.ts                 # lectures cachées ("use cache")
    auth.ts, format.ts, photos.ts, haiti.ts, cycle.ts, limites.ts, brouillon.ts, filtres.ts (filtres, tri et curseur lus depuis l'adresse), liens.ts (`cheminAnnonce` : toujours l'utiliser pour lier une fiche), site.ts (`urlSite`), langues.ts (langues, `lienLangue`, hreflang ; sans dictionnaire), i18n.ts (`contexte()`, `contexteAction()`)
  messages/                     # ht.ts, fr.ts, en.ts (dictionnaires), remplir.ts (trous {nom}), erreur.ts (page d'erreur)
supabase/migrations/             # SQL versionné, voir supabase/README.md
supabase/seed.sql                # données de démo, base locale uniquement
docs/                           # PRD-MachePam.pdf, maquette.md
```

Conventions pour ce qui s'ajoute :

- **Segments d'URL** : en kreyòl. On garde les segments existants (`mete-anons`, `anons-mwen`, `konekte`, `pwofil`). Les nouveaux s'écrivent aussi en kreyòl : `kontak`, `favori`, `moderasyon`.
- **Préfixe de langue** : le kreyòl reste sans préfixe (les liens déjà partagés dans les groupes marchent sans redirection), le français sous `/fr/…`, l'anglais sous `/en/…`. Dans le code, un chemin interne s'écrit toujours sans préfixe (`/anons-mwen`, `cheminAnnonce(a)`, `?next=`) ; on le passe par `lien()` au moment d'en faire un `href` ou un `redirect`.
- **Rangement** :
  - pas de client `service_role` : ce qui demande plus de droits que la session passe par une fonction SQL `security definer` au périmètre étroit ;
  - paiements dans `src/lib/paiements/` ;
  - schémas Zod dans `src/lib/validation/`.
- **Langue du code** : noms de fonctions, variables et commentaires en français, textes affichés en kreyòl.

## Next.js 16 : les pièges

- `params` et `searchParams` sont des Promises. Il faut les lire dans un composant enfant sous `<Suspense>`, sinon le prérendu échoue.
- Lectures publiques :
  - elles passent par `"use cache"`, avec `cacheTag(TAG_ANNONCES)` et `cacheLife("minutes")` ([src/lib/annonces.ts](src/lib/annonces.ts)) ;
  - après une écriture, la Server Action appelle `updateTag(TAG_ANNONCES)` ;
  - dans une fonction cachée, utiliser `supabasePublic()`, jamais `supabaseServeur()` : les cookies sont interdits dans un cache.
- Le code qui lit l'heure ou la session appelle `await io()` d'abord, comme `getUtilisateur()`.
- `error.tsx` reçoit `{ error, retry }`. La doc officielle est dans `node_modules/next/dist/docs/`.
- Langue de la page : `contexte()` lit le segment `[langue]` par `next/root-params`, interdit dans les Server Actions et les Route Handlers. Les Server Actions (et `exigerConnexion`) utilisent `contexteAction()`, qui lit l'en-tête `x-langue` posé par le proxy ; les Route Handlers lisent `params.langue`.
- Un `export const metadata` ne connaît pas la langue : écrire `generateMetadata()`.

## Données

### Aujourd'hui

- `profils` contient `id` et `nom` (lecture publique colonne par colonne), `role` (`user`, `moderator`, `admin`) et `banni`, fermés à l'API : un rôle se donne depuis l'éditeur SQL (`supabase/README.md`), se vérifie par `is_moderator()`. Il est créé par un trigger à l'inscription.
- `favoris` : (compte, annonce) une fois, chacun ne voit et ne touche que les siens.
- `signalements` : (annonce, compte) une fois, motif parmi ceux de [src/lib/validation/signalement.ts](src/lib/validation/signalement.ts) (même liste que la contrainte SQL), commentaire facultatif, `traite_le` rempli par la modération. L'auteur ne lit que les siens, les modérateurs tous ; ni modification ni suppression par l'API. Formulaire « Siyale anons sa a » en bas de la fiche (`components/SignalerAnnonce`, sans JS).
- Modération (`/moderasyon`, réservée à `is_moderator()`, lien depuis Pwofil) : `file_moderation()` et `compteurs_moderation()` pour lire, `moderer_annonce()` (remete, kenbe-kache) et `bannir_vendeur()` pour décider, toutes `security definer` ; chaque décision clôt les signalements en attente et s'inscrit dans `actions_moderation` (lisible par les modérateurs, écrite par ces fonctions seulement). Un compte banni ne publie ni ne modifie plus (`MP014`) ; on le débannit depuis l'éditeur SQL (`supabase/README.md`). Le vendeur, qui ne lit pas les signalements, sait par `mes_annonces_en_revue()` lesquelles de ses annonces `kache` attendent encore une revue : sans signalement en attente, Anons mwen affiche « Ekip la kache l » (statut d'affichage `kache-ekip`, onglet « Tout » seulement).
- `contacts_vendeur` contient le numéro WhatsApp, lisible par son seul propriétaire ; `evenements_contact` journalise les contacts ; le vendeur en lit le compte par `klik_mes_annonces()`.
- Vues (montrées au vendeur seulement, dans Anons mwen ; jamais sur la fiche publique, choix du 10 décembre 2026) :
  - la fiche envoie un signal (`components/CompterVue`, `sendBeacon`, rien depuis un navigateur piloté) à la route `vizit/[id]`, qui écarte robots, autres sites et tout ce qui n'est pas la production Vercel (`VERCEL_ENV`, [src/lib/vues.ts](src/lib/vues.ts)) : ni le dev ni Playwright n'écrivent dans la base ;
  - `compter_vue(annonce, ip)` (`security definer`) : une vue par visiteur (compte, sinon IP) par annonce et par jour, sans le vendeur, annonces en ligne seulement ; totaux dans `vues_annonces`, empreintes SHA-256 dans `vues_du_jour`, purgées après 2 jours (`purger_vues`, `pg_cron`), toutes deux fermées à l'API ;
  - le vendeur lit ses totaux par `vues_mes_annonces()`. Chiffres indicatifs : sans clé secrète, un compteur peut être gonflé.
- Référentiels `categories` (13, devise par défaut, `sans_etat`), `departements` et `communes` (146, noms ht et fr ; la commune d'une annonce reste un texte libre), en lecture seule pour l'API. Ils sont **recopiés** dans [src/lib/haiti.ts](src/lib/haiti.ts) pour ne pas ajouter de requête : toute modification se fait dans une migration **et** dans `haiti.ts`, les tests `referentiels.test.ts` et `communes.test.ts` vérifient qu'ils sont identiques. Un slug retiré garde une correspondance dans `ANCIENS_SLUGS` (liens `?kat=` partagés).
- `annonces` :
  - `prix` (entier) et `devise` (HTG ou USD) ; `prix_htg` est un champ calculé PostgREST (fonction `prix_htg(annonces)`) au taux du jour, filtrable et triable comme une colonne ; de même `komin(annonces)`, la commune saisie ramenée au nom kreyòl officiel du département (filtre `?komin=`) ;
  - `etat` (`nef`, `tankou-nef`, `bon-eta`, `pou-repare`, vide pour terrain, logement, emploi et service : `sansEtat` dans `haiti.ts`), `quartier` (texte court facultatif), `a_debattre`, `gratuit` (prix nul) ;
  - `photos text[]` (8 au plus) ;
  - `statut` : `poko-pibliye` (brouillon), `ap-verifye` (modération), `aktif`, `vann`, `ekspire`, `kache` ; `expire_le` à 30 jours, renouvelable par `renouveler_annonce()` dans les 3 derniers jours ou une fois expirée ([src/lib/cycle.ts](src/lib/cycle.ts) suit la même règle) ;
  - trigger `garder_cycle_annonce` : par l'API, le vendeur ne fixe ni `cree_le` ni `expire_le`, et ne change le statut que de `aktif` à `vann` et retour. Ce qui demande plus (modération, renouvellement) passe par une fonction `security definer` ;
  - la RLS cache au public une annonce dont `expire_le` est passé, sans attendre `pg_cron` ;
  - recherche : `chercher_annonces(q)` (appel RPC, droits de l'appelant, filtres enchaînés dessus, déjà triée par pertinence) ; colonne `doc` (`tsvector` `simple` sans accents, pondérée titre > lieu > description, avec les deux noms de la commune) tenue par le trigger `recherche_annonce`, qui la recalcule à chaque écriture ; `pg_trgm` (seuil 0,5) sur la colonne `recherche` pour les fautes de frappe.
- Photos : bucket `foto`, trois fichiers par photo : `<uid>/<id>-gwo.webp` (1600 px, ~200 Ko, seul chemin gardé en base), `-mwayen.webp` (800 px) et `-ti.webp` (320 px, < 15 Ko). Les photos d'avant la phase 3 (`<id>.webp` 1280 px + `-ti.webp` 400 px) n'ont pas de moyenne. Toujours passer par [src/lib/photos.ts](src/lib/photos.ts) (`cheminMoyen`, `cheminMiniature`, `fichiersPhoto` pour effacer).
- `taux_change` : un taux USD/HTG par jour, **saisi à la main** (commande dans `supabase/README.md`) ; `taux_du_jour()` renvoie le dernier. L'application le lit par `lireTaux()` (cache d'une heure) et n'invente jamais de taux s'il manque.

### Cible

On fait évoluer les tables existantes : on ajoute des colonnes, on ne recrée rien. Les nouvelles tables sont nommées en français, comme les tables actuelles.

**Tables existantes, enrichies :**

- **`profils`** : ajouter `commune`, `photo`, `langue`.
- **`annonces`** : ajouter :
  - `en_avant_jusqua` (boosts, V1).

**Nouvelles tables :**

- **`contacts_vendeur`** : numéro WhatsApp au format E.164 et date de vérification. Lisible par le propriétaire seulement ; le numéro n'en sort que par `contact_vendeur`.
- **Autres** : `paiements`.

**Conventions :**

- Montants en entiers, jamais de `float` pour l'argent. Les offres payantes sont facturées en HTG.
- Le rôle modérateur se vérifie par `public.is_moderator()`, en `security definer` avec `search_path` fixé.
- Chaque changement de schéma est une nouvelle migration, qui contient sa RLS, ses `GRANT` et son test. Ne jamais modifier une migration déjà appliquée.
- Une table qui relie un compte à une annonce (favoris, signalements…) référence `auth.users`, pas `profils` : sinon PostgREST voit deux chemins entre `annonces` et `profils` et refuse `vendeur:profils(nom)`. Le code nomme aussi la relation (`profils!vendeur_id`).

## Conventions

### Front

- Server Components par défaut. `"use client"` seulement pour une vraie interactivité (formulaires, upload, favoris).
- Listes : miniatures seules, `loading="lazy"`, 20 par page ; « Chaje plis » repart de la dernière annonce (curseur `?apre=` date ou prix + id) ; le tri par pertinence reste paginé par numéro (`?paj=`).
- Images en trois tailles : ~320 (listes), ~800 et ~1600 px (fiche, par `srcSet`).
- Hors ligne : service worker écrit à la main, sans librairie ([scripts/service-worker.js](scripts/service-worker.js), recopié dans `public/sw.js` avec la version du déploiement par `scripts/preparer-sw.mjs`, en production seulement).
  - Il ne télécharge rien de plus que ce que la personne ouvre, sauf la page `san-koneksyon` de sa langue (une fois).
  - Pages publiques (accueil, recherches, fiches) : réseau d'abord, copie gardée (30). `/_next/static` : gardé jusqu'au déploiement suivant. Miniatures et photos moyennes : gardées (80) et servies sans réseau, même en ligne (noms uniques ; les `<img>` portent `crossOrigin="anonymous"`, sinon la réponse serait opaque).
  - Pages de compte, connexion, contact : jamais gardées.
  - Vérifié par `e2e/pwa.spec.ts`.
- Mode « économie de données » : interrupteur « Ekonomize done » du pied de page (`components/BoutonEkonomi`, formulaire sans JS, cookie `ekonomi` "1"/"0" pour un an) ; sans choix, on suit le réglage du téléphone (en-tête `Save-Data`, `navigator.connection.saveData`). Règle dans [src/lib/ekonomi.ts](src/lib/ekonomi.ts), lecture serveur par `modeEkonomi()` (derrière un `<Suspense>`).
  - Fiche : la miniature à la place du carrousel, les photos en grand sur demande (`?foto=tout`).
  - Liens : aucun préchargement. Toujours `@/components/Lien` (ESLint refuse `next/link` ailleurs).
  - Listes : miniatures, comme toujours.
  - Vérifié par `e2e/ekonomi.spec.ts`.
- Cibles tactiles ≥ 44 px, texte ≥ 16 px, conception d'abord à 360 px de large.
- Mise en page de la maquette (`docs/plan-maquette.md` suit son intégration, étape par étape) :
  - une seule interface, points de rupture `md` (768 px, tablette) et `lg` (1 024 px, ordinateur) ;
  - largeur : classe `conteneur` (globals.css), 1 200 px au plus, marges de 20, 32 puis 40 px ; l'en-tête et le pied de page l'utilisent ;
  - cartes : `AnnonceCard` version « akey » (grille) ou « chache » (liste sur mobile, grille dès la tablette, avec l'équivalent en devise et l'état) ; badges en coins de 6 px (`rounded-md`) ;
  - bandeaux de retour et erreurs de formulaire : `components/Avis` (tons info, attention, erreur), jamais redessinés à la main ;
  - navigation : sur mobile, barre du bas (`components/NavigationBas`, posée par Akèy, Favori et Anons mwen avec leur entrée active) et bouton rond du compte ; sur tablette et ordinateur, liens dans l'en-tête ; connecté, l'avatar à initiales ouvre le menu du compte (Anons mwen, Favori, Pwofil, Dekonekte) ;
  - recherche : pilule « Sa w ap chache? » dans la page (mobile, tablette) ; sur ordinateur, dans l'en-tête (`components/RechercheEntete`), affichée seulement sur les pages qui posent `[data-recherche-entete]` ;
  - filtres : un seul panneau (`app/[langue]/PanneauFiltres`), popover du navigateur sans JS ouvert par le bouton « Filtè » : feuille du bas sur mobile, panneau de droite sur tablette (et sur l'Akèy à l'ordinateur), colonne fixe à gauche sur ordinateur pendant une recherche ; filtres actifs en puces à retirer ; tri dans un `MenuDeroulant` ;
  - fiche : photo d'un bord à l'autre sur mobile, retour, Pataje et cœur posés dessus (« Pataje » et « Sove » près du titre sur ordinateur, avec le fil d'Ariane) ; galerie 1 + 2 sur tablette, 1 + 4 sur ordinateur, toutes les photos dans un popover ; carte de contact et Konsèy sekirite à droite dès la tablette ; signalement dans un popover (feuille du bas, fenêtre centrée) ;
  - Pataje : lien de partage `wa.me/?text=…` sans destinataire, le seul `wa.me` permis dans une page (vérifié par `e2e/parcours.spec.ts` et `e2e/langues.spec.ts`) ;
  - Konekte et Pwofil : carte centrée de 480 px sur fond gris clair dès la tablette ; Moderasyon : fond gris, cartes blanches, liste puis cas (`?ka=`), côte à côte sur ordinateur ;
  - liens : pas de préchargement vers la page affichée ni vers les pages de compte (`prefetch={false}`), chaque Ko compte en 3G.
- Prix : afficher l'équivalent dans l'autre devise en texte secondaire, au taux du jour.
- Design : la maquette (sources dans `docs/maquette/`, règles dans `docs/maquette.md`), jetons dans `@theme inline` de [src/app/globals.css](src/app/globals.css) :
  - `wouj` est la seule couleur d'action, `bleu` sert à la marque (couleurs du drapeau, pas celles, provisoires, de la maquette) ;
  - texte `ink` / `body` / `muted`, bordure de champ `champ`, séparateurs `hairline`, fonds `surface-soft` / `surface-strong` ;
  - `danger` seulement pour « Bani vandè a » ; badges de statut par `BadgeStatut` ([src/components/BadgeStatut.tsx](src/components/BadgeStatut.tsx)) ;
  - rayons : boutons et champs 12 px (`rounded-btn`), cartes 14 px (`rounded-card`), puces et recherche en pilule ;
  - une seule ombre, `shadow-float` ; polices du téléphone (`system-ui`, Roboto, San Francisco), aucune police téléchargée ;
  - classes `classeChamp`, `classeBoutonPrincipal`, `classeBoutonSecondaire`, `classeBoutonTexte` ([src/components/Champ.tsx](src/components/Champ.tsx)) : ne pas redessiner un bouton à la main.

### Sécurité

- Valider toutes les entrées côté serveur (Zod), même si le client valide déjà.
- Limites de débit :
  - codes de connexion : 5 par heure pour un même email depuis une même IP (`demander_code`) ; compter par email seul permettrait de bloquer la connexion d'un autre ;
  - contact WhatsApp : 30 par heure et par compte ;
  - publication : 5 par 24 heures glissantes, 10 annonces actives gratuites, valeurs dans la table `reglages` (modifiables sans déploiement, voir `supabase/README.md`) ; trigger `limiter_publications`, journal `journal_publications` fermé à l'API ; remettre en vente et renouveler comptent aussi ; messages dans [src/lib/limites.ts](src/lib/limites.ts).
- Ni numéro de téléphone, ni lien WhatsApp, ni email, ni adresse (rue + numéro) dans le titre, la description ou le quartier : [src/lib/validation/coordonnees.ts](src/lib/validation/coordonnees.ts) pour le formulaire, trigger `coordonnees_interdites` (code `MP011`) pour l'API. Les deux partagent leurs expressions et les cas de `coordonnees.cas.json` : toute règle se change des deux côtés.
- Signalements : 3 signalements distincts non traités (comptes non bannis) masquent l'annonce (`kache`) par le trigger `masquer_si_signalee`, en attente de revue ; 20 par compte sur 24 heures (`MP012`). Valeurs dans `reglages` (`signalements_masquage`, `max_signalements_jour`).

### Paiements (V1)

- Interface `PaymentProvider { createPayment(order) → { redirectUrl, providerRef }; getTransaction(ref) → statut }`, avec deux adaptateurs : `moncash` et `natcash`.
- Déroulé d'un paiement :
  1. le serveur crée la ligne de paiement en `pending` ;
  2. il redirige vers l'URL de l'opérateur ;
  3. l'opérateur revient (retour ou webhook) ;
  4. le serveur **revérifie** la transaction auprès de l'opérateur ;
  5. le paiement passe en `paid` et l'offre est activée.
- Ne jamais valider un paiement sur la foi d'un paramètre d'URL ou du navigateur.
- Idempotence par référence de commande. Les paiements restés en `pending` sont réconciliés toutes les 15 minutes.

### Textes

- Kreyòl standard (orthographe officielle), ton simple et direct, phrases courtes.
- Aucun texte affiché en dur dans un composant : tout est dans [src/messages/ht.ts](src/messages/ht.ts), clés en anglais rangées par domaine (`listingForm.price`). `src/messages/textes.test.ts` échoue sinon.
- Chaque texte existe aussi dans [fr.ts](src/messages/fr.ts) et [en.ts](src/messages/en.ts) (type `Messages` : une clé oubliée ne compile pas ; le test vérifie aussi les trous).
- Côté serveur : `const { t, langue, lien } = await contexte()` ([src/lib/i18n.ts](src/lib/i18n.ts)) ; dans une Server Action, `contexteAction()`. Un composant client n'importe jamais un dictionnaire (il partirait en entier dans le JS) : le composant serveur parent lui passe ses textes en props (`t`), et la langue si besoin.
- Textes à trous : `"{n} rezilta pou « {q} »"` et `remplir(modele, { n, q })` ([src/messages/remplir.ts](src/messages/remplir.ts)) ; de simples chaînes, sans fonction, pour passer en props et se traduire sans toucher au code. Accord en nombre (fr, en) : `"{n} {n|résultat|résultats}"`.
- Prix et dates : `formatPrix`, `libellePrix`, `formatDate` reçoivent la langue (`en` : 1,250,000 et Dec 8 ; `ht` et `fr` : 1 250 000 et 8 déc.).
- Les schémas Zod renvoient des codes (`validation.*`, `contactDetails.*`), traduits par l'action.
- Noms des référentiels : `t.names.categories[slug]`, `departments`, `conditions` (kreyòl repris de `haiti.ts`, français et anglais dans les dictionnaires ; départements sous leur nom officiel). Les communes gardent leur nom kreyòl dans toutes les langues (valeur du filtre `?komin=`).
- Restent en kreyòl : les emails de connexion (modèles Supabase).
- Libellés de référence : « Kontakte sou WhatsApp », « Pibliye yon anons », « Chache », « Konsey sekirite ».

## Variables d'environnement

```text
NEXT_PUBLIC_SUPABASE_URL=               # en place
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=   # en place
NEXT_PUBLIC_SITE_URL=                   # facultative : domaine définitif ; sinon le domaine de production fourni par Vercel
MONCASH_CLIENT_ID= / MONCASH_CLIENT_SECRET= / MONCASH_MODE=sandbox   # V1
NATCASH_MERCHANT_ID= / NATCASH_SECRET= / NATCASH_MODE=sandbox        # V1
```

`.env.local` n'est jamais commité.

## Définition de « terminé »

- [ ] `npm run lint` et `npm run build` passent (plus `typecheck` et `test` une fois ajoutés).
- [ ] Toute nouvelle table a sa RLS, ses `GRANT` et un test.
- [ ] Toute nouvelle chaîne existe en `ht`, `fr` et `en`.
- [ ] Aucune localisation précise ni aucun numéro WhatsApp n'est exposé.
- [ ] La page reste dans les budgets de poids (Lighthouse mobile).

## Périmètre

- **MVP** : comptes par email (code WhatsApp ensuite), profils, publication, recherche et filtres, contact WhatsApp, favoris, mes annonces, signalements, modération, PWA ht/fr/en.
- **V1** : boosts et forfaits boutique (MonCash, NatCash), badge vendeur vérifié, alertes de recherche, import depuis un message WhatsApp.
- **Hors périmètre** : paiement entre utilisateurs, séquestre, livraison, messagerie interne, enchères, application native, géolocalisation précise.

## Feuille de route de l'élargissement

Chaque phase part du code existant et garde le site en ligne fonctionnel.

1. **Sécurité et fondations**
   - Sortir le WhatsApp dans `contacts_vendeur`, créer la fonction `contact_vendeur` et la route `kontak/[id]` (redirection serveur, connexion exigée, journal, limite de débit) (fait).
   - Passer de `schema.sql` aux migrations (fait).
   - Ajouter Zod, `typecheck`, Vitest, Playwright, et un test « pas d'EXIF » (fait).
2. **Comptes** (fait pour l'email : code à 6 chiffres via Resend, 5 codes par heure, suppression du compte)
   - Email d'abord : envoi par Resend (offre gratuite) avec un nom de domaine (~12 $ par an), pour lever la limite de 2 emails par heure ; suppression du compte en libre-service.
   - Code par WhatsApp ensuite, quand il y aura un budget : compte WhatsApp Business vérifié chez Meta et Twilio. Il vérifie aussi le numéro WhatsApp du vendeur.
   - Pas de SMS : trop cher pour l'instant.
3. **Annonces enrichies** (fait)
   - Champs : état, quartier, à débattre, gratuit (fait).
   - Photos : 8 au plus, en trois tailles (fait).
   - Cycle de vie : nouveaux statuts, expiration à 30 jours (`pg_cron`), rappel et renouvellement dans Anons mwen, limites anti-spam (fait).
   - Écrans de la maquette : Mete anons sur une page, brouillon `poko-pibliye` gardé sur le téléphone (localStorage, [src/lib/brouillon.ts](src/lib/brouillon.ts), 30 jours) ; Anons mwen par onglets ([src/lib/cycle.ts](src/lib/cycle.ts)) (fait).
   - Référentiels en base, catégories du PRD, devise par défaut, taux du jour saisi à la main, prix entiers (fait).
4. **Recherche et partage** (fait)
   - Communes : les 146 (fait).
   - Recherche plein texte `tsvector` + `pg_trgm` (fait).
   - Filtres état, devise, commune et « avec photos », tri, pagination par curseur (fait).
   - URL `anons/[slug]-[id]`, Open Graph, sitemap (fait).
5. **Confiance** (fait)
   - Détection des numéros, emails et adresses dans les annonces (fait).
   - Rôles et favoris (fait).
   - Signalements et masquage automatique, back-office de modération (fait).
6. **Langues et légèreté** : budgets de poids (fait), français et anglais (fait), PWA hors ligne (fait), mode économie de données (fait).
7. **V1 Revenus**
   - `PaymentProvider`, MonCash, NatCash, boosts et forfaits.
   - Passer à Vercel Pro d'abord : l'offre gratuite interdit l'usage commercial.
