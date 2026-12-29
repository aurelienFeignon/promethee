# Parcours Mesurer, dessiner, imprimer : mon objet sur mesure

Parcours publié (`content/custom-object/`, empreinte de production `97245ba1…`). Révision 2 du 24 décembre 2026 : elle intègre la relecture sécurité (`relecture-securite.md`, brouillon hors du dépôt : B1, B2, C1 à C9, S1 à S5, S7), la relecture pédagogique et la vérification de la fiche d’urgence (`fiche-urgence-verification.md`, brouillon hors du dépôt). Révision du 29 décembre 2026 : douze schémas et les textes T1 à T8 (section « Schémas »), après les relectures sécurité, pédagogie et faits ; elle reste à publier. Slug `custom-object` (la carte des contenus proposait `made-to-measure`).

Quatorze leçons de 10 à 15 minutes. L’enfant choisit un objet réel à lui, le mesure, dessine et cote un support, le teste en papier, le modélise dans FreeCAD, puis l’imprime avec un adulte : d’abord une éprouvette pour régler le jeu, ensuite le support entier. Le parcours ferme la boucle FreeCAD → imprimante CC2 sur un besoin réel.

## Public

- Âge du profil apprenant visé : **10 ans**, confirmé.
- `audience` retenue : `{ "minAge": 10 }`, sans `maxAge`. L’âge minimal est affiché, jamais verrouillé.
- Lecture : phrases courtes, un verbe d’action par étape, termes définis à leur première apparition (pied à coulisse, bec, vernier, diamètre, cote, tolérance, jeu, logement, paroi, gabarit, éprouvette, cavité, congé, purge, support d’impression). En anglais, le logement se dit _recess_ ; _Pocket_ désigne seulement l’outil FreeCAD.

## Prérequis conseillés, sans blocage

Le modèle de contenu ne gère pas de prérequis entre parcours. Le résumé du parcours et la note pour l’adulte de `base-sketch` les citent en toutes lettres :

- parcours `my-first-print` (« Ma première impression ») : trancheur installé, réglages CC2/PLA/plaque PEI texturée, envoi par clé USB ou réseau local, cadre « adulte opérateur, enfant copilote », fiche d’urgence ;
- parcours `freecad` : `first-sketch` (« Créer sa première esquisse »), `first-pad` (« Donner du volume à une esquisse »), `circle-diameter` (« Dessiner un cercle coté »), `through-hole` (« Percer une plaque de part en part »), `locate-hole` (« Placer un trou par ses coordonnées »), `export-part` (« Préparer un STL depuis FreeCAD ») et, pour l’arrondi facultatif, `finish-edges` (« Adoucir une arête »).

Les modules 1 et 2 (mesure, croquis, gabarit) se suivent sans ces prérequis.

## Plan

