# Sources de la maquette

Copie des 21 écrans de la maquette MachePam (7 écrans × 3 formats), prise sur le
canevas Design de claude.ai le 7 décembre 2026. La description et les règles
sont dans [../maquette.md](../maquette.md).

| Préfixe | Format |
| --- | --- |
| aucun (`Main`, `Chache`, `Anons`, `Konekte`, `MeteAnons`, `AnonsMwen`, `Moderasyon`) | Mobile, 390 × 844 px |
| `Tab` | Tablette, 834 × 1194 px |
| `Large` | Ordinateur, cadre de 1280 px |

`canvas.json` place les écrans sur le canevas.

Ces fichiers sont des **références à lire** (valeurs, textes, mises en page) :
ils ne s'ouvrent pas seuls dans un navigateur, car ils dépendent de l'éditeur
du canevas (`support.js`). Ils ne sont jamais importés par l'application.

Les couleurs de la maquette sont provisoires : le code utilise les jetons de
`src/app/globals.css` (`wouj` et `bleu` du drapeau haïtien pour l'action et la
marque ; gris, badges et ombre repris de la maquette).
