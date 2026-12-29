# Cursus FreeCAD débutant

Prévoir FreeCAD, une souris et un dossier pour les exercices. Une imprimante 3D est facultative. Les exercices peuvent se faire à deux, en alternant la manipulation et la lecture du résultat attendu.

| Module                                 | Leçons | Durée indicative | Travail à conserver                                             |
| -------------------------------------- | -----: | ---------------: | --------------------------------------------------------------- |
| Découvrir l’atelier Sketcher           |      2 |           35 min | Rectangle coté et copie pour tester les contraintes             |
| De l’esquisse à la pièce               |      2 |           40 min | Plaque de 40 × 25 × 5 mm et premier STL                         |
| Percer et positionner                  |      3 |           75 min | Disque coté, plaque percée et trou placé par coordonnées        |
| Modifier une pièce sans la redessiner  |      2 |           45 min | Variante plus épaisse avec trou traversant et plaque avec congé |
| Projet final · Une plaque à deux trous |      3 |           80 min | Croquis, FCStd éditable, variante et STL contrôlé               |

Suivre les 12 leçons dans l’ordre. Garder un fichier par exercice et utiliser Enregistrer sous pour les variantes. Si une séance doit être courte, terminer une leçon puis reprendre au fichier nommé dans la suivante. Compter environ 4 h 35 au total.

Le projet final est validé lorsque la plaque mesure 60 × 30 × 5 mm, que ses deux trous de Ø6 mm sont espacés de 36 mm, que les deux restent traversants sur une copie de 7 mm d’épaisseur, et que le STL exporté présente les deux ouvertures.

## Schémas

Huit schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` de huit étapes. Ils montrent des concepts génériques et cotés (axes d’esquisse, cotes, protrusion, arête) : aucun ne reproduit l’interface de FreeCAD (panneaux, icônes, couleurs d’état). Les seuls noms de fonctions sont ceux du texte, Protrusion en français et Pad en anglais. Toutes les cotes viennent de l’étape ou de la leçon : aucun schéma ne donne l’entraxe de 36 mm, la marge de 9 mm, le rayon de 10 mm, l’ordre des opérations ni le résultat d’une modification.

| Fichier                             | Leçon, étape                                 | Ce qu’il montre                                                                                                    |
| ----------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `check-constraints-width-dimension` | `check-constraints`, « Modifier une cote »   | le rectangle de départ : la cote de 40 mm aux flèches horizontales, entourée, à double-cliquer ; 25 mm sur le côté |
| `first-pad-pad-direction`           | `first-pad`, « Créer la protrusion »         | l’esquisse plate devient une plaque par une protrusion de 5 mm ; le sens de l’épaisseur, à contrôler dans l’aperçu |
| `circle-diameter-centre-on-origin`  | `circle-diameter`, « Appliquer le diamètre » | centre sur l’origine, bord rond sélectionné, contrainte de diamètre de 20 mm d’un bord à l’autre                   |
| `through-hole-sketch-inside`        | `through-hole`, « Dessiner sur la face »     | vue de dessus : rectangle de 12 × 8 mm entièrement à l’intérieur, de la matière vers les quatre bords              |
| `locate-hole-centre-distances`      | `locate-hole`, « Fixer le centre »           | axes au coin inférieur gauche, cercle de Ø 6 mm, point central à 12 mm à l’horizontale et 12 mm à la verticale     |
| `finish-edges-upper-outside-edge`   | `finish-edges`, « Choisir une arête »        | la plaque percée de 8 mm, une seule arête marquée, en haut et à l’extérieur, et son milieu à survoler              |
| `plan-plate-top-view`               | `plan-plate`, « Tracer la vue de dessus »    | croquis : rectangle de 60 × 30 mm, origine au coin inférieur gauche, épaisseur de 5 mm notée à côté                |
| `plan-plate-two-centres`            | `plan-plate`, « Placer les deux centres »    | deux cercles de Ø 6 mm, centres à 12 et 48 mm vers la droite et 15 mm vers le haut depuis l’origine                |

La leçon `first-sketch` n’en reçoit pas : l’application y affiche déjà le « Schéma coté » du rectangle de 40 × 25 mm. Dans `through-hole-sketch-inside`, le petit rectangle est centré par choix de dessin : le texte ne fixe que ses cotes et la matière autour. Aucun texte d’étape n’est modifié et aucun quiz n’est touché : `quiz-citations.test.ts` passe.

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine. Comme le dit le `README.md` racine, un APK construit avant les figures refuse toute leçon qui en porte une : publier seulement quand le nouvel APK est installé sur les téléphones de la famille.

```sh
git show 17f7106:content/freecad/course.json > data/freecad-avant.json
pnpm content:publish content/freecad/course.json --revise-from data/freecad-avant.json
```

La base `17f7106` a la même empreinte que la version en production (`2364b1d7…`, calculée par `courseDigest` sur le parcours lu).

## Documentation FreeCAD

- [Créer une esquisse et choisir son support](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_NewSketch.md)
- [Créer un cercle par son centre](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/Sketcher_CreateCircle.md)
- [Enlever de la matière avec une cavité](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_Pocket.md)
- [Arrondir une arête avec un congé](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_Fillet.md)