| Module                      | Leçon                                                  |  Durée | Objectif observable                                                                                             | Liberté                                                         | Preuve                                                           |
| --------------------------- | ------------------------------------------------------ | -----: | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| Mesurer le monde            | `read-a-calliper` — Lire un pied à coulisse            | 15 min | Lire au dixième de mm : pièce de 1 € entre 23,1 et 23,4 mm (23,25 mm selon la BCE) ; fiche d’urgence affichée   | Quatrième objet et grandeur mesurée                             | Mesure dans le carnet                                            |
|                             | `measure-three-times` — Mesurer trois fois             | 15 min | Constater la variation, définir la tolérance, choisir et justifier la valeur gardée                             | Valeur gardée                                                   | Trois valeurs, écart, choix                                      |
|                             | `choose-my-object` — Choisir mon objet                 | 15 min | Écrire un besoin (« Je veux que… ») et mesurer l’objet (longueur = plus grande dimension)                       | Choix du projet                                                 | Cotes, photo facultative de l’objet seul                         |
| Dessiner avant de modéliser | `freehand-sketch` — Croquis à main levée               | 15 min | Deux vues alignées                                                                                              | Forme du support                                                | Croquis                                                          |
|                             | `dimension-the-sketch` — Coter le croquis              | 15 min | Jeu ; logement = objet + 1 mm (+ 2 mm à la règle) ; support = logement + 2 parois ; hauteur = profondeur + fond | Paroi, fond, profondeur (≈ 1/3 de la hauteur de l’objet), style | Cote principale                                                  |
|                             | `paper-test` — Le test papier                          | 15 min | Tracé à 0,5 mm près, fenêtre découpée à 1 mm près ; l’objet passe                                               | Garder ou corriger                                              | Gabarit                                                          |
| Modéliser et imprimer       | `base-sketch` — Esquisse de la base                    | 15 min | Esquisse entièrement contrainte (longueur 47 à l’horizontale, largeur 27 à la verticale), protrusion            | Profondeur, donc hauteur                                        | `support.FCStd`                                                  |
|                             | `dig-the-recess` — Creuser le logement                 | 15 min | Cavité `Dimension` placée par distances, fond conservé                                                          | Profondeur finale (fond ≥ 2 mm)                                 | `support.FCStd`                                                  |
|                             | `finish-and-export` — Finition et export               | 10 min | Relire les esquisses, exporter le STL (binaire si proposé)                                                      | Congé de 1 mm ou non                                            | `support.stl`                                                    |
|                             | `start-test-piece` — Préparer et lancer l’éprouvette   | 15 min | Cadre de 3 mm, tranchage, lancement par l’adulte                                                                | Une éprouvette ou deux (jeu + 0,2 mm par côté) ; prédiction     | Heure, durée, mention de l’adulte                                |
|                             | `measure-test-piece` — Mesurer l’éprouvette et décider | 10 min | Décollage à froid, mesure intérieure, essai par le dessus (patte d’éléphant), décision                          | Garder, augmenter ou diminuer le jeu                            | Températures lues, mesures, décision                             |
|                             | `start-full-print` — Préparer et lancer le support     | 15 min | Corriger la cote, trancher, lancer                                                                              | Couleur du PLA                                                  | Cote utilisée, heure, durée, mention de l’adulte                 |
|                             | `try-my-holder` — Essayer mon support                  | 15 min | Décollage à froid, essai, mesure du logement et de la profondeur                                                | Où le poser, décoration                                         | Mesures, photo facultative, « Ma réalisation » (STL sans prénom) |
|                             | `tell-my-object` — Raconter mon objet                  | 15 min | Fiche d’une page                                                                                                | Ce qu’on changerait, contenu libre                              | Fiche papier                                                     |

Environ 3 h 20 de séances, réparties en 14 séances courtes. Le refroidissement jusqu’à 40 °C sépare le lancement et la mesure : l’éprouvette (quelques minutes à mesurer au tranchage) et le support (durée selon la taille) s’impriment entre deux séances.

Chaque leçon suit la même forme : « Objectif » (avec la note « Pour l’adulte », au vouvoiement), une étape « Sécurité : … », l’activité, « À toi de choisir », « Garder la preuve », puis « Vérifier le résultat », dont la consigne commence par « Résultat attendu. » et finit par une question « Raconte » non notée. `read-a-calliper` commence en plus par l’étape adulte « Pour l’adulte, avant la séance : la fiche d’urgence » (`steps[0]`, avant la séance) et contient l’étape enfant « Où est la fiche ? » juste après « Sécurité ».

Exemple chiffré suivi d’un bout à l’autre : objet de 40,0 mm de long et 20,0 mm de large, jeu de 0,5 mm par côté, logement de 41,0 × 21,0 mm profond de 22 mm, paroi et fond de 3 mm, support de 47,0 × 27,0 × 25 mm ; version ronde : objet Ø 30, logement Ø 31, support Ø 37 mm.

## Matériel et coût

