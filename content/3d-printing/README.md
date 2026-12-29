# Parcours Impression 3D

Trois ateliers dans OrcaSlicer pour lire le tranchage, comparer deux orientations et mesurer l’effet de la hauteur de couche. Les activités se font dans le logiciel. [Wiki officiel d’OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer/wiki)

Chaque leçon donne accès à une plaque d’exercice STL de 40 × 25 × 5 mm. Elle permet de démarrer l’aperçu OrcaSlicer avant d’avoir exporté sa propre pièce depuis FreeCAD.

## Schémas

Six schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` de six étapes. Ils montrent des concepts génériques et cotés : aucun ne reproduit l’interface d’OrcaSlicer (panneaux, icônes ou disposition), et les seuls noms d’outils sont ceux que cite le texte (Échelle, Rotation, Aperçu). Les cotes de la plaque viennent de la plaque d’exercice de 40 × 25 × 5 mm ; aucune hauteur de couche n’est chiffrée, faute de valeur dans le texte. Aucun schéma ne donne la conclusion d’une comparaison.

| Fichier                                  | Leçon, étape                                             | Ce qu’il montre                                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `slice-first-plate-place-the-part`       | `slice-first-plate`, « Placer la pièce »                 | la plaque sur sa plus grande face, cotée 40, 25 et 5 mm, entièrement dans le cadre du plateau ; ce que l’outil Échelle doit afficher |
| `slice-first-plate-slider-down`          | `slice-first-plate`, « Trancher pour observer »          | une pile de couches vue de côté : le curseur vertical descendu en bas isole les premières couches                                    |
| `slice-first-plate-extrusion-and-travel` | `slice-first-plate`, « Suivre une couche »               | une première couche générique : contour et lignes en extrusion, trajets de déplacement en pointillés, renvoi à la légende            |
| `compare-orientation-on-its-edge`        | `compare-orientation`, « Tourner la pièce »              | la plaque à plat tourne de 90° autour d’un axe horizontal et touche le plateau par la tranche, à vérifier en vue 3D                  |
| `compare-layer-height-layer-height`      | `compare-layer-height`, « Choisir les états à comparer » | la hauteur de couche, épaisseur d’un passage, et la hauteur de la première couche, à noter séparément, sans valeur                   |
| `compare-layer-height-record`            | `compare-layer-height`, « Relever les différences »      | un tableau vide, version 1 et version 2, pour noter côte à côte les hauteurs, le nombre de couches et le temps estimé                |

Aucun texte d’étape n’est modifié, et aucun quiz n’est touché.

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine :

```sh
git show 17f7106:content/3d-printing/course.json > data/3d-printing-avant.json
pnpm content:publish content/3d-printing/course.json --revise-from data/3d-printing-avant.json
```

La base `17f7106` a la même empreinte que la version en production (`9763eace…`, calculée par `courseDigest` sur le parcours lu).
