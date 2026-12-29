# Cursus FreeCAD débutant

Un adulte installe FreeCAD et OrcaSlicer, prépare le dossier des exercices et reste disponible pendant les premières leçons. Prévoir une souris. Une imprimante 3D est facultative. Ce parcours n’imprime rien. Une impression éventuelle sort du parcours : elle suit le cadre de `my-first-print` (l’adulte est l’opérateur, l’enfant le copilote) ou le bon d’impression de la Bibliothèque, qui exige ses leçons. Si OrcaSlicer est relié à la machine, les leçons `export-part` et `validate-plate` interdisent de cliquer sur « Imprimer la plaque ». Les exercices peuvent se faire à deux, en alternant la manipulation et la lecture du résultat attendu.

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
| `circle-diameter-centre-on-origin`  | `circle-diameter`, « Appliquer le diamètre » | centre sur l’origine, bord rond sélectionné, contrainte de diamètre, notée Ø, de 20 mm d’un bord à l’autre         |
| `through-hole-sketch-inside`        | `through-hole`, « Dessiner sur la face »     | vue de dessus : rectangle de 12 × 8 mm entièrement à l’intérieur, de la matière vers les quatre bords              |
| `locate-hole-centre-distances`      | `locate-hole`, « Fixer le centre »           | axes au coin inférieur gauche, cercle de Ø 6 mm, point central à 12 mm à l’horizontale et 12 mm à la verticale     |
| `finish-edges-upper-outside-edge`   | `finish-edges`, « Choisir une arête »        | la plaque percée de 8 mm, une seule arête marquée, en haut et à l’extérieur, et son milieu à survoler              |
| `plan-plate-top-view`               | `plan-plate`, « Tracer la vue de dessus »    | croquis : rectangle de 60 × 30 mm, origine au coin inférieur gauche, épaisseur de 5 mm notée à côté                |
| `plan-plate-two-centres`            | `plan-plate`, « Placer les deux centres »    | deux cercles de Ø 6 mm, centres à 12 et 48 mm vers la droite et 15 mm vers le haut depuis l’origine                |

La leçon `first-sketch` n’en reçoit pas : l’application y affiche déjà le « Schéma coté » du rectangle de 40 × 25 mm. Dans `through-hole-sketch-inside`, le petit rectangle est décalé vers la gauche, sans être centré : le texte ne fixe que ses cotes et la matière autour.

Textes révisés avec les relectures (titres, ordre et nombre d’étapes inchangés ; les phrases citées par les quiz restent mot pour mot) :

- T1, `export-part` et `validate-plate`, en tête de la première étape : « Cette leçon se fait sur l’ordinateur, sans toucher l’imprimante. Le bouton « Imprimer la plaque » d’OrcaSlicer peut lancer l’impression tout de suite si le logiciel est relié à la machine. Ici, on n’imprime pas : on ne clique pas sur ce bouton. Si une impression démarre quand même, ne touche pas la machine et préviens tout de suite l’adulte : c’est lui qui l’arrête. » (“This lesson happens on the computer, without touching the printer. OrcaSlicer’s Print plate button can start printing straight away if the software is linked to the machine. Here, we do not print: do not click this button. If a print starts anyway, do not touch the machine and tell the adult straight away: they stop it.”), le texte de `3d-printing` ; dans `validate-plate`, « Préparer les livrables », avant la phrase sur l’import : « Importe-le seulement, sans cliquer sur « Imprimer la plaque ». » (“Only import it; do not click Print plate.”) ;
- T2, fin de la dernière étape de chaque leçon : « Avant la leçon suivante, fais une pause loin de l’écran. » (“Before the next lesson, take a break away from the screen.”) ; pour `validate-plate` : « Ton projet est fini : fais une pause loin de l’écran. » (“Your project is done: take a break away from the screen.”) ;
- T3, `export-part`, « Identifier les deux usages », après la phrase sur la Bibliothèque : « Garde le nom plaque.stl : un nom d’atelier, jamais ton prénom. » (“Keep the name plate.stl: a workshop name, never your first name.”) ; `validate-plate`, « Prouver que la pièce se modifie » : « Crée une copie avec Enregistrer sous, nommée plaque-deux-trous-7mm.FCStd, jamais avec ton prénom, et augmente l’épaisseur à 7 mm. » (“Use Save As to make a copy named two-hole-plate-7mm.FCStd, never with your first name, and increase the thickness to 7 mm.”) ;
- T4, `first-sketch`, « Choisir le plan », après « Prépare FreeCAD et une souris. » : « Un adulte installe FreeCAD et reste à côté de toi pendant cette première leçon. » (“An adult installs FreeCAD and stays with you for this first lesson.”) ;
- T5, `first-sketch`, « Donner les dimensions » : « Le symbole vertical, posé sur ce côté, le garde à la verticale. Il ne fixe pas sa longueur. » (“The vertical symbol on that edge keeps it upright. It does not set its length.”), à la place de « Le symbole vertical garde le côté droit. » ;
- T6, `first-sketch`, « Dessiner le rectangle », première phrase : « Quand l’esquisse s’ouvre, FreeCAD passe tout seul dans l’atelier Sketcher. » (“When the sketch opens, FreeCAD switches to the Sketcher workbench by itself.”), suivie de « Choisis Créer un rectangle dans Esquisse → Géométries de l’esquisse. » (“Select Create rectangle under Sketch → Sketcher geometries.”), libellé du menu inchangé ;
- T7, `first-pad`, « Choisir le contour », second paragraphe : « En haut, choisis l’atelier Part Design si besoin. Dans l’arbre, déplie le corps et clique une fois sur le nom de l’esquisse pour la sélectionner. Si elle s’ouvre en édition, clique sur Fermer dans le panneau Tâches. Vérifie que le contour est fermé. » (“Select the Part Design workbench at the top if needed. Expand the body in the tree and click the sketch name once to select it. If it opens for editing, choose Close in the Tasks panel. Check that its outline is closed.”) ;
- T8, `circle-diameter`, « Placer le centre » : « Choisis Cercle par son centre. » à la place de « Choisis le cercle par centre. » ; l’anglais ne change pas ;
- T9, `first-pad`, « Créer la protrusion », après le contrôle du sens : « Si l’épaisseur part du mauvais côté, coche Inverser. » (“If the thickness goes the wrong way, tick Reversed.”).

Aucun quiz n’est touché : chaque citation des douze quiz se retrouve mot pour mot dans le parcours, et `quiz-citations.test.ts` passe.

Point ouvert : la version de FreeCAD visée n’est pas fixée. Depuis la 1.1, plusieurs libellés ont changé (Rectangle, Dimension horizontale et verticale, menu Contraintes, champ Dimension de la protrusion). C’est à trancher par Aurélien ; les libellés du texte restent ceux d’avant.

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