| Matériel                                                                                  | Coût indicatif                                                        | Remarque                                                                                                                      |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Pied à coulisse (numérique ou à vernier)                                                  | 10 à 20 €                                                             | Ordre de grandeur, à revérifier. Le numérique contient une pile bouton. Une règle suffit en repli (jeu porté à 1 mm par côté) |
| Règle, crayon, gomme, papier quadrillé, crayon de couleur                                 | déjà à la maison                                                      |                                                                                                                               |
| Carton fin (boîte de céréales)                                                            | récupération                                                          | Facultatif                                                                                                                    |
| Ciseaux à bouts ronds                                                                     | déjà à la maison                                                      |                                                                                                                               |
| Pièce de 1 €, dé, crayon de bois                                                          | déjà à la maison                                                      | Objets de référence                                                                                                           |
| PLA                                                                                       | quelques grammes pour l’éprouvette, quelques dizaines pour le support | Masse lue au tranchage                                                                                                        |
| Ordinateur avec FreeCAD, trancheur (OrcaSlicer ou ElegooSlicer), Elegoo Centauri Carbon 2 | existants                                                             |                                                                                                                               |
| Carnet d’atelier papier, fiche d’urgence papier                                           | existants                                                             | Ceux de `my-first-print`                                                                                                      |

Coût neuf du parcours : le pied à coulisse, soit 10 à 20 €.

## Sécurité

- **Fiche d’urgence** (B1) : même schéma que `my-first-print` et `3d-printer-start`. La première étape de `read-a-calliper`, « Pour l’adulte, avant la séance : la fiche d’urgence », se lit et se prépare avant la séance et ne compte pas dans sa durée. Si la fiche existe déjà grâce à « Ma première impression » ou « Premiers pas avec l’imprimante 3D », l’adulte vérifie qu’elle est à jour, avec la ligne pile bouton, et affichée. Sinon, il la prépare avec le texte canonique, copié mot pour mot depuis l’étape du même titre de la leçon « Faire connaissance avec l’imprimante » (`hello-printer`, EN « Say hello to the printer »). Pendant la séance, l’étape enfant « Où est la fiche ? » la montre et fait lire seulement les lignes fumée et brûlure. Le résultat attendu de la leçon vérifie qu’elle est affichée.
- **Brûlure** (vérification de la fiche) : eau du robinet, ni glacée ni chaude, pendant 10 minutes, en gardant l’enfant au chaud ; ni glace, ni corps gras, ni dentifrice, cloques non percées ; appeler le 15 sans hésiter, et pendant l’arrosage si la brûlure est étendue. Les anciennes formules « 20 minutes si possible » et « 15 à 25 °C » ont disparu.
- **Pile bouton** (C2, fiche) : celle du pied numérique, couvercle fermé. Si elle est avalée ou peut-être avalée : le 15 immédiatement, même si la pile est usée et même si l’enfant va bien ; ne rien donner à boire ni à manger, ne pas faire vomir, garder l’emballage (texte canonique de la fiche).
- **Imprimante** : cadre « adulte opérateur, enfant copilote » de `my-first-print`, dans `start-test-piece` et `start-full-print`. L’enfant choisit le fichier avec l’adulte et en lit le nom ; seul l’adulte touche l’écran de la machine, de l’icône Fichiers jusqu’au lancement. L’enfant recule et regarde à distance pendant le lancement et toute relance ; il ne touche ni l’écran ni les boutons de la machine, il lit l’écran et dit ce qu’il voit (décision du 26/12/2026). Les trois règles portent leur pourquoi : seuils de 45 °C pour la buse et de 40 °C pour le plateau, le métal brûle dès 51 °C, l’écran lit une sonde. La règle 3 suit la fiche canonique : l’enfant sort de la pièce, l’adulte débranche la prise murale ou la multiprise sans ouvrir la porte de la machine ; si une flamme apparaît ou si la fumée continue, on sort, l’adulte ferme la porte de la pièce sans la verrouiller et on appelle le 18 ; rien n’est relancé pendant la séance (S2). Pas le nez devant pendant 20 minutes, aération, caméra : ne pas coller son visage à la vitre (S1).
- **Relance après incident et départ automatique** (B2) : même conduite dans « Envoyer et lancer » et « Pendant l’impression ». L’adulte arrête depuis l’écran et attend 45/40 °C, puis sort la tôle et retire le plastique hors de la machine. Plastique collé autour de la buse : rien n’est relancé le jour même. Sinon : tôle propre face texturée à plat, cases d’envoi décochées, nouvelle vérification (tôle, porte, mains, adulte devant).
- **Décollage** (C4, C5) : `measure-test-piece` et `try-my-holder` commencent par « Sécurité : attendre le froid ». L’enfant lit l’écran et l’adulte ouvre. Les bords non ébavurés peuvent couper : l’enfant montre les bavures à l’adulte, qui les retire avec des lunettes de protection ; l’enfant en porte aussi s’il est à côté, sinon il garde son visage à distance. On aère à la fin, et on ne plie jamais la tôle trop fort ; si l’objet résiste encore, on le laisse sur la tôle et on demande à l’adulte, sans grattoir ni outil.
- **Changement de filament** (S3) : geste de l’adulte, avec la leçon « Charger et décharger le PLA » du parcours « Premiers pas avec l’imprimante 3D — Centauri Carbon 2 ». L’enfant regarde de loin, et la porte reste fermée pendant la purge.
- **Pied à coulisse** : becs pointus et jauge, refermé avant d’être posé ; les becs fermés peuvent encore piquer, on le pose à plat sur la table ou dans sa boîte. On ne mesure ni le corps, ni une prise, ni une machine chaude ou en mouvement.
- **Ciseaux** (C3) : bouts ronds ; pour les passer, on les ferme, on tient les lames fermées dans sa main et on présente les anneaux. Pas de cutter.
- **Choix de l’objet** (C1, S5) : à sa hauteur, sans grimper. Exclus : objet branché, téléphone en charge, pile, aimant, objet coupant ou chaud, médicament, produit ménager. Pas de contact alimentaire, pas d’eau. La télécommande a été remplacée par un coquillage ou un caillou.
- **Petites pièces** : pièce, dé, éprouvette et chutes hors de portée des moins de 3 ans.
- **Écran** : posture et pause dans toutes les leçons FreeCAD, y compris les étapes FreeCAD des leçons d’impression (S7).
- **Vie privée** (C7, C9) : fichiers sans prénom. Le FCStd reste sur l’ordinateur, seul le STL peut aller dans la bibliothèque. Photos facultatives sans visage, sans prénom ni élément de la chambre, gardées sur l’appareil de l’adulte.
- **Pas de mécanique addictive** : ni points, ni séries, ni compte à rebours, ni comparaison. Le premier essai raté est normal. Les mots « sûr » et « safe » sont absents.

