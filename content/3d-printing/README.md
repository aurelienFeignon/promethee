# Parcours Impression 3D

Trois ateliers dans OrcaSlicer pour lire le tranchage, comparer deux orientations et mesurer l’effet de la hauteur de couche. Les activités se font dans le logiciel. [Wiki officiel d’OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer/wiki)

Chaque leçon donne accès à une plaque d’exercice STL de 40 × 25 × 5 mm. Elle permet de démarrer l’aperçu OrcaSlicer avant d’avoir exporté sa propre pièce depuis FreeCAD.

## Schémas

Six schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` de six étapes. Ils montrent des concepts génériques et cotés : aucun ne reproduit l’interface d’OrcaSlicer (panneaux, icônes ou disposition). Les noms de l’interface sont ceux que cite le texte, dans la traduction française officielle d’OrcaSlicer v2.5.4, la version visée par `my-first-print` : Redimensionner, Pivoter, Découper la plaque, Traitement, Hauteur de couche, Hauteur de couche initiale, Déplacement (en anglais : Scale, Rotate, Slice plate, Travel). Dans le schéma des trajets, « extrusion » en trait plein est un concept du schéma, pas une entrée de la légende. Les cotes de la plaque viennent de la plaque d’exercice de 40 × 25 × 5 mm ; aucune hauteur de couche n’est chiffrée, faute de valeur dans le texte. Aucun schéma ne donne la conclusion d’une comparaison.

| Fichier                                  | Leçon, étape                                             | Ce qu’il montre                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `slice-first-plate-place-the-part`       | `slice-first-plate`, « Placer la pièce »                 | la plaque sur sa plus grande face, cotée 40, 25 et 5 mm, entièrement dans le cadre du plateau ; ce que Redimensionner doit afficher          |
| `slice-first-plate-slider-down`          | `slice-first-plate`, « Trancher pour observer »          | une pile de couches vue de côté et le curseur vertical à deux poignées : la poignée du haut descendue, seules les premières couches restent  |
| `slice-first-plate-extrusion-and-travel` | `slice-first-plate`, « Suivre une couche »               | un exemple de première couche : contour et lignes en trait plein (extrusion), déplacements en pointillés, à afficher en cochant Déplacement  |
| `compare-orientation-on-its-edge`        | `compare-orientation`, « Tourner la pièce »              | la plaque à plat pivote de 90° autour d’un axe horizontal qui suit sa longueur et touche le plateau par la tranche, à vérifier en vue 3D     |
| `compare-layer-height-layer-height`      | `compare-layer-height`, « Choisir les états à comparer » | la hauteur de couche, épaisseur d’un passage, et la Hauteur de couche initiale de la 1re couche, à noter séparément, sans valeur             |
| `compare-layer-height-record`            | `compare-layer-height`, « Relever les différences »      | un tableau vide, 1re hauteur et 2e hauteur plus fine, pour noter côte à côte Hauteur de couche, Hauteur de couche initiale, couches et temps |

Textes révisés avec les relectures (titres, ordre et nombre d’étapes inchangés ; les phrases citées par les quiz restent mot pour mot) :

- T1, première étape de chaque leçon, en tête : « Cette leçon se fait sur l’ordinateur, sans toucher l’imprimante. Le bouton « Imprimer la plaque » d’OrcaSlicer peut lancer l’impression tout de suite si le logiciel est relié à la machine. Ici, on n’imprime pas : on ne clique pas sur ce bouton. Si une impression démarre quand même, ne touche pas la machine et préviens tout de suite l’adulte : c’est lui qui l’arrête. » (“This lesson happens on the computer, without touching the printer. OrcaSlicer’s Print plate button can start printing straight away if the software is linked to the machine. Here, we do not print: do not click this button. If a print starts anyway, do not touch the machine and tell the adult straight away: they stop it.”) ;
- T2, libellés français d’OrcaSlicer : « l’outil Échelle » devient « l’outil Redimensionner » ; « Rotation » devient « Pivoter » ; « Lance le tranchage du plateau et ouvre Aperçu. » devient « Découpe la plaque et ouvre Aperçu. » et « Clique sur Trancher le plateau. » devient « Clique sur Découper la plaque. » ; « Note séparément la hauteur de la première couche. » devient « Note séparément la Hauteur de couche initiale, celle de la première couche. » ; « dans les réglages du processus » devient « dans Traitement ». L’anglais garde Scale, Rotate et Slice plate ;
- T3, `slice-first-plate`, « Suivre une couche », après la phrase citée sur la légende : « Dans la légende, coche Déplacement sous Options pour afficher les trajets sans matière : ils sont masqués au départ. » (“In the legend, tick Travel under Options to show the paths without material: they are hidden at first.”) ;
- T4, « Trancher pour observer » : « descends la poignée du haut du curseur vertical pour isoler les premières couches » (“move the top handle of the vertical slider down to isolate the first few layers”) ;
- T5, `compare-orientation`, « Tourner la pièce » : « autour d’un axe horizontal qui suit sa longueur » (“about a horizontal axis along its length”) ; en anglais, “touches the build plate on its edge” ;
- T6, `compare-layer-height`, « Essayer une couche plus fine » : « Choisis une seconde hauteur de couche, plus fine que la première et compatible avec le même profil. » (“Choose a second layer height, finer than the first one and compatible with the same profile.”) ; « Si le changement déclenche un avertissement, reprends plutôt la hauteur d’un autre préréglage de Traitement de la même imprimante, et tape-la dans Hauteur de couche. » (“If a warning appears, use instead the height of another process preset for the same printer, and type it in Layer height.”) ;
- T7, « Faire une prédiction » : « Vérifie ta prédiction : dans une copie du plateau, mets la pièce à 200 % avec Redimensionner, puis découpe à nouveau. » (“Check your prediction: in a copy of the plate, set the part to 200% with Scale, then slice again.”) ; devant les deux phrases citées par le quiz : « Une pièce deux fois plus haute demande à peu près deux fois plus de couches. » (“A part twice as tall needs about twice as many layers.”) ;
- T8, « Relever les différences » : « Le nombre de couches s’affiche sur la poignée du haut du curseur vertical, quand elle est tout en haut. Note les valeurs des deux versions côte à côte sur une feuille, comme dans le tableau. » (“The layer count shows on the top handle of the vertical slider, when it is at the very top. Write the values for both versions side by side on paper, as in the table.”), à la place de « Note les deux paires de valeurs côte à côte. » ;
- T9, fin de la dernière étape de chaque leçon, après le résultat attendu : « Avant la leçon suivante, fais une pause loin de l’écran. » (“Before the next lesson, take a break away from the screen.”) ; pour la dernière leçon : « Ton atelier est fini : fais une pause loin de l’écran. » (“Your workshop is done: take a break away from the screen.”) ;
- T10, `compare-orientation`, « Garder une référence » : « Donne à tes copies un nom d’atelier, comme À plat ou Sur la tranche, jamais ton prénom. » (“Give your copies a workshop name, such as Flat or On its edge, never your first name.”).

Aucun quiz n’est touché : chaque citation des trois quiz se retrouve mot pour mot dans le parcours, et `quiz-citations.test.ts` passe.

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine. Comme le dit le `README.md` racine, un APK construit avant les figures refuse toute leçon qui en porte une : publier seulement quand le nouvel APK est installé sur les téléphones de la famille.

```sh
git show 17f7106:content/3d-printing/course.json > data/3d-printing-avant.json
pnpm content:publish content/3d-printing/course.json --revise-from data/3d-printing-avant.json
```

La base `17f7106` a la même empreinte que la version en production (`9763eace…`, calculée par `courseDigest` sur le parcours lu).
