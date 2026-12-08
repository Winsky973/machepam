# MachePam — Maquette mobile, tablette et ordinateur

6 décembre 2026

## Vue d'ensemble

La maquette [MachePam — Maquette](https://claude.ai/artifact/19kmJjgt4bU38KG2CEjo4o) montre les mêmes 7 écrans en 3 formats, soit 21 écrans répartis sur trois pages du canvas. Elle sert de référence à Claude Code pour implémenter une seule interface responsive, pas trois sites. Le code source de chaque écran est dans `docs/maquette/` (voir `docs/maquette/README.md`).

| Format | Fichiers dans `docs/maquette/` | Taille | Comportement |
| --- | --- | --- | --- |
| Mobile | `Main`, `Chache`, `Anons`, `Konekte`, `MeteAnons`, `AnonsMwen`, `Moderasyon` | 390 × 844 px | Une colonne, barre de navigation en bas, feuilles qui montent du bas |
| Tablette | `Tab*.dc.html` | 834 × 1194 px, portrait | Liens en haut, grilles de 2 ou 3 colonnes, panneau de filtres à droite |
| Ordinateur | `Large*.dc.html` | Fluide, cadre de 1280 px, contenu de 1 200 px au plus | En-tête complet, colonnes côte à côte, filtres toujours visibles |

| Écran | Route | Phase de la feuille de route |
| --- | --- | --- |
| Akèy | `/` | Existant, enrichi (phases 4 et 5) |
| Chache | `/?q=` | Phase 4 |
| Fiche annonce | `/anons/[slug]-[id]` | Phases 1, 4 et 5 |
| Konekte | `/konekte` | Phase 2 |
| Mete anons | `/mete-anons` | Phase 3 |
| Anons mwen | `/anons-mwen` | Phases 3 et 5 |
| Moderasyon | `/moderasyon` | Phase 5 |

Dans chaque format, les écrans sont reliés entre eux et les interactions principales fonctionnent : filtres, signalement, étapes email puis code, onglets d'Anons mwen, choix d'un signalement en modération. Les textes sont en kreyòl ; annonces, noms et chiffres sont des exemples ; les photos sont des emplacements vides.

## Fondations visuelles communes

Les trois formats partagent les mêmes couleurs, la même police et la même ombre ; les couleurs sont provisoires et doivent être remplacées par les jetons de `@theme inline` dans `src/app/globals.css`.

| Rôle | Valeur dans la maquette | Jeton cible | Usage |
| --- | --- | --- | --- |
| Action | #D81E4A | `wouj` | Boutons principaux, bouton de recherche, cases cochées, entrée active |
| Marque | #1E3A8A | `bleu` | Logo, avatar vendeur, icône de sécurité |
| Encre | #18181B | à définir | Texte, puces sélectionnées, boutons secondaires |
| Texte secondaire | #52525B | à définir | Lieux, dates, aides |
| Bordure de champ | #71717A | à définir | Champs de formulaire |
| Bordure légère | #E4E4E7 / #F4F4F5 | à définir | Séparateurs, cartes |
| Fond secondaire | #FAFAF9 | à définir | Pied de page, Konekte et Moderasyon sur grand écran |
| Danger | #B91C1C | à définir | « Bani vandè a » uniquement |

- **Badges de statut** (fond / texte) : Aktif #DCFCE7 / #14532D ; N ap verifye l #FEF3C7 / #78350F ; Ekspire #F4F4F5 / #3F3F46 ; Vann #DBEAFE / #1E3A8A ; Kache otomatikman #FEE2E2 / #7F1D1D.
- **Police** : celles du téléphone (`system-ui` : Roboto sur Android, San Francisco sur iPhone), 400 à 700 ; Inter, prévue au départ, coûtait ~49 Ko. Titres d'écran 24 px (mobile) à 30 px (ordinateur) ; texte et champs 16 px minimum ; métadonnées 13–14 px.
- **Ombre unique** `shadow-float` : `0 6px 16px rgba(0,0,0,0.12)`, sur la recherche, les boutons posés sur la photo, la carte prix et la carte de connexion.
- **Formes** : champs et boutons arrondis à 10–12 px, cartes photo à 14 px, puces et recherche en pilule ; cibles tactiles de 44 px minimum.

## Règles d'adaptation entre formats

Le contenu reste identique d'un format à l'autre ; seuls la navigation, le nombre de colonnes et l'emplacement des panneaux changent.

| Élément | Mobile | Tablette | Ordinateur |
| --- | --- | --- | --- |
| Navigation | Barre en bas : Akèy, Favori, Pibliye, Anons mwen | Liens en haut : Pibliye yon anons, Anons mwen, Konekte | En-tête : logo, recherche, Pibliye yon anons, Favori, Konekte |
| Recherche | Pilule « Sa w ap chache? » qui ouvre Chache | Pilule avec bouton rond `wouj` | Deux champs (quoi, où) et bouton rond `wouj` |
| Catégories | Puces défilantes | Puces défilantes | Onglets texte soulignés, les 13 visibles |
| Grille d'annonces | 2 colonnes (Akèy) ; liste (Chache) | 3 colonnes (Akèy) ; 2 colonnes (Chache) | Colonnes auto, 208–220 px minimum (5 sur Akèy, 3 sur Chache) |
| Filtres | Feuille du bas | Panneau de 380 px à droite | Colonne fixe de 260–280 px à gauche |
| Contact WhatsApp | Barre fixe en bas de la fiche | Carte prix de 300 px à droite | Carte prix de 340–380 px à droite |
| Dialogues | Feuille du bas | Fenêtre centrée | Fenêtre centrée |
| Mise en page à 2 colonnes | — | Les colonnes passent l'une sous l'autre (Mete anons, Moderasyon) | Colonnes côte à côte |

**Pour l'implémentation.** Les pages ordinateur sont construites en flex avec retour à la ligne (`flex-wrap`) : la colonne principale prend `flex: 999 1 …` et la colonne latérale passe dessous quand la place manque. Avec Tailwind v4, deux points de rupture suffisent pour reproduire la maquette, vers 768 px (tablette) et vers 1 024 px (ordinateur).

## Akèy et Chache

### Akèy

L'accueil mène en un geste à la recherche, puis montre les catégories et les dernières annonces.

- **Commun** : logo « MachePam » en `bleu` ; recherche « Sa w ap chache? » ; catégories (Tout sélectionnée) ; section « Dènye anons » avec lien « Wè tout » ; cartes avec photo carrée, bouton favori, titre, prix en gras, « commune, département ».
- **Mobile** : bouton rond « Konekte » ; 6 annonces sur 2 colonnes ; barre du bas, « Akèy » actif.
- **Tablette** : liens en haut ; recherche avec bouton rond `wouj` ; 9 annonces sur 3 colonnes.
- **Ordinateur** : recherche en deux champs (« Sa w ap chache? », « Kote ») ; 13 catégories en onglets ; 10 annonces sur 5 colonnes ; bouton « Wè plis anons » ; pied de page avec Konsey sekirite, Kondisyon itilizasyon, Vi prive et « Kreyòl · Français ».

### Chache

La recherche affiche les filtres actifs, le nombre de résultats et le tri au-dessus des annonces.

- **Commun** : champ de recherche (« telefon »), « 128 rezilta », tri « Plis resan », annonces avec prix, équivalent (« ≈ 290 $ »), badge d'état, commune et ancienneté, bouton « Chaje plis ». Une annonce sans prix affiche « Pri a ka negosye ».
- **Filtres** : Depatman, Komin, Pri min / max avec bascule HTG / $ US, Eta (Nèf, Tankou nèf, Bon eta, Pou repare), « Sèlman anons avèk foto », « Efase tout » ; l'ordinateur ajoute Kategori dans la colonne.
- **Mobile** : puces dont « Filtè · 2 », qui ouvre la feuille du bas ; résultats en liste avec miniature de 104 px.
- **Tablette** : mêmes puces ; panneau de filtres à droite ; résultats en grille de 2 colonnes.
- **Ordinateur** : filtres en colonne fixe à gauche, états en cases à cocher ; titre « 128 rezilta pou "telefon" » ; tri en liste déroulante (Plis resan, Pri ki pi ba, Pri ki pi wo) ; 9 résultats sur 3 colonnes.

## Fiche annonce et Konekte

### Fiche annonce

La fiche n'affiche jamais le numéro WhatsApp : le bouton « Kontakte sou WhatsApp » passe par `/kontak/[id]` et mène à Konekte sans session.

- **Commun** : titre « iPhone 12, 128 Go, ble » ; lieu « Delmas 33 · Delmas, Lwès » (quartier, commune, département) ; prix « 38 000 HTG » et « ≈ 290 $ US » ; badges Tankou nèf, Telefòn, Pri a ka negosye ; Deskripsyon et 41 vizit ; vendeur à initiales en `bleu`, « Manm depi jen 2026 · 4 anons aktif » ; Konsey sekirite en 3 points ; lien « Siyale anons sa a ».
- **Signalement** : « Vandè a pap konnen se ou », 5 motifs (Se yon eskwokri, Atik entèdi, Anons double, Move kategori, Lòt rezon), bouton « Voye siyalman an ».
- **Mobile** : photo de 300 px avec retour, partage, favori et compteur « 1 / 6 » ; barre fixe en bas avec prix et bouton ; signalement en feuille du bas.
- **Tablette** : galerie de 420 px (une grande photo et deux petites) ; détails à gauche ; carte prix et Konsey sekirite dans une colonne de 300 px à droite ; signalement en fenêtre centrée.
- **Ordinateur** : fil d'Ariane (Akèy › Telefòn › annonce) ; boutons Pataje et Sove ; galerie d'une grande photo et quatre petites avec « Wè 6 foto yo » ; carte prix avec la mention « Nimewo li pa parèt sou sit la ».

### Konekte

La connexion passe d'abord par l'email, avec un code à 6 chiffres envoyé par Resend ; le code par WhatsApp est prévu mais désactivé, et il n'y a pas de SMS.

1. **Email** : « Byenveni sou MachePam », champ « Imèl », bouton « Voye kòd la » ; sous « oswa », un bloc en pointillés « Resevwa kòd la sou WhatsApp · Ap vini byento » avec le badge « Pita », non cliquable ; mention des conditions et de la vie privée.
2. **Code** : « Chanje imèl la », « Tcheke imèl ou », rappel du dossier Spam, 6 cases d'un chiffre, bouton « Konfime », lien de l'email en alternative, compte à rebours avant de redemander un code.

Sur mobile, les deux étapes occupent tout l'écran ; sur tablette et ordinateur, elles tiennent dans une carte centrée de 480 px sur fond gris clair. Limite : 5 codes par heure et par adresse email.

## Mete anons, Anons mwen et Moderasyon

### Mete anons

Le formulaire rassemble tous les champs de la phase 3, et ses aides rappellent les règles de sécurité au moment de la saisie.

| Champ | Contrôle | Aide affichée |
| --- | --- | --- |
| Foto | Grille de 4, « 3 sou 8 », première photo « Prensipal », case « Ajoute foto » | Photos compressées, position GPS retirée |
| Tit, Kategori | Champ, liste | — |
| Eta | 4 boutons (mobile) ou liste (tablette, ordinateur) | — |
| Pri | Champ + bascule HTG / $ US ; cases « Pri a ka negosye » et « Se gratis » | « ≈ 290 $ US · Dola se pa defo pou machin, kay ak tè » |
| Depatman, Komin, Katye | Deux listes et un champ court | « Pa janm mete adrès egzak ou » |
| Deskripsyon | Zone de texte | « Pa mete nimewo telefòn » |

- **Mobile** : une seule colonne qui défile, état « Poko pibliye » en en-tête, bouton « Pibliye anons lan » fixé en bas.
- **Tablette et ordinateur** : sections titrées (Foto, Detay, Pri, Kote), « Sove pou pita » en en-tête, boutons « Sove pou pita » et « Pibliye anons lan » en bas du formulaire. Une colonne « Jan l ap parèt » (la maquette dit « Apèsi », calque du français) montre la carte de l'annonce et les conseils « Pou vann pi vit » : à droite sur ordinateur, sous le formulaire sur tablette.

### Anons mwen

L'espace vendeur trie les annonces par statut et propose l'action adaptée à chacune.

| Statut | Information montrée | Actions |
| --- | --- | --- |
| Aktif | 41 vizit, 6 klik WhatsApp, « ekspire nan 28 jou » | Modifye, Make vann, menu « … » |
| N ap verifye l | Annonce masquée, revue sous 24 h (encadré jaune) | Menu « … » |
| Ekspire | « Ekspire 2 jou de sa » | « Renouvle » en `wouj`, menu « … » |
| Vann | « Vann 3 desanm » | Menu « … » |

- **Mobile** : onglets Tout, Aktif, Ekspire, Vann ; liste ; bouton rond « + » ; barre du bas.
- **Tablette** : mêmes onglets ; annonces sur 2 colonnes.
- **Ordinateur** : onglet « N ap verifye l » en plus ; tableau (Anons, Estati, Vizit, Klik WhatsApp, Dat, Aksyon) qui défile à l'horizontale si besoin ; bouton « Pibliye yon anons ».

### Moderasyon

Le back-office présente les signalements du plus urgent au moins urgent, avec trois décisions : Retabli, Kenbe kache, Bani vandè a.

- **Mobile** : 3 compteurs (7 an atant, 2 kache otomatik, 6 è en moyenne) ; une carte par annonce avec motifs et boutons.
- **Tablette et ordinateur** : 4 compteurs (avec « Kont bani semèn sa a ») ; liste des cas à gauche, détail du cas choisi à droite (photo, prix, vendeur, lien vers l'annonce, chaque signalement avec motif, commentaire et heure). Sur tablette, le détail passe sous la liste.

L'accès est réservé aux rôles `moderator` et `admin`, vérifiés par `is_moderator()`.

## Règles transverses et points à reprendre

Les règles non négociables du CLAUDE.md se voient de la même façon dans les trois formats.

| Règle | Où elle se voit |
| --- | --- |
| Aucune adresse exacte | Lieu = quartier, commune, département ; aide sous « Katye » |
| Pas de position GPS dans les photos | Aide sous « Foto » |
| Numéro WhatsApp jamais affiché | Vendeur sans numéro ; bouton vers `/kontak/[id]` ; aide sous « Deskripsyon » |
| Kreyòl par défaut | Tous les textes ; choix « Kreyòl · Français » dans le pied de page ordinateur |
| Email d'abord, WhatsApp ensuite, pas de SMS | Konekte |
| Confiance | Konsey sekirite, signalement, masquage automatique visible côté vendeur et côté modération |
| Accessibilité | Vrais `<button>`, `<a>`, `<label>` ; `aria-label` sur les boutons à icône ; cibles de 44 px ; texte de 16 px |

**Points à reprendre avant de coder**

- [ ] Remplacer les couleurs provisoires par les jetons de `globals.css` (`wouj`, `bleu`, `shadow-float`).
- [ ] Faire relire les textes kreyòl par un locuteur natif.
- [ ] Brancher les vraies miniatures (< 15 Ko) à la place des emplacements vides.
- [ ] Concevoir l'écran Favori, présent dans la navigation mais sans écran.
- [ ] Définir le menu « … » d'Anons mwen (supprimer, voir, partager).
- [ ] Harmoniser la navigation tablette : Akèy propose Anons mwen et Konekte mais pas Favori.
- [ ] Choisir les points de rupture exacts et vérifier la tablette en paysage, absente de la maquette.