### Précautions à confirmer

- **Asthme** (C6) : par précaution, avis du médecin avant d’imprimer, puis l’enfant reste dans une autre pièce pendant l’impression et l’aération. C’est écrit dans la note pour l’adulte de `start-test-piece` et `start-full-print`, et non sur la fiche d’urgence. La vérification ne trouve pas de recommandation officielle propre aux asthmatiques (INRS et American Lung Association seulement).
- **Nickel** (S4) : la pièce de 1 € contient du nickel ; un enfant allergique laisse l’adulte la manipuler ou mesure un autre objet. La teneur et le risque au simple contact restent à sourcer.

## Contrôles faits

Révision du 29/12/2026, avec `promethee-pn` depuis la racine : `pnpm content:check-figures content/custom-object/course.json` (schéma, parité FR/EN, validation de chaque SVG), `prettier --check content/custom-object`, et `vitest run` sur `apps/api/src/modules/circuit`, `templates`, `curriculum` et `print` (dont `content-sources.test.ts`, `quiz-citations.test.ts` et `print/sheet.test.ts`), tous passés. Les schémas sont rendus dans Chromium à 360 et 720 px, en français et en anglais, et relus sur capture.

Avant la première publication : script Python (`check_course.py`) sur les limites de `courseSourceSchema`, la parité FR/EN des étapes et des nombres, la forme des leçons, la fiche d’urgence en `steps[0]` et l’absence des formules écartées (« 50 °C », ancienne conduite brûlure, « sûr »/« safe », vocabulaire de pression, _pocket_ pour le logement, adulte tutoyé, télécommande).

## Points à vérifier

1. **Origine de l’esquisse sur la face du dessus** (`dig-the-recess`) : coin inférieur gauche d’un bloc rectangulaire (affirmé par le parcours FreeCAD) ; **centre d’une face ronde, à tester sur la version installée**. La leçon prévoit un repli : fermer, supprimer l’esquisse, appeler l’adulte.
2. **Raccourcis et libellés FreeCAD** (G puis R, L, I ; `Cavité`, `Dimension`, `À travers tout`, `Congé`, option binaire de l’export STL) : repris du parcours FreeCAD, à vérifier sur la version installée.
3. **Jeu de départ de 0,5 mm par côté et réglage de 0,2 mm par côté** : choix de l’atelier, prudents et compatibles avec Prusa, qui conseille au moins 0,3 mm pour des pièces mobiles ; il n’existe pas de valeur Elegoo. Le 1 mm par côté en mesure à la règle n’est pas sourcé. « Courbe dans l’autre sens », au décollage, est une pratique de l’atelier, pas une consigne d’Elegoo.
4. **Durées réelles** : celle de l’éprouvette (une ou deux) et du support, à relever au premier tranchage. Les leçons de lancement sont estimées à 15 minutes avec une première couche observée ; à vérifier en séance.
5. **Patte d’éléphant** : la première couche écrasée est un phénomène courant en impression par dépôt de fil, non sourcé ici.
6. **Contact alimentaire et étanchéité** : bonnes pratiques courantes, non sourcées.
7. **Bouton de mise à zéro** « ZERO ou ORIGIN » : selon les modèles. **Vernier au 1/20** : la phrase « prends le numéro juste avant » couvre ce cas ; le schéma montre un vernier simplifié au 1/10, celui de l’exemple.
8. **Limite de 8 cm à la base** : choix pédagogique (volume de la machine : 256 × 256 × 256 mm).
9. **Fiche d’urgence** : toujours à faire relire par un professionnel de santé. La ligne pile bouton figure déjà dans la fiche canonique de `my-first-print`. La durée de la brûlure (« au moins 10 minutes » proposé par la relecture) est commune à trois parcours : notée pour Aurélien, en attente de la relecture santé.
10. **Schéma v2** (revérifié le 29/12/2026 dans `packages/contracts`) : les champs `mode`, `adultNotes`, `reflect`, prérequis et preuves typées n’existent toujours pas pour les étapes d’un parcours. Les étapes « Envoyer et lancer » et « Sortir… » sont à annoter en `adult-does` ou `adult-near` lors de la migration.

## Schémas

Douze schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` de treize étapes (le schéma du froid sert à deux leçons). Ils reprennent les conventions de `my-first-print` (jauges de température, décollage en courbant) ; le pied à coulisse est générique, sans marque, et aucun ne reproduit l’interface de FreeCAD, du trancheur ou de la machine.

| Fichier                                            | Leçon, étape                                                  | Ce qu’il montre                                                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read-a-calliper-hold-by-the-ruler`                | `read-a-calliper`, « Sécurité : les becs pointus et la pile » | outil tenu par la règle, petits becs pointus, tige de la jauge qui sort ; becs fermés avant de le poser, pointes qui se rejoignent et piquent encore     |
| `read-a-calliper-vernier-example`                  | `read-a-calliper`, « Lire une mesure »                        | l’exemple du texte sur un vernier simplifié au 1/10 : 23 mm sur la grande règle et le trait 2 aligné, 23,2 mm                                            |
| `dimension-the-sketch-clearance-each-side`         | `dimension-the-sketch`, « Le jeu »                            | vue de dessus : 0,5 mm de jeu de chaque côté, logement = objet + 1 mm ; à la règle, 1 mm de chaque côté ; écarts agrandis                                |
| `dimension-the-sketch-holder-example`              | `dimension-the-sketch`, « Calculer le support »               | l’exemple coté : vue de face en haut (25, 22 et 3 mm), vue de dessus en dessous (47,0 × 27,0, 41,0 × 21,0, paroi 3 mm)                                   |
| `paper-test-scissors`                              | `paper-test`, « Sécurité : les ciseaux »                      | bouts ronds ; l’autre main, pouce replié, à côté de la ligne, pas devant ; ciseaux passés fermés, lames dans la main, anneaux présentés                  |
| `dig-the-recess-place-the-rectangle`               | `dig-the-recess`, « Si ton logement est rectangulaire »       | axes croisés au coin du bloc ; logement de 41 × 21 mm, coin en bas à gauche à 3 mm et 3 mm                                                               |
| `start-test-piece-flat-frame`                      | `start-test-piece`, « Créer l’éprouvette »                    | le support devient un cadre plat de 3 mm, troué de part en part (protrusion 3 mm, cavité À travers tout)                                                 |
| `measure-test-piece-wait-for-the-cold`             | `measure-test-piece`, « Sécurité : attendre le froid »        | jauges : 45 °C ou plus, on attend ; 40 °C ou plus, on attend ; l’adulte ouvre la porte                                                                   |
| `measure-test-piece-bend-the-sheet`                | `measure-test-piece`, « Sortir l’éprouvette »                 | porte ouverte par l’adulte, tôle sur la table ; courber doucement, dans l’autre sens si elle résiste, puis la laisser et demander à l’adulte, sans outil |
| `measure-test-piece-three-cases`                   | `measure-test-piece`, « À toi de choisir »                    | les trois cas du texte, repérés par =, + et − (garder, augmenter de 0,2 mm par côté, diminuer), sans choisir pour l’enfant                               |
| `measure-test-piece-wait-for-the-cold` (réutilisé) | `try-my-holder`, « Sécurité : attendre le froid »             | même schéma et même alt : le texte de l’étape est identique, caractère pour caractère, à celui de `measure-test-piece`                                   |
| `try-my-holder-bend-the-sheet`                     | `try-my-holder`, « Sortir le support »                        | même conduite de décollage, pour le support                                                                                                              |
| `try-my-holder-depth-gauge`                        | `try-my-holder`, « Essayer et mesurer »                       | outil tenu droit par la règle, bout de la règle sur le bord, tige dans son axe descendue jusqu’au fond, logement vide                                    |

Textes révisés avec les schémas (titres, ordre et nombre d’étapes inchangés) :

- T1, `measure-test-piece`, « Sortir l’éprouvette » : « Si elle résiste, courbe dans l’autre sens plutôt que de forcer. Si elle résiste encore, laisse-la sur la tôle et demande à l’adulte. Tu ne prends ni grattoir ni outil. » (« S’il » devient « Si elle », l’éprouvette ; EN : ajout de “If it is still stuck, leave it on the sheet and ask the adult. Do not use a scraper or any tool.”), comme dans `my-first-print` ;
- T2, `try-my-holder`, « Sortir le support » : ajout de « S’il résiste encore, laisse-le sur la tôle et demande à l’adulte. Tu ne prends ni grattoir ni outil. » (même phrase anglaise) ;
- T3, `read-a-calliper`, « Sécurité : les becs pointus et la pile » : « Avant de le poser, tu refermes les becs : la tige rentre et les deux pointes se rejoignent. Elles peuvent encore piquer : tu le poses à plat sur la table ou dans sa boîte. » (“Before putting it down, close the jaws: the rod slides back in and the two points come together. They can still prick: lay it flat on the table or in its case.”) ; pile : « son couvercle reste fermé, et l’outil se range hors de portée des petits », puis, après la phrase citée par le quiz et gardée mot pour mot (« …même si la pile est usée. »), « On appelle aussi si l’enfant semble bien aller. On ne lui donne rien à boire ni à manger, on ne le fait pas vomir, et on garde l’emballage de la pile. » (EN : “its cover stays closed, and the tool is stored out of reach of little ones”, puis “Call even if the child seems fine. Give nothing to drink or eat, do not make them vomit, and keep the battery packaging.”) ;
- T4, `try-my-holder`, « Essayer et mesurer » : mesure de l’intérieur, puis de la profondeur, puis « Note les cotes réelles à côté des cotes prévues. », puis « Pose ensuite ton objet dans le logement, sans forcer. » (“Then put your object in the recess, without forcing.”) ; les deux phrases citées par le quiz ne changent pas ;
- T5, `read-a-calliper`, « Lire une mesure » : « Sur certains pieds, des petits traits sans numéro se trouvent entre deux numéros : si c’est l’un d’eux qui est aligné, prends le numéro juste avant. » (“On some callipers, small lines without a number sit between two numbers: if one of them lines up, take the number just before.”) ; « Son numéro donne les dixièmes. », cité par le quiz, ne change pas ;
- T6, `freehand-sketch`, « Aligner les vues » : « Dessine la vue de face en haut et la vue de dessus juste en dessous, alignées : … » (“Draw the front view at the top and the top view just below it, lined up: …”) ;
- T7, `measure-three-times`, « Sécurité : becs fermés avant de poser » : la formule de T3, mot pour mot, remplace l’ancienne ;
- T8, `tell-my-object`, « Sécurité : ranger l’atelier » : « ses becs refermés se rejoignent mais peuvent encore piquer » remplace « ses becs pointus piquent » (“its closed jaws come together but can still prick” remplace “its pointed jaws prick”).

Quiz touché : `measure-three-times`, question 1 (bonne réponse inchangée, c). Le choix c devient « Je referme les becs : la tige rentre et les deux pointes se rejoignent. » (“I close the jaws: the rod slides back in and the two points come together.”) ; l’explication cite T7 et ajoute « fermé, il pique encore, d’où la pose à plat » (“closed, it can still prick, hence laying it flat”). Les autres quiz ne citent aucune phrase modifiée : `quiz-citations.test.ts` passe.

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine :

```sh
git show 17f7106:content/custom-object/course.json > data/custom-object-avant.json
pnpm content:publish content/custom-object/course.json --revise-from data/custom-object-avant.json
pnpm content:publish-quiz custom-object content/custom-object/quizzes/measure-three-times.json --revise
```

La base `17f7106` a la même empreinte que la version en production (`97245ba1…`, calculée par `courseDigest` sur le parcours lu).

## Sources

Internes : carte des contenus maker (section 4.4), synthèse pédagogique, vérification de sécurité, `fiche-urgence-verification.md` et `relecture-securite.md` (brouillons, hors du dépôt) ; parcours `content/my-first-print` et `content/freecad`.

Externes :

- [BCE, pièces en euros](https://www.ecb.europa.eu/euro/coins/common/html/index.en.html) : pièce de 1 €, 23,25 mm de diamètre et 2,33 mm d’épaisseur.
- [Wikipédia, Pied à coulisse](https://fr.wikipedia.org/wiki/Pied_%C3%A0_coulisse) et [Vernier (mesure)](<https://fr.wikipedia.org/wiki/Vernier_(mesure)>) : parties de l’outil, lecture au 1/10.
- [Prusa, Modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135) : tolérance entre pièces, au moins 0,3 mm pour des pièces mobiles, précision d’au moins 0,2 mm.
- [FreeCAD, PartDesign Pocket](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/PartDesign_Pocket.md) : types `Dimension` et `Through all`.
- Premiers secours (via `fiche-urgence-verification.md`) : [Croix-Rouge, brûlure](https://www.croix-rouge.fr/les-gestes-de-premiers-secours/que-faire-en-cas-de-brulure), [sante.fr, brûlure](https://www.sante.fr/brulure), [HAS, pile bouton](https://has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton), [ministère de la Santé, piles bouton](https://sante.gouv.fr/piles-bouton-prevention-des-risques-dingestion-par-les-jeunes-enfants), [American Lung Association, imprimantes 3D](https://www.lung.org/clean-air/indoor-air/indoor-air-pollutants/3d-printers).
- Sécurité de l’imprimante : mêmes sources que `content/my-first-print/README.md` (Guide CENELEC 29 / ISO 13732-1, UL Chemical Insights, INRS, manuels Elegoo CC2).
