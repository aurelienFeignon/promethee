# Mon bras robot (`robot-arm`)

Statut : **brouillon v5, non publié.**

- v2 : relectures appliquées (`robot-arm/relecture-securite.md`, `robot-arm/relecture-pedagogie.md`, arbitrage `robot-arm/arbitrage-v2.md`).
- v3 : contre-relectures appliquées (`robot-arm/contre-relecture-securite.md`, `robot-arm/contre-relecture-pedagogie.md`, arbitrage `robot-arm/arbitrage-v3.md`), sans nouveau découpage.
- v4 : durées (`robot-arm/arbitrage-v4.md`) : quatre corrections de durée, et la leçon 20 découpée en deux (21 leçons).
- v5 : vérifications finales (`robot-arm/verif-securite-v4.md`, `robot-arm/verif-pedagogie-v4.md`, arbitrage `robot-arm/arbitrage-v5.md`), sans nouveau découpage : 21 leçons. Puis les deux corrections de durée acceptées (leçons 14 et 21).
- v5 : contrôle ciblé appliqué (`robot-arm/verif-securite-v5.md`, AC-1 à AC-3 et S-a à S-d), puis les deux réductions de durée acceptées (leçons 14 et 21).

Avant toute publication, il attend encore : une relecture des changements v4 → v5, `fact-checker`, la relecture par un professionnel de santé (section « Relectures santé à faire »), les essais sur le matériel réel et le GO d’Aurélien. Aucune leçon ne dépasse 17,5 minutes estimées (voir « Durée estimée »).

L’enfant construit un petit bras robot à quatre articulations (base, épaule, coude, pince), imprimé en PLA par l’adulte. Il monte lui-même les servos, hors tension, puis il programme le bras dans MakeCode et le pilote avec les boutons A, B et le logo de la micro:bit, pour attraper un objet léger et le poser ailleurs. La carte Kitronik 5693 et 4 piles AA sont la seule source. La sécurité vient de l’organisation de la table et de la conception du programme, pas des avertissements : aucun ordre au démarrage, une seule articulation à la fois, un degré par pas, des bornes mesurées, les mains et la tête hors du cercle sur ON, et l’interrupteur comme seul arrêt. Le texte répète que la limite du programme protège le servo, pas les doigts.

Source de vérité : `~/.cache/promethee-autonome/robot-arm-etude.md`, `robot-arm/robot-arm-verification.md` quand elle la corrige, puis les arbitrages v2, v3, v4 et v5.

Vocabulaire (CP 1) : en français, « axe » ne désigne que la petite tige du servo. Pour la variable `axis`, le texte dit « articulation » ou « numéro ». L’anglais garde « shaft » pour la tige ; « joint » ou « number » remplacent « axis » là où le français a changé.

## Public

- `audience` : `{"minAge": 11}`, sans `maxAge` (décision 6A, inchangée).
- **Âge du profil : non confirmé.** Le brief donne « 10 ou 11 ans » ; la décision 6 du 31/12 écrit « minAge 11 (enfant de 10 ans) ». Avec `minAge` 11, `audienceIncludes` est faux pour un enfant de 10 ans : le parcours ne lui sera pas proposé. Il faut vérifier la valeur `age` de `GET /api/v1/me` pour le compte de l’enfant. Passer à `minAge` 10 (option 6B, ADR 0003) est une décision d’Aurélien. Après publication, un changement d’`audience` passe par `--revise-from`.
- Lecture : phrases courtes, une action par phrase, consignes de sécurité en lignes à puces. Termes définis à leur première apparition : articulation, servo, axe, palonnier, pignons (leçon 1) ; bornier (2) ; angle, extension (3) ; variable, cible, position, pause et ms (4) ; « sinon si » (5) ; borne, pas (6) ; logo, axis (7) ; awake (9) ; cran (11) ; point de pincement, biellette (12) ; zone de portée, zone de chute, rayon, rallonge (13) ; butée, marge (15). Les identifiants anglais sont traduits ainsi : « baseTarget (en anglais, « cible de la base ») ».

## Prérequis

- Conseillé : « micro:bit : ma veilleuse » (MakeCode, envoi d’un programme, simulateur). Le texte n’en dépend plus : l’envoi se fait « avec Télécharger ».
- Utile mais non exigé : « Mon coffre secret à code ».
- Pour l’adulte : le cadre et la fiche d’urgence de « Ma première impression ».

## Plan

21 leçons en 4 modules, une nouveauté par leçon.

|  N° | Module                 | Leçon                      | Titre FR                      | Nouveauté                             | Choix de l’enfant                              | État de la carte             |
| --: | ---------------------- | -------------------------- | ----------------------------- | ------------------------------------- | ---------------------------------------------- | ---------------------------- |
|   1 | `my-arm-and-its-board` | `meet-my-arm`              | Découvrir mon bras robot      | Une articulation, un servo            | Nom du bras (jamais un prénom réel)            | Sans tension                 |
|   2 |                        | `power-the-robotics-board` | Allumer la carte du bras      | La carte, seule source                | Icône d’allumage                               | Piles, sans servo            |
|   3 | `servo-on-the-table`   | `first-angle`              | Mon premier angle             | L’angle                               | Angle A (40 ou 60), angle B (120 ou 140)       | Piles, servo nu              |
|   4 |                        | `chase-the-target`         | Le servo court après la cible | Cible et position, 1° par tour        | Pause : 20, 30 ou 40 ms                        | Piles, servo nu              |
|   5 |                        | `both-ways`                | Dans les deux sens            | « sinon si »                          | Prédiction, vérifiée sur le servo              | Piles, servo nu              |
|   6 |                        | `one-limit`                | Une seule limite              | « limiter » à un seul endroit         | Pas : 5 ou 10°                                 | Simulateur seul              |
|   7 |                        | `prepare-the-shoulder`     | Préparer l’épaule et le logo  | Le logo choisit l’articulation        | Numéro de départ : 1 ou 2                      | Simulateur seul              |
|   8 |                        | `two-axes`                 | Deux servos, un logo          | Un seul servo bouge à la fois         | Pas de l’épaule                                | Piles, deux servos nus       |
|   9 |                        | `wake-up`                  | Réveiller mon programme       | Le réveil par A + B                   | Pause du réveil : 500 ou 1000 ms               | Simulateur seul              |
|  10 |                        | `centre-the-servos`        | Mettre mes servos au milieu   | Milieu marqué avant montage           | Couleurs des étiquettes                        | Piles, deux servos à la fois |
|  11 | `build-my-arm`         | `build-base-and-arm`       | Monter la base et le bras     | Palonnier au cran, sans tourner l’axe | Décor du socle                                 | Sans piles                   |
|  12 |                        | `build-the-gripper`        | Monter la pince               | Points de pincement, boucles de fil   | Objet de jeu, drapeaux des câbles              | Sans piles                   |
|  13 |                        | `my-arm-zone`              | Tracer la zone du bras        | Zone de portée, zone de chute         | Côté de commande et ruban, où poser l’objet    | Sans piles                   |
|  14 | `my-arm-moves`         | `wire-my-arm`              | Câbler mon bras               | Une prise par articulation            | —                                              | Piles, bras monté            |
|  15 |                        | `find-my-limits`           | Mesurer mes butées            | La butée mesurée (base)               | Marge, une pour la base, l’épaule et le coude  | Piles                        |
|  16 |                        | `my-shoulder-limits`       | Les butées de l’épaule        | Le côté de chute                      | Borne de repos de la base                      | Piles                        |
|  17 |                        | `elbow-and-my-bounds`      | Le coude et mes bornes        | Bornes mesurées dans le programme     | —                                              | Piles                        |
|  18 |                        | `gripper-and-my-object`    | La pince et mon objet         | Serrer juste assez                    | —                                              | Piles                        |
|  19 |                        | `my-rest-pose`             | Ma pose de repos              | La pose de repos et le rituel de fin  | —                                              | Piles                        |
|  20 |                        | `first-grab`               | Ma première prise             | Attraper et reposer l’objet           | Le plan : d’abord la base, ou d’abord l’épaule | Piles                        |
|  21 |                        | `my-challenge`             | Mon défi                      | Le défi, sans score ni chrono         | Le défi, ou un défi inventé                    | Piles                        |

### Objectifs observables

1. `meet-my-arm` : nommer les quatre articulations et leur servo, dire que l’interrupteur est l’arrêt, lire les règles avec l’adulte, choisir un nom.
2. `power-the-robotics-board` : envoyer une icône, micro:bit sortie de la carte ; repérer SV1 à SV8 et la prise d’alimentation ; poser les piles sur OFF ; allumer sans servo.
3. `first-angle` : ajouter l’extension, envoyer un servo nu à deux angles choisis, constater qu’aucun ordre ne part au démarrage.
4. `chase-the-target` : créer `baseTarget` et `basePos`, faire avancer le servo d’un degré par tour vers la cible de B, choisir la vitesse.
5. `both-ways` : donner une cible à A, prédire puis vérifier sur le servo ce que fait A, ajouter le « sinon si », voir le servo aller dans les deux sens.
6. `one-limit` : poser « limiter … entre 20 et 160 » en haut de « toujours », le vérifier au simulateur (160 puis 20), créer les variables de l’épaule et sa ligne « limiter ».
7. `prepare-the-shoulder` : donner à l’épaule ses deux branches, faire changer le numéro par le logo (1 ou 2, chacun son tour).
8. `two-axes` : faire commander par A et B le servo de l’articulation choisie, vérifier qu’un seul servo bouge.
9. `wake-up` : écrire le réveil et les trois « si awake », le vérifier au simulateur.
10. `centre-the-servos` : voir que rien ne bouge avant A + B, mettre au milieu et marquer les quatre servos du bras.
11. `build-base-and-arm` : monter trois MG90S, palonnier au cran le plus proche sans tourner l’axe, vis comptées.
12. `build-the-gripper` : monter le SG90 de la pince, repérer et marquer les points de pincement, choisir un objet permis, coller un drapeau sur chaque câble, laisser une petite boucle de fil à chaque articulation.
13. `my-arm-zone` : tracer le cercle (bras tendu + au moins 5 cm), choisir où poser l’objet hors de la zone de chute, poser carte et interrupteur dehors, dire les trois gestes, dessiner le schéma sans tension.
14. `wire-my-arm` : relire le programme à quatre articulations (4 points), brancher chaque servo sur la rallonge qui porte le drapeau de sa couleur, déjà branchée par l’adulte, relire le sens et les boucles, attendre hors du cercle que l’adulte remette les piles, faire le premier réveil.
15. `find-my-limits` : choisir une marge pour trois articulations, mesurer les deux butées de la base, de 5 en 5, depuis le bord du cercle (160 ou 20 s’il n’y a pas de contact) ; calculer ses bornes.
16. `my-shoulder-limits` : choisir la borne de repos de la base et noter son bouton, mesurer l’épaule, entourer la butée du côté de chute, calculer ses bornes, noter la borne de repos et son bouton.
17. `elbow-and-my-bounds` : mesurer le coude, calculer ses bornes et noter son bouton de repos, écrire les six bornes dans le programme et les relire avec l’adulte, qui l’envoie après la séance.
18. `gripper-and-my-object` : mesurer « ouverte » et « fermée » de loin, en faire les bornes de la pince, relues avec l’adulte.
19. `my-rest-pose` : lire dans le carnet la pose de repos et ses boutons, faire le rituel de fin, mettre la pose dans « au démarrage » après relecture des huit nombres.
20. `first-grab` : suivre son plan, attraper l’objet une fois et le reposer, reprendre après une chute, réagir à un saut au réveil, finir par le rituel.
21. `my-challenge` : essayer son défi sans score ni chrono, avec des objets permis, dire soi-même s’il est réussi, finir par le rituel quand l’adulte annonce la fin.

## Durée estimée

Méthode de la v3, recomptée en v5 avec les valeurs de `robot-arm/verif-pedagogie-v4.md` : relecture pédagogique (P B2), en estimation haute, avec les gestes réalistes de l’arbitrage v3 (point 6) :

- **mots lus ÷ 100** : titre et résumé de la leçon, titres et consignes de toutes les étapes, lignes de blocs comprises. Les étapes « Pour l’adulte, avant la séance » ne comptent pas ;
- **blocs** : 3 unités par minute. Un bloc tiré d’une catégorie, une duplication ou un « + » cliqué deux fois valent 1 unité ; une variable glissée dans une case, un bloc déplacé ou supprimé valent 0,5 ; un menu ou un nombre changé valent 0,25 ;
- **variables** : 0,25 minute par variable créée ;
- **choix** : 0,5 minute par étape « À toi de choisir », note dans le carnet comprise ;
- **gestes réels** :
  - 1,5 minute par envoi, 0,5 par vérification au simulateur, 1 pour « Raconte », 1 par réveil du bras ;
  - 3,5 par articulation mesurée, 2,5 pour la pince ;
  - 3 pour le câblage de la leçon 14, où l’adulte a branché les rallonges sur la carte et posé les drapeaux (v5) ;
  - 2,5 pour la première prise (leçon 20), 2,5 pour un essai du défi (leçon 21, v5) ;
  - 2 pour le rituel de fin ;
  - 3,5 par tour de deux servos dans la leçon 10 ;
  - 1,5 pour repérer la carte (leçon 2) et pour ajouter l’extension (leçon 3) ;
  - 0,25 pour deux nombres relus avec l’adulte (v5) : 0,25 pour les deux angles de la pince, 0,75 pour les six bornes de la leçon 17, 1 pour les huit nombres de la pose ;
  - et les gestes propres à la leçon ;
- **lavage des mains** : 0,5 minute dans chaque leçon.

Le quiz n’est pas compté. `minutes` vaut l’estimation arrondie à la minute supérieure (≤ 20, la valeur du test). ⚑ : au-dessus de 16 minutes. ⚑⚑ : au-dessus de 17,5 minutes.

|  N° | Leçon                      | Mots FR / EN |       ÷ 100 |          Blocs | Var. | Choix | Gestes                                                                                                                                                                                                                    | Lavage |       Total FR / EN | `minutes` |
| --: | -------------------------- | -----------: | ----------: | -------------: | ---: | ----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----: | ------------------: | --------: |
|   1 | `meet-my-arm`              |    639 / 670 | 6,39 / 6,70 |              0 |    0 |   0,5 | pièces et photos regardées 2 + articulations montrées avec son corps 2 + page du carnet 1 + première impression regardée 1 + pièces rangées et comptées 0,5 + raconte 1 = 7,5                                             |    0,5 |   **14,89 / 15,20** |        16 |
|   2 | `power-the-robotics-board` |    754 / 788 | 7,54 / 7,88 |  1,25 u = 0,42 |    0 |   0,5 | Nouveau projet 0,5 + envoi 1,5 + repérer la carte avec la fiche 1,5 + piles posées sur OFF avec l’adulte 1,5 + micro:bit glissée 0,5 + ON puis OFF 1 + raconte 1 = 7,5                                                    |    0,5 | **16,46 / 16,80** ⚑ |        17 |
|   3 | `first-angle`              |    771 / 785 | 7,71 / 7,85 |  3,75 u = 1,25 |    0 |   0,5 | recherche et ajout de l’extension 1,5 + simulateur 0,5 + envoi 1,5 + servo scotché et branché sur OFF 1,5 + essai 1 + raconte 1 = 7                                                                                       |    0,5 | **16,96 / 17,10** ⚑ |        18 |
|   4 | `chase-the-target`         |    756 / 761 | 7,56 / 7,61 |    12 u = 4,00 |  0,5 |   0,5 | envoi 1,5 + essai 1 + raconte 1 = 3,5                                                                                                                                                                                     |    0,5 | **16,56 / 16,61** ⚑ |        17 |
|   5 | `both-ways`                |    731 / 754 | 7,31 / 7,54 |     6 u = 2,00 |    0 |   0,5 | envoi de la prédiction 1,5 + essai de la prédiction 1 + envoi 1,5 + essai 1 + raconte 1 = 6                                                                                                                               |    0,5 | **16,31 / 16,54** ⚑ |        17 |
|   6 | `one-limit`                |    589 / 593 | 5,89 / 5,93 |    14 u = 4,67 |  0,5 |   0,5 | appuis dans le simulateur 1,5 + nombres lus 0,5 + raconte 1 = 3                                                                                                                                                           |    0,5 |   **15,06 / 15,10** |        16 |
|   7 | `prepare-the-shoulder`     |    470 / 471 | 4,70 / 4,71 | 20,25 u = 6,75 | 0,25 |   0,5 | logo touché dans le simulateur 1 + raconte 1 = 2                                                                                                                                                                          |    0,5 |   **14,70 / 14,71** |        15 |
|   8 | `two-axes`                 |    712 / 720 | 7,12 / 7,20 |     7 u = 2,33 |    0 |   0,5 | 2ᵉ servo scotché et branché sur OFF 1 + simulateur 0,5 + envoi 1,5 + essai 1 + raconte 1 = 5                                                                                                                              |    0,5 |   **15,45 / 15,53** |        16 |
|   9 | `wake-up`                  |    510 / 504 | 5,10 / 5,04 | 19,75 u = 6,58 | 0,25 |   0,5 | simulateur 0,5 + raconte 1 = 1,5                                                                                                                                                                                          |    0,5 |   **14,43 / 14,37** |        15 |
|  10 | `centre-the-servos`        |    633 / 648 | 6,33 / 6,48 |              0 |    0 |   0,5 | envoi 1,5 + aucun servo d’essai branché 0,5 + 2 tours de 2 servos : branchés, réveillés, marqués, débranchés 7 + raconte 1 = 10                                                                                           |    0,5 | **17,33 / 17,48** ⚑ |        18 |
|  11 | `build-base-and-arm`       |    542 / 544 | 5,42 / 5,44 |              0 |    0 |   0,5 | vis comptées au début 0,5 + 3 servos montés 7,5 + décor collé 0,5 + bol compté 0,5 + raconte 1 = 10                                                                                                                       |    0,5 | **16,42 / 16,44** ⚑ |        17 |
|  12 | `build-the-gripper`        |    619 / 603 | 6,19 / 6,03 |              0 |    0 |     1 | servo de la pince 2,5 + points de pincement montrés 1 + pastilles 2 + quatre drapeaux collés 1 + petites boucles de fil 0,5 + bol compté 0,5 + raconte 1 = 8,5                                                            |    0,5 | **16,19 / 16,03** ⚑ |        17 |
|  13 | `my-arm-zone`              |    627 / 660 | 6,27 / 6,60 |              0 |    0 |     1 | ficelle et ruban 3 + carte et rallonges posées 2 + trois gestes dits 1 + schéma dessiné et relu 1 + raconte 1 = 8                                                                                                         |    0,5 | **15,77 / 16,10** ⚑ |        17 |
|  14 | `wire-my-arm`              |    964 / 980 | 9,64 / 9,80 |              0 |    0 |     0 | relecture du programme à quatre articulations 1 + micro:bit glissée 0,5 + quatre servos sur la rallonge de leur couleur, sens relu 3 + piles remises par l’adulte, l’enfant attend 0,5 + premier réveil 1 + raconte 1 = 7 |    0,5 | **17,14 / 17,30** ⚑ |        18 |
|  15 | `find-my-limits`           |    932 / 957 | 9,32 / 9,57 |              0 |    0 |   0,5 | tableau préparé 0,5 + réveil 1 + deux butées de la base, appuis comptés et écrits 3,5 + calcul 0,5 + raconte 1 = 6,5                                                                                                      |    0,5 | **16,82 / 17,07** ⚑ |        18 |
|  16 | `my-shoulder-limits`       |    891 / 915 | 8,91 / 9,15 |              0 |    0 |   0,5 | réveil 1 + deux butées de l’épaule, appuis comptés et écrits 3,5 + côté de chute 0,5 + calcul 0,5 + raconte 1 = 6,5                                                                                                       |    0,5 | **16,41 / 16,65** ⚑ |        17 |
|  17 | `elbow-and-my-bounds`      |    896 / 920 | 8,96 / 9,20 |   1,5 u = 0,50 |    0 |     0 | réveil 1 + deux butées du coude, appuis comptés et écrits 3,5 + côté de chute 0,5 + calcul 0,5 + relecture des six bornes avec l’adulte 0,75 + raconte 1 = 7,25                                                           |    0,5 | **17,21 / 17,45** ⚑ |        18 |
|  18 | `gripper-and-my-object`    |    881 / 898 | 8,81 / 8,98 |   0,5 u = 0,17 |    0 |     0 | réveil 1 + deux angles mesurés de loin 2,5 + relecture des deux angles avec l’adulte 0,25 + envoi 1,5 + réveil et pince fermée 1,5 + raconte 1 = 7,75                                                                     |    0,5 | **17,23 / 17,40** ⚑ |        18 |
|  19 | `my-rest-pose`             |    899 / 916 | 8,99 / 9,16 |     2 u = 0,67 |    0 |     0 | lecture de la pose, boutons déjà notés 0,5 + réveil 1 + rituel de fin, quatre articulations 2 + relecture des huit nombres avec l’adulte 1 + envoi 1,5 + raconte 1 = 7                                                    |    0,5 | **17,16 / 17,33** ⚑ |        18 |
|  20 | `first-grab`               |    913 / 954 | 9,13 / 9,54 |              0 |    0 |   0,5 | réveil 1 + première prise de l’objet 2,5 + rituel de fin 2 + raconte 1 = 6,5                                                                                                                                              |    0,5 | **16,63 / 17,04** ⚑ |        18 |
|  21 | `my-challenge`             |    980 / 995 | 9,80 / 9,95 |              0 |    0 |   0,5 | réveil 1 + un essai du défi 2,5 + rituel de fin 2 + raconte 1 = 6,5                                                                                                                                                       |    0,5 | **17,30 / 17,45** ⚑ |        18 |

Total estimé : environ **5 h 46** (346 minutes), hors impression, pré-assemblage et étapes de l’adulte.

**Aucune leçon ne dépasse la limite de 17,5 minutes.** Seize leçons (⚑) sont entre 16 et 17,5 : 2, 3, 4, 5, 10 à 21. Les plus proches de la limite sont la leçon 10 (17,48), la leçon 17 (17,45) et la leçon 21 (17,45). La cause commune est l’étape Sécurité : environ 335 mots avec un servo nu et 505 avec le bras, soit 3,4 et 5 minutes de lecture dans chaque leçon. Rien n’a été retiré de la sécurité.

Réductions acceptées et appliquées après le contrôle ciblé (aucun texte de sécurité retiré) :

- **Leçon 14 → 17,14 / 17,30** : dans « Brancher prise par prise », la liste « SV1 la base… SV4 la pince » (déjà dans l’objectif) et « L’adulte a déjà branché les rallonges sur la carte » sont retirées ; il reste « Branche chaque servo sur la rallonge qui porte le drapeau de sa couleur. »
- **Leçon 21 → 17,30 / 17,45** : le résumé devient « Essaie ton défi, à ton rythme. Finis par le rituel : repos, attendre, OFF. » ; l’objectif garde sa première phrase ; dans « Essayer ton défi », « tu pourras refaire cette leçon pour réessayer » devient « tu pourras la refaire, avec l’adulte, avec « Revoir la leçon » ». « C’est toi qui dis quand il est réussi » reste dans le choix du défi.

Durées v5 (arbitrage v5, point 5) :

| Leçon | Cause en v5                                                                                                   | v4 → v5                                               | Correction                                                                                                                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12    | Boucles de fil, venues de la leçon 14 (VP B1)                                                                 | 15,40 → 16,12                                         | —                                                                                                                                                                                                                                                          |
| 14    | Drapeaux des rallonges, phrase « mauvaise articulation », essai seul de l’adulte, câblage compté 3            | 17,46 → 18,16 → 17,33 → 17,60 → **17,30**             | Acceptée : l’adulte remet lui-même les 4 piles après le branchement (texte CS B1), comme en leçons 15 à 21 ; l’étape « Mettre les piles » disparaît. L’attente de l’enfant compte 0,5.                                                                     |
| 17    | Pince passée à l’adulte, bouton de repos, relecture des six bornes à 0,75                                     | 17,20 → 17,45                                         | —                                                                                                                                                                                                                                                          |
| 19    | Boutons notés en leçons 16 et 17, relecture des huit nombres à 1                                              | 17,40 → 17,33                                         | —                                                                                                                                                                                                                                                          |
| 20    | Vérification du programme, pince déjà ouverte, reprise après chute, « refaire cette leçon », pince qui grogne | 17,10 → 17,71 → 16,91 → 17,04 après le contrôle ciblé | Appliquée (point 5) : l’adulte pose l’objet avant la séance, sur OFF, pas sous le bras ; l’étape « Poser l’objet » disparaît. → **16,91**                                                                                                                  |
| 21    | Objets permis, boîte ou bol de la leçon 13, fin vers 15 minutes, « Revoir la leçon », essai compté 2,5        | 16,53 → 18,10 → 17,34 → 17,69 → **17,45**             | Acceptée : l’adulte demande à l’enfant son défi et ses objets avant la séance, puis pose la boîte ou le bol et les objets sur OFF, hors de la zone de chute, pas sous le bras ; l’étape « Poser les objets » disparaît. Le choix du défi reste à l’enfant. |

Pour dire son défi à l’adulte avant la séance, la solution retenue est que **l’adulte le lui demande** (étape adulte de la leçon 21). L’étape « À toi de choisir : ton défi » se termine par « Dis ton défi à l’adulte avant la séance : c’est lui qui pose ta boîte ou ton bol et tes objets, sur OFF. » Une note à la fin de la leçon 20 aurait ajouté environ 0,7 minute à une leçon déjà à 16,91.

Corrections de durée appliquées en v4 (arbitrage v4) :

| Leçon   | Correction                                                                                                                                                              | v3 → v4                            |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 14      | L’adulte branche les 4 rallonges sur SV1 à SV4 avant la séance et vérifie le sens. L’enfant branche chaque servo sur sa rallonge et relit le sens.                      | 18,75 → 17,46                      |
| 15 à 17 | Une seule marge, choisie en leçon 15 pour la base, l’épaule et le coude. Les leçons 16 et 17 n’ont plus d’étape de marge.                                               | 17 : 18,00 → 17,20                 |
| 18      | Résumé raccourci, « jamais un doigt » gardé.                                                                                                                            | 17,57 → 17,40                      |
| 19      | Le choix « le repos de la base » passe en leçon 16.                                                                                                                     | 18,10 → 17,40 (16 : 16,20 → 16,24) |
| 20      | La leçon est découpée en `first-grab` et `my-challenge` (voir « Leçons découpées »). La « séance libre » proposée en v3 est écartée : ce serait un pilotage hors leçon. | 19,30 → 17,10 et 16,53             |

Leçon 11 : si l’enfant devait lui-même fixer des palonniers dans des pièces imprimées, elle passerait à environ 17,8. L’étape adulte de la leçon 1 le confie à l’adulte avant la séance (À vérifier n° 8).

## Leçons découpées

| Avant                        | Après                                                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `chase-the-target`           | `chase-the-target` (variables, cible de B, « si » qui avance) puis `both-ways` (cible de A, prédiction, « sinon si »)                         |
| `one-limit`                  | `one-limit` (limite, variables et ligne « limiter » de l’épaule) puis `prepare-the-shoulder` (branches de l’épaule, logo), au simulateur seul |
| `two-axes`                   | `two-axes` (A et B suivent l’axe, deuxième servo)                                                                                             |
| `wake-and-centre`            | `wake-up` (réveil, au simulateur seul) puis `centre-the-servos` (envoi, B ne fait rien, mise au milieu)                                       |
| `find-my-limits`             | `find-my-limits` (base), `my-shoulder-limits` (épaule) et `elbow-and-my-bounds` (coude, calcul, bornes dans le programme)                     |
| `gripper-and-my-object`      | `gripper-and-my-object` (la pince seule)                                                                                                      |
| `rest-and-my-challenge` (v1) | `my-rest-pose` (pose, rituel de fin, envoi) puis `my-challenge` (v2, v3)                                                                      |
| `my-challenge` (v3)          | `first-grab` (première prise, plan, rituel) puis `my-challenge` (défi, rituel), en v4                                                         |

En v2, l’arbitrage prévoyait 19 leçons, avec `find-my-limits` pour la base et l’épaule. Ce découpage donne 19 à 20 minutes, même quand l’adulte fait l’envoi avant la séance : la règle d’un seul axe ouvert impose un envoi entre la base et l’épaule, et ce n’est pas assez avec l’étape Sécurité du bras. L’épaule a donc sa propre leçon (`my-shoulder-limits`), ce qui fait 20 leçons. En v4, la leçon 20 de la v3 dépassait 17,5 minutes : la première prise devient la leçon `first-grab`, ce qui fait 21 leçons (voir D8).

Chaque nouvelle leçon a son étape Sécurité complète, la conduite d’arrêt mot pour mot et son quiz de 3 questions.

## Conduite d’arrêt

Les 21 leçons contiennent la conduite mot pour mot, en français (« ne touche plus rien, éloigne-toi et appelle l’adulte ») et en anglais (« stop touching anything, move away and call the adult »), une fois par leçon et par langue (décision 7A). Au simulateur seul (leçons 6, 7 et 9), elle est introduite par « La carte et ses piles restent sur la table, alors la règle vaut toujours : ».

Ligne proposée pour le bloc « workshop courses safety frame » de `apps/api/src/modules/curriculum/content-sources.test.ts`, à ajouter au moment du versement dans `content/` :

```ts
{
  folder: 'robot-arm',
  firstLesson: 'meet-my-arm',
  maxMinutes: 20,
  minAge: 11,
  // Every lesson carries the conduct, even when the board is unpowered:
  // the arm, its batteries and its board stay on the table.
  conductExcept: [],
},
```

## Programme de référence

Programme complet après la leçon 19, tel que les consignes le construisent. Libellés des blocs de base en français (traductions approuvées de MakeCode), blocs de l’extension en anglais (elle n’a que la locale `nl`). Projet nommé « bras » en français, « arm » en anglais. **Il n’a été ni écrit dans l’éditeur ni compilé** : c’est le premier point de « À vérifier en séance réelle ».

```
au démarrage                                    (leçons 2, 4, 6, 7, 9, 14 ; pose en 19)
  montrer l'icône [icône d'allumage]
  définir basePos à [repos base] ; définir baseTarget à [repos base]
  définir shoulderPos à [repos épaule] ; définir shoulderTarget à [repos épaule]
  définir axis à [axe de départ : 1 ou 2]
  définir awake à faux
  définir elbowPos à [repos coude] ; définir elbowTarget à [repos coude]   (adulte, 14)
  définir gripPos à [ouverte] ; définir gripTarget à [ouverte]             (adulte, 14)

lorsque le bouton A est pressé                  (B : la même chose avec +5)
  si awake alors
    si axis = 1 alors modifier baseTarget de -5
    sinon si axis = 2 alors modifier shoulderTarget de -5
    sinon si axis = 3 alors modifier elbowTarget de -5                     (adulte, 14)
    sinon modifier gripTarget de -5

sur le logo appuyé                              (leçon 7 ; 2 devient 4 en 14)
  modifier axis de 1
  si axis > 4 alors définir axis à 1
  montrer nombre axis

lorsque le bouton A + B est pressé              (leçon 6, puis réveil en 9)
  si non awake alors
    set Servo 1 to basePos degrees ; pause (ms) [500 ou 1000]
    set Servo 2 to shoulderPos degrees ; pause (ms) [500 ou 1000]
    set Servo 3 to elbowPos degrees ; pause (ms) [500 ou 1000]             (adulte, 14)
    set Servo 4 to gripPos degrees
    définir awake à vrai
    montrer nombre axis

toujours
  si awake alors                                                           (leçon 9)
    définir baseTarget à limiter baseTarget entre [min] et [max]           (leçon 6)
    définir shoulderTarget à limiter shoulderTarget entre [min] et [max]   (leçon 6)
    définir elbowTarget à limiter elbowTarget entre [min] et [max]         (adulte, 14)
    définir gripTarget à limiter gripTarget entre [fermée] et [ouverte]    (le plus petit en premier)
    si basePos < baseTarget alors modifier basePos de 1 ; set Servo 1 to basePos degrees     (leçon 4)
    sinon si basePos > baseTarget alors modifier basePos de -1 ; set Servo 1 to basePos degrees (5)
    sinon si shoulderPos < shoulderTarget alors … Servo 2                  (leçon 7)
    sinon si shoulderPos > shoulderTarget alors … Servo 2
    sinon si elbowPos < elbowTarget alors … Servo 3                        (adulte, 14)
    sinon si elbowPos > elbowTarget alors … Servo 3
    sinon si gripPos < gripTarget alors … Servo 4
    sinon si gripPos > gripTarget alors … Servo 4
  pause (ms) [20, 30 ou 40]
```

Le pas des boutons vaut 5 ou 10 (choix des leçons 6 et 8) jusqu’à la leçon 13. Dans la recette de la leçon 14, l’adulte met 5 partout : c’est le pas de la mesure (S12), et il reste ensuite à 5.

Bornes successives :

| Leçons                 | Base         | Épaule       | Coude        | Pince            |
| ---------------------- | ------------ | ------------ | ------------ | ---------------- |
| 6 à 13                 | 20 à 160     | 20 à 160     | —            | —                |
| 14                     | 70 à 110     | 70 à 110     | 70 à 110     | 70 à 110         |
| 15                     | **20 à 160** | 70 à 110     | 70 à 110     | 70 à 110         |
| 16                     | 70 à 110     | **20 à 160** | 70 à 110     | 70 à 110         |
| 17, mesure             | 70 à 110     | 70 à 110     | **20 à 160** | 70 à 110         |
| 17, fin, et 18, mesure | mesurées     | mesurées     | mesurées     | **20 à 160**     |
| 18, fin, et suivantes  | mesurées     | mesurées     | mesurées     | fermée à ouverte |

Propriétés voulues :

- aucun ordre avant A + B ; le réveil est le seul saut, un axe à la fois, avec la pause choisie entre deux ;
- un seul « limiter » par axe, tous en haut de « toujours », et le même nom deux fois dans chaque ligne ;
- la chaîne « si / sinon si » fait avancer un seul axe d’un seul degré par tour ;
- les gestionnaires de boutons ne contiennent aucune pause : ils changent un nombre ;
- ni `stop Servo` ni `turn off all outputs` (décision 11A) : les servos tiennent jusqu’à OFF.

Écarts avec le programme de la synthèse (§4.5) :

- pas de variables `stepPause` ni `buttonStep` : la pause et le pas sont écrits en nombres dans les blocs ;
- pas de variables `baseMin`, etc. : les bornes sont des nombres écrits dans les lignes « limiter » ;
- la chaîne « toujours » teste `<` puis `>` pour chaque axe : une seule forme de bloc à recopier ;
- la pose de repos met chaque axe sur une de ses bornes, ce qui rend le rituel de fin possible sans compter ;
- les angles se lisent en comptant les appuis depuis 90, de 5 en 5 (D14).

## Matériel et coût

Achat par l’adulte (synthèse §2.2, prix à relever le jour de l’achat) :

| Article                                                                                                    | Quantité    | Prix                                          | Statut                                            |
| ---------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- | ------------------------------------------------- |
| Kitronik 5693 Compact Robotics Board                                                                       | 1           | 21,50 € TTC chez Gotronic, 22,27 € chez RS FR | extraits de recherche, pages non ouvertes         |
| Servo MG90S                                                                                                | 3           | 15 à 24 €                                     | de mémoire ; pignons métal à vérifier à réception |
| Servo SG90 (pince et rechange)                                                                             | 2           | 8 à 10 €                                      | de mémoire                                        |
| Boîtier 4 AA à fils                                                                                        | 1           | 3 à 5 €                                       | câblé une fois au bornier par l’adulte            |
| Piles AA alcalines de même marque                                                                          | 8           | environ 5 €                                   | 4 en place, 4 de rechange                         |
| Rallonges de servo 30 à 50 cm                                                                              | 4           | 4 à 8 €                                       | longueur au rayon de la zone                      |
| Visserie M3 et M4, écrous autobloquants, tube laiton 4 × 3 mm                                              | lot         | 8 à 15 €                                      | nomenclature cvknet.de                            |
| PLA                                                                                                        | 100 à 150 g | 3 à 4 €                                       | stock                                             |
| Ruban de masquage, ficelle, bol fermé, feutre fin, étiquettes 4 couleurs, pastilles rouges, cube en mousse | —           | maison                                        | —                                                 |

Déjà dans la famille : micro:bit V2 et câble USB, Centauri Carbon 2, pied à coulisse, tournevis, multimètre [à confirmer]. On ne démonte pas le coffre secret. Total : environ 65 à 90 € [estim.].

## Rôles et temps masqué de l’adulte

Les étapes « Pour l’adulte, avant la séance » ne comptent pas dans les durées.

- **Avant la leçon 1** : lire la licence du MK1 dans un navigateur et la noter ; préparer la fiche d’urgence et ses ajouts ; imprimer l’éprouvette.
- **Avant la leçon 2** : câbler le boîtier au bornier, fils écartés, + repéré au multimètre. Faire une mesure au bornier au premier allumage, avec la conduite si la valeur sort de 6 à 6,4 V (C7). Si la carte dort plusieurs jours, retirer les piles et les remettre soi-même avant la séance suivante, sur OFF (CS S7).
- **Entre les leçons 1 et 11** : imprimer les pièces, plateaux de moins de 2 h, de jour. Pré-assembler la mécanique sans servo et fixer les palonniers qui vont dans les pièces imprimées, si la notice le demande.
- **Avant les leçons 3, 4, 5 et 8** : interrupteur sur OFF, rebrancher le SG90 d’essai sur SV1, fil marron côté GND, scotché sur la table (CS C1). Avant les leçons 3 et 8 : poser un palonnier simple sur le servo d’essai (SG90 de rechange, puis un MG90S). **Avant la leçon 10** : retirer celui du MG90S en le tirant bien droit.
- **Avant la leçon 13** : mesurer le rayon (bras tendu + au moins 5 cm). Entre deux séances, la table et son cercle restent hors de portée des moins de 8 ans, ou le bras est rangé (CP 9).
- **Avant la leçon 14** : interrupteur sur OFF, retirer les piles du boîtier s’il y en a, brancher les 4 rallonges sur SV1 à SV4, fil marron côté GND, vérifier le sens, puis coller au bout libre de chaque rallonge un drapeau de la couleur du servo qui ira sur cette prise (VS C-2). Suivre la recette en 6 points (coude, pince, pas de 5, logo à 4, bornes 70 à 110), puis envoyer. L’enfant relit le programme, branche chaque servo sur la rallonge de sa couleur, relit le sens et les boucles, puis attend hors du cercle. Quand chaque prise est vérifiée, l’adulte remet lui-même les 4 piles (texte CS B1, D19). Si l’enfant montre qu’une articulation n’est pas la bonne : OFF, bras posé, piles retirées, chaque servo remis sur la rallonge de son drapeau, prises et sens vérifiés, puis liste d’ouverture et contrôle des fils refaits avant de remettre les piles (AC-2).
- **Avant les leçons 15, 16 et 17** : remettre d’abord l’articulation mesurée la fois d’avant à 70-110, puis ouvrir seulement celle du jour (20 à 160), puis envoyer (CS C4).
- **Avant chaque séance, de la leçon 15 à la leçon 21** : faire la liste d’ouverture et le contrôle des fils (S10, C9). Si tout est bon, sur OFF, micro:bit dans la carte, câble débranché, remettre soi-même les 4 piles (CS B1). Lire l’étape Sécurité à voix haute avec l’enfant.
- **À la fin de chaque séance, de la leçon 14 à la leçon 21** : retirer soi-même les piles. Entre deux séances, le bras et son cercle restent sur une table hors de portée des moins de 8 ans, ou le bras est rangé (arbitrage v3, point 3).
- **Après la leçon 17** : relire avec l’enfant chaque borne à la fin de la séance. Après la séance, mettre 20 et 160 dans la ligne « limiter » de la pince, relire les quatre lignes « limiter » et les boutons de repos notés dans le carnet, puis envoyer le programme, micro:bit sortie de la carte (D13, VP B2, S-c).
- **Avant la leçon 18** : faire seul l’essai du coude aux bornes de l’épaule, hors du temps de la leçon (D18).
- **Avant les leçons 19, 20 et 21** : vérifier que la micro:bit porte le programme bras de la leçon précédente (« La pince et mon objet » pour la 19, « Ma pose de repos » pour la 20 et la 21). Si elle a servi à autre chose, le renvoyer avant la séance, micro:bit sortie de la carte, et relire avec l’enfant les bornes ou les huit nombres de la pose (VS C-1).
- **Avant la leçon 21** : demander à l’enfant son défi et ses objets, et vérifier avec lui chaque objet (AC-3), puis, sur OFF, bras posé, avant la remise des piles (S-a), poser sa boîte ou son bol à la place notée en leçon 13, hors de la zone de chute, et ses objets dans le cercle, pas sous le bras (v5).
- **Avant la leçon 20** : sur OFF, bras posé, avant la remise des piles (S-a), poser l’objet de jeu dans le cercle, à portée de la pince, pas sous le bras (arbitrage v5, point 5).
- **Pendant les leçons 20 et 21** : c’est l’adulte qui remet un objet tombé ou à remettre en place, après le rituel de fin, sur OFF, bras posé, pas sous le bras (AC-1). En leçon 21, si l’enfant change de défi, c’est l’adulte qui change les objets, de la même façon (AC-3). Main près de l’interrupteur au premier réveil. S’il saute : OFF, attendre que le bras soit posé, et la séance s’arrête là ; avant la suivante, relire la pose avec l’enfant et renvoyer le programme si un nombre change (VS C-3). En leçon 21, annoncer la fin vers 15 minutes : l’enfant fait le rituel, défi fini ou non (VP C4).
- **Pendant les leçons 18 et 19** : relire avec l’enfant les deux angles de la pince, puis les huit nombres de la pose, avant chaque envoi (CS C5).
- **À chaque séance avec le bras** : se placer au bord du cercle, côté commande, une main vers l’interrupteur et l’autre vers le bras. Si un doigt est pris : couper d’abord, et tenir le bras en même temps.

## Sécurité

| Leçons         | État                  | Bloc Sécurité                                                     |              Doigt ou mèche pris              | Bras qui bouge seul (C8) | Fil abîmé (C9) | Rappel adulte après incident (C1) |
| -------------- | --------------------- | ----------------------------------------------------------------- | :-------------------------------------------: | :----------------------: | :------------: | :-------------------------------: |
| 1              | sans tension          | propre à la leçon (piles emballées, axe, pignons, impression C14) |                       —                       |            —             |       —        |   liste complète (étape adulte)   |
| 2              | piles, sans servo     | propre à la leçon (piles, bornier, sources interdites)            |                       —                       |            —             |       —        |                oui                |
| 3, 4, 5, 8, 10 | servos nus sous piles | servo nu (un ou deux servos)                                      |      version palonnier : OFF si atteint       |            —             |       —        |                oui                |
| 6, 7, 9        | simulateur seul       | simulateur                                                        |                       —                       |            —             |       —        |                oui                |
| 11, 12         | sans piles            | montage                                                           |                       —                       |            —             |       —        |                oui                |
| 13             | sans piles            | table                                                             |                       —                       |            —             |       —        |                oui                |
| 14 à 21        | bras sous piles       | bras (environ 505 mots, lue à voix haute avec l’adulte)           | version bras : OFF de l’autre main sans tirer |           oui            |      oui       |                oui                |

Textes fixes, identiques d’une leçon à l’autre (définis une fois dans le script de construction) :

- **Doigt ou mèche pris** (S B1, ordre des gestes à relire par un professionnel de santé) :
  - enfant, bras monté : « Si ton doigt ou une mèche est pris par la pince ou une articulation : ne tire pas. Si tu atteins l’interrupteur de ton autre main sans tirer, mets-le sur OFF. Appelle l’adulte tout de suite : il coupe, si ce n’est pas fait, et il tient le bras. » ;
  - enfant, servo nu : « ne tire pas. Mets l’interrupteur sur OFF si tu l’atteins, et appelle l’adulte tout de suite. » ;
  - adulte : « mettez l’interrupteur sur OFF tout de suite. En même temps, si votre autre main est libre, tenez le segment par sa partie loin du doigt, car le bras retombe. Ne remettez jamais sur ON pour faire reculer le bras ».
- **Servo qui grogne** : OFF si l’interrupteur est atteint sans approcher les doigts (ou sans entrer dans le cercle), sinon reculer et appeler l’adulte (S1). La phrase sur la chute du bras vient avant (S1).
- **Bras qui bouge seul, ou icône d’allumage revenue après A + B** (C8, CS S3) : ne plus appuyer, OFF si l’interrupteur est atteint sans entrer dans le cercle, attendre que le bras soit posé, appeler l’adulte. Une question du quiz `my-challenge` porte sur cette règle (CS S8).
- **Saut du réveil** (CS S1) : annoncé avant chaque A + B, de la leçon 14 à la leçon 19 : « Le bras peut se lever d’un coup au réveil : mains dehors. » Dans les leçons 5 et 8, le saut vers 90 est annoncé juste après ON (CS C2). Le réveil depuis la pose de repos (leçons 20 et 21) a sa conduite, pour l’enfant et pour l’adulte : OFF si l’interrupteur est atteint sans entrer dans le cercle, puis l’adulte (CS C6).
- **Couper reste toujours permis** (CS C7) : « En cas de problème, OFF tout de suite, même bras levé : l’interrupteur reste ton arrêt. » Cette phrase vient avant le rituel de fin, et le quiz `my-rest-pose` la cite.
- **Rangement des servos d’essai** (CS C1) : à la fin des leçons 3, 4, 5, 8 et 10, OFF, servos débranchés sans toucher l’axe, micro:bit sortie de la carte.
- **Piles du bras** : remises par l’adulte avant chaque séance après la liste et les fils (CS B1), retirées par l’adulte à la fin (étape « Ranger » des leçons 14 à 21).
- **Fil écrasé, coupé ou qui montre du métal** (C9) : ne pas mettre sur ON, le montrer à l’adulte.
- **Bras monté** : bague et bracelet ôtés, tête hors du cercle (S3) ; l’adulte à côté avant chaque ON (S2) ; trois gestes ; « Ton arrêt, c’est l’interrupteur. La limite du programme protège le servo, pas tes doigts. »
- **Envoi** : interrupteur sur OFF, micro:bit sortie de la carte, puis câble USB. C’est une règle de prudence de l’atelier.
- **Mains et carte** : rien sur le bornier ni sur les broches ; jamais de servo sur la broche 3V ni sur la prise d’alimentation de la carte (P1).
- **Écran** : dos contre le dossier, pause après 15 minutes (habitude de l’atelier) ; pas de séance dans l’heure avant le coucher ni dans la chambre (règle de l’étape adulte de la leçon 1, d’après le HCSP 2020).
- **Impression** (leçon 1) : texte C14, aligné sur `my-first-print` (« Sinon, on attend », porte fermée, 20 minutes, débrancher sans ouvrir la porte).

Fausses garanties retirées : la pince « ne se ferme pas plus loin que « fermée » » mais « serrerait encore fort » sur un doigt (S B2). Le réveil depuis la pose de repos « devrait bouger à peine. Garde quand même les mains dehors » (S C10, P5, CS C6).

Tensions : rien au-dessus de 6 V dans un texte d’enfant, sauf « ni pile 9 V » (une interdiction). L’étape adulte de la leçon 2 garde la phrase C7 (« accepte plus que 6 V… jamais plus », « environ 6 à 6,4 V ») ; la plage de 10,8 V a disparu du texte. Le schéma papier de la leçon 13 ne porte aucune tension. Le texte ne contient aucune chaîne « 50 °C ».

Fiche d’urgence : la leçon 1 garde l’étape « Pour l’adulte, avant la séance : les incidents et la fiche d’urgence », exigée par le test. Elle renvoie à la fiche de `my-first-print` (lignes « Flammes », « Brûlure », « Produit dans l’œil ») et contient la liste complète de reprise après un incident (C1). Ses ajouts propres au bras sont dans l’étape « … : pincement et objets avalés ».

## Relectures santé à faire

Elles sont toutes dans l’étape adulte « pincement et objets avalés » de la leçon 1, chacune marquée dans le texte :

1. **Ordre des gestes pour un doigt ou une mèche pris** : couper d’abord (OFF), tenir le segment en même temps si une main est libre, ne jamais remettre sur ON, dégager sans tirer, démonter plutôt que forcer. Ces gestes viennent de `robot-arm/securite.md` §6 et §7.1. Ils n’ont pas de source médicale : « [Ordre des gestes : à relire par un professionnel de santé.] ».
2. **Mèche de cheveux prise** : même conduite que le doigt, « [à relire] ».
3. **« Retirez les bagues du doigt touché »** : non sourcé (absent de la page AAP), « [à relire] ».
4. **Pile AA avalée** : « appelez le 15 immédiatement, même si la pile est usée et même si l’enfant va bien… gardez l’emballage » (C3, aligné sur la fiche). La HAS et sante.gouv.fr ne parlent que des piles bouton : l’extension à une AA est une prudence de l’atelier, « [à relire] ».
5. **Vis, écrou ou petite pièce avalée** : « appelez le 15 tout de suite », et le 15 ou le 112 si l’enfant s’étouffe ou respire mal. Aucune source officielle n’a été trouvée, « [à relire] ».
6. **Aimant avalé** : « appelez immédiatement un centre antipoison », et le 15 ou le 112 en cas d’urgence vitale (Santé publique France, 2021). C’est sourcé, mais à relire avec le reste de la fiche.
7. **Glace, et critères pour consulter un médecin** (AAP, HealthyChildren) : à relire avec la fiche.

## Décisions à confirmer

Ligne appliquée par défaut, la plus prudente et la plus réversible : **1A 2A 3A 4A 5A 6A 7A 8A (réécrite) 9A 10A 11A (réécrite) 12A** (synthèse §7, `decisions-aurelien.md` du 31/12, arbitrage v2).

1. **Carte (1A)** : Kitronik 5693 et son extension `pxt-kitronik-robotics-board`, 4 axes. La 5694 est écartée (son extension envoie les 16 sorties vers 0° au premier ordre), la Wukong aussi (batterie Li-ion), et la 5673 n’a que 3 prises.
2. **Alimentation (2A)** : 4 piles AA alcalines, boîtier à fils câblé une fois au bornier par l’adulte, + vérifié au multimètre, une mesure au premier allumage avec sa conduite. Ni bloc secteur, ni LiPo, ni NiMH, ni batterie externe.
3. **Modèle (3A)** : EEZYbotARM MK1, seulement après lecture de sa licence par l’adulte ; sinon, un bras à 3 axes dessiné par l’adulte (ce repli réécrirait les leçons 7, 8, 11, 12, 14 et 17).
4. **Montage (4A)** : l’adulte pré-assemble la mécanique sans servo ; l’enfant monte les servos et pose les palonniers au cran, hors tension ; l’adulte fait le serrage final.
5. **Commande (5A)** : boutons A, B et logo, carte hors du cercle grâce aux rallonges ; pas de radio en v1.
6. **Âge (6A)** : `minAge` 11, schéma papier relu par l’adulte, pas de `circuit.check`. Avec un enfant de 10 ans, le parcours n’est pas proposé tant qu’Aurélien ne choisit pas 6B.
7. **Conduite d’arrêt (7A)** : dans les 21 leçons, `conductExcept: []`.
8. **Nombre de leçons (8A, réécrite)** : **21 leçons**, à confirmer par Aurélien. L’arbitrage v2 en prévoyait 19. `my-shoulder-limits` (v2) et `first-grab` (v4) viennent de la limite de 17,5 minutes (voir « Leçons découpées »). L’option D14-B (l’écran montre la cible) raccourcirait la mesure, mais elle reste à décider.
9. **Nommage (9A)** : identifiants MakeCode en anglais dans les deux versions, traduits à leur création ; projet « bras » en français, « arm » en anglais.
10. **`circuit.check` (10A)** : inchangé, pas de type `servo` ; schéma papier seulement.
11. **Arrêt et doigt pris (11A, réécrite)** : ni relâchement ni bouton d’arrêt programmé, l’interrupteur est le seul arrêt. Si un doigt ou une mèche est pris, **on coupe d’abord (OFF)**, en tenant le bras en même temps si une main est libre. L’enfant met lui-même sur OFF s’il atteint l’interrupteur de son autre main sans tirer, puis il appelle l’adulte, qui coupe si ce n’est pas fait et tient le bras. On ne remet jamais sur ON pour faire reculer le bras. **L’ordre des gestes est à relire par un professionnel de santé.**
12. **Achat (12A)** : Gotronic, prix d’extrait de recherche à relever au panier ; vérifier la référence 5693 (et non 5694).

Décisions nées de la rédaction :

13. **D13 — Ce que l’adulte programme hors séance.**
    - Avant la leçon 14, l’adulte suit la recette : coude et pince, pas de 5, logo jusqu’à 4, bornes 70 à 110. Puis il envoie le programme. L’enfant relit 4 points en séance, dont le pas de 5, expliqué (CP 7).
    - Avant les leçons 15, 16 et 17, l’adulte remet l’articulation précédente à 70-110, ouvre celle du jour et envoie (CS C4).
    - Leçon 17 (arbitrage v3, point 4) : l’enfant écrit les bornes de la base, de l’épaule et du coude dans le programme, l’adulte les relit avec lui à la fin de la séance, à côté du carnet. Après la séance, l’adulte met 20 et 160 dans la ligne « limiter » de la pince, puis il envoie (v5, VP B2).
    - L’enfant envoie lui-même les bornes de la pince (leçon 18) et la pose de repos (leçon 19), après une relecture des nombres avec l’adulte.
    - Raison : chaque envoi fait par l’enfant (1,5 minute de geste) pèse sur des leçons qui ont déjà 5 minutes de lecture de sécurité.
14. **D14 — Lire l’angle en comptant les appuis, de 5 en 5** (S12). L’enfant écrit 90, puis ajoute ou retire 5 à chaque appui. Il recule d’un appui avant le contact (A après B, B après A) et note 160 ou 20 s’il n’y a pas de contact.
    - Option B, à confirmer, non appliquée : l’écran montre la cible. Elle supprime le comptage écrit et raccourcirait les leçons 15 à 18.
    - Elle n’est pas appliquée parce que l’écran montre déjà le numéro d’articulation, que montrer la cible demande 8 blocs « montrer nombre », et que l’écran montrerait la cible avant la limite.
15. **D15 — Durées.** Aucune leçon au-dessus de 17,5 minutes estimées ; seize entre 16 et 17,5. Après le contrôle ciblé, les leçons 14 et 21 sont repassées sous la limite grâce à deux réductions acceptées, sans retrait de sécurité. Les corrections des arbitrages v4 et v5, dont les deux acceptées pour les leçons 14 et 21, sont dans « Durée estimée ». Aucune ne retire de texte de sécurité. Si la durée mesurée en séance dépasse, la leçon se refait plutôt que de se prolonger : le bras ne se pilote que dans une leçon, avec son étape Sécurité.
16. **D16 — L’épaule se prépare en deux leçons au simulateur.** La leçon 6 lui donne ses variables et sa ligne « limiter », la leçon 7 ses branches. C’est une répétition de la base, sans notion nouvelle.
17. **D17 — Choix de l’enfant.** Chaque leçon a un choix réel, sauf les leçons 14, 17, 18 et 19, pour la durée :
    - les drapeaux de la leçon 14 sont passés en leçon 12, et « où poser l’objet » de la leçon 18 en leçon 13 (CP B3) ;
    - la marge, choisie par articulation en v3 dans les leçons 15 à 17, se choisit une seule fois en leçon 15 (v4) ;
    - « le repos de la base » est passé de la leçon 19 à la leçon 16 (v4) ;
    - en v5 (VP B3), le bouton de chaque borne de repos se note au fil des leçons : la base en leçon 16, l’épaule en leçon 16 et le coude en leçon 17, à l’étape du calcul. La leçon 19 lit ces nombres et ces boutons dans le carnet, et ne note que celui de la pince.
      Les autres choix restent : la prédiction (5), le numéro de départ (7), le pas de l’épaule (8), la pause du réveil (9), le plan de la première prise (20), un défi inventé (21).
18. **D18 — L’essai du coude aux bornes de l’épaule (P7)** se fait avant la leçon 18, hors du temps de la leçon, **par l’adulte seul** (CS B2).
    - Il fait la liste d’ouverture et remet les piles.
    - Il appuie lui-même sur les boutons, et s’arrête avant le contact.
    - Au moindre contact ou grognement, il met sur OFF, resserre de 5 la borne du coude, la note dans le carnet et le dit à l’enfant, renvoie le programme, puis refait l’essai.
    - Si l’enfant regarde, il reste hors du cercle et ne touche pas la carte.
    - Tant que l’essai n’est pas fait, le bras ne se pilote pas avec les bornes mesurées.
19. **D19 — Piles et rangement à partir de la leçon 14** (arbitrage v3, point 3).
    - L’adulte retire les piles à la fin de chaque séance.
    - Entre deux séances, le bras et son cercle restent sur une table hors de portée des moins de 8 ans, ou le bras est rangé.
    - À partir de la leçon 14, c’est toujours l’adulte qui pose les piles, sans exception (texte CS B1) : avant chaque séance, et en leçon 14 après le branchement des servos. L’enfant ne manipule plus de piles avec le bras monté, ce qui est au moins aussi prudent que S B3 de la v2 (v5).
    - Le bras ne s’allume qu’en leçon, avec l’adulte, ou pour l’essai seul de l’adulte avant « La pince et mon objet » (D18) : la phrase est dans les étapes adultes des leçons 14 et 21 (arbitrage v5, point 3).
    - L’étape adulte de la leçon 1 et l’étape « Ranger » de la leçon 13 disent la même chose. Les leçons 15 à 21 ont toutes la liste d’ouverture et la remise des piles par l’adulte.

## Écarts et choix de rédaction

- **Une seule règle quand un servo grogne**, partout : OFF si l’interrupteur est atteint sans s’approcher, sinon reculer, puis l’adulte. Pendant la mesure, la phrase de C13 renvoie à cette règle.
- **Pas d’essai au simulateur dans `chase-the-target`** : l’extension n’affiche pas de servo (P3), et l’essai réel suit juste après. Pour la même raison, la prédiction de `both-ways` se vérifie sur le servo, avec un envoi (CP 2).
- **Les servos du bras sont étalonnés sans palonnier** (leçon 10) : on entend le servo tourner ; le trait de feutre se trace sur le dessus de l’axe.
- **Le réveil envoie la position de départ sans la limiter.** Dans la leçon 18, après le second envoi, la pince reçoit 90 au réveil, même si 90 sort de [fermée ; ouverte], puis elle revient vers sa borne. À ce moment, aucun objet n’est entre les mâchoires. La pose de repos (leçon 19) supprime ce cas. C’est pour cela que les nombres saisis par l’enfant sont relus avec l’adulte avant l’envoi (CS C5).
- **Bornes inversées** (CP 6) : d’après `Math.constrain`, la cible saute alors d’une borne à l’autre. Le servo tremble, et les articulations suivantes de la chaîne ne répondent plus. Le texte dit donc « le bras ne répond plus aux boutons ou un servo tremble sans avancer : OFF, puis vérifie chaque ligne « limiter » » (leçons 17 et 18).
- **Rituel de fin dans la leçon 19** : il se fait d’abord avec le programme de la leçon 18, avant l’envoi de la pose (C10).
- **Voyant** : « vert d’après la fiche : vérifie sur ta carte » (CS S6).
- **Ajouts v3 au-delà des contre-relectures, par prudence** :
  - « Si la séance ne suit pas tout de suite, retirez les piles », à la fin de l’essai D18 ;
  - la relecture des deux angles de la pince avec l’adulte (leçon 18), sur le modèle de CS C5.
- **Formulations ajustées** :
  - CP 7 : « tu t’arrêtes plus près de l’endroit où deux pièces se touchent », au lieu de « de la butée », mot défini seulement en leçon 15 ;
  - CS C4 : « les autres articulations », au lieu de « les autres axes » (CP 1) ;
  - suggestion L11 : « Une fois son servo et son palonnier posés », au lieu de « une fois son servo posé », car la pièce se place à mi-chemin après la pose du servo et avant celle du palonnier ;
  - L3 : la question « Raconte » devient « comment pourrait-on faire aller le palonnier moins vite ? ».
- **Suggestion v1 « Garde ton pas, ou passe à 5 »** : elle tombe à cause de S12, qui fixe le pas de mesure à 5. La leçon 14 l’explique (CP 7).
- **Quiz** : 3 questions par leçon, avec des bonnes réponses réparties sur a, b et c. Chaque explication cite la leçon mot pour mot, dit pourquoi les autres choix sont faux et renvoie à une étape par son titre. En v3 :
  - distracteurs faibles remplacés (`meet-my-arm`, `one-limit`, `wake-up`, `build-the-gripper`, `my-arm-zone`, `my-challenge`) ;
  - `my-challenge` : la question sur la place de la boîte est remplacée par la règle du bras qui bouge seul (CS S8).
  - v4 : nouveau quiz `first-grab` (la pince s’arrête à « fermée », saut au réveil, « OFF tout de suite, même bras levé »). Le quiz `my-challenge` garde ses trois questions.
  - v5 : `elbow-and-my-bounds` Q3 porte sur la marge (150 − 10 = 140) au lieu de la pince ; `my-rest-pose` Q3 porte sur le bouton de la pince ; `first-grab` Q1 a le distracteur « serré le plus fort possible », Q2 cite l’arrêt de la séance (arbitrage v5, point 1) ; `my-challenge` Q1 dit « tu pourras refaire cette leçon pour réessayer », Q2 a le distracteur « A + B pour que le bras aille le chercher ».
- **v5, écarts aux textes des vérifications** :
  - leçon 19 : la vérification du programme (VS C-1) est adaptée : programme de « La pince et mon objet », et l’adulte relit « ses bornes » avec l’enfant, car la pose de repos n’existe pas encore ;
  - leçon 19 : la phrase de VP B3 « celle que tu as choisie pour la base » devient « la base, choisie à la leçon « Les butées de l’épaule » » (VP S5), en une seule phrase ;
  - leçon 21 : les deux phrases « refaire cette leçon » (VS S-2) et « Revoir la leçon » (VP S2) sont réunies dans l’objectif : « Tu pourras refaire cette leçon en entier, avec l’adulte, à une autre séance : rouvre-la avec « Revoir la leçon ». » Le libellé est celui du lecteur (`playerReview`, « Revoir la leçon » / “Review the lesson”) ;
  - leçon 21, anglais : « You say when it is done » devient « You decide when it is a success » (VP S4, note), dans le résumé, le choix et le résultat ;
  - leçon 15 : le calcul garde « Retire ta marge à « plus grand » » sans rappel, car la marge s’y choisit ; le rappel « notée à la leçon « Mesurer mes butées » » (VP S5) est dans les leçons 16 et 17 ;
  - leçon 14 : « Si ce n’est pas la bonne articulation qui bouge » (VS C-2) est inséré avant « Puis OFF » : la phrase finale est gardée pour le cas normal.

## À vérifier en séance réelle

Carte et alimentation (l’adulte seul, avant la première séance sous piles) :

1. 5693 sans palonnier : au démarrage et au premier `set Servo`, seul le servo commandé bouge-t-il ? (le code le dit, V #36).
2. Tension des 4 AA neuves au bornier, à vide et sous un servo qui bouge (environ 6 à 6,4 V attendus).
3. Sens du + au bornier ; rôle du composant « D1 » ; place de la prise d’alimentation « servo-style ».
4. Marquage réel des prises (SV1 à SV8, colonnes GND, V, SIG d’après la fiche), flèche « BBC micro:bit must face this way », couleur du voyant.
5. Redémarrage de la micro:bit quand un axe démarre avec des piles à moitié usées. Après un redémarrage, le programme reste-t-il endormi et l’icône revient-elle (C8) ? Que fait le bras au A + B suivant (remise à zéro de la puce, `secretIncantation`) ?
6. Noms exacts des blocs à l’écran : catégorie « Robotics », « set Servo 1 to … degrees », recherche « robotics » ou « Kitronik ».

Servos et mécanique :

7. Pignons métal ou nylon des MG90S reçus.
8. Palonniers déjà fixés dans des pièces imprimées du MK1 ? (notice, P10).
9. Cran du palonnier et écart au milieu après montage ; trait de feutre lisible sur l’axe d’un MG90S et d’un SG90.
10. Où le bras retombe à OFF, avec quelle force ; la pose de repos correspond-elle au bras retombé, à la marge près ?
11. **Le coude dépend-il de l’épaule** (parallélogramme du MK1, P7) ? L’adulte fait seul l’essai de l’étape adulte de la leçon 18 (D18).
12. Force réelle de la pince SG90 ; un cube en mousse tient-il avec « fermée » à la largeur de l’objet, vue de côté depuis le bord du cercle ?
13. Zones de pincement réelles (parallélogramme, base tournante, engrenages de la pince).
14. Température d’un servo calé 10, 30 et 60 s (thermomètre infrarouge, par l’adulte).
15. Usure et guidage des fils, petite boucle à chaque articulation.
16. Le servo de base porte-t-il le poids du bras (doute de cvknet.de) ?

Table et zone :

17. Rayon réel et longueur des rallonges ; la ficelle accroche-t-elle le bras ? L’interrupteur s’atteint-il sans passer au-dessus du cercle, et d’une main pendant que l’autre tient le bras (adulte) ?

Programme :

18. Le programme de référence écrit dans l’éditeur et compilé, puis essayé au simulateur et sur la carte, leçon par leçon.
19. Le « + » du bloc « si » ajoute-t-il une ligne « sinon si », ou d’abord un « sinon » (leçons 5 et 7) ? Le texte couvre les deux cas, à confirmer.
20. « Dupliquer » sur un « modifier » ou un « set Servo » copie-t-il seulement ce bloc, ou aussi ceux du dessous ?
21. Un appui A + B déclenche-t-il aussi A ou B ? Que fait un appui sur A pendant les pauses du réveil ?
22. Le logo répond-il, micro:bit enfichée dans la 5693 ?
23. Le simulateur accepte-t-il l’extension et le bouton A + B ; 20 clics sur B puis A + B donnent-ils 160 ?
24. Le comptage de 5 en 5 suffit-il à un enfant de 10 ou 11 ans (D14) ? Faut-il l’option B ?

Déroulé :

25. Durée réelle de chaque leçon, surtout 10, 14, 17, 18, 19 et 21 (17,3 à 17,5 minutes estimées).
26. Durée réelle de la recette et des envois de l’adulte (leçons 14 à 17), de la remise des piles avant chaque séance et de l’essai D18.
27. Relecture santé des ajouts de la fiche d’urgence.

En ligne, par l’adulte ou `fact-checker` : licence du MK1 (`thingiverse.com/thing:1015238`, 403 aux outils), nombre exact de pièces ; prix et stock le jour de l’achat ; une conduite officielle française pour un doigt écrasé d’enfant et pour une vis avalée.

## Contrôles faits

- **v2, schéma** : la contre-relecture pédagogique a validé la v2 avec `courseSourceSchema` et `quizSourceSchema` (`promethee-pn`, tsx). Le parcours et les 20 quiz étaient OK, et chaque `module`/`lesson` correspondait au parcours.
- **v4, schéma** : la vérification pédagogique v4 (`robot-arm/verif-pedagogie-v4.md`) a validé la v4 avec `courseSourceSchema` et `quizSourceSchema` (`promethee-pn`, tsx) : le parcours et les 21 quiz étaient OK.
- **v3, v4 et v5** : Node n’est pas installé sur l’hôte, et ce brouillon a été écrit sans Docker. La validation de la v5 par le schéma reste à refaire au versement dans `content/`. Un script Python a vérifié :
  - la structure et les limites du schéma :
    - clés strictes et slugs ;
    - titres de 160 caractères au plus, résumés de 1 000 au plus, consignes de 4 000 au plus (la plus longue, l’étape Sécurité du bras, fait 2 814 caractères) ;
    - de 1 à 30 étapes, autant en français qu’en anglais ;
    - `minutes` entier de 20 au plus, `audience` égale à `{"minAge": 11}` ;
  - les règles du bloc « workshop courses safety frame » :
    - première leçon `meet-my-arm`, avec « fiche d’urgence » et « emergency sheet » dans un titre d’étape ;
    - une étape « Sécurité » (« Safety ») dans chaque leçon, et une dernière étape qui commence par « Résultat attendu. » (« Expected result. ») ;
    - aucune chaîne « 50 °C » ;
    - la conduite d’arrêt mot pour mot, une fois par langue, dans les 21 leçons ;
  - les quiz :
    - 21 fichiers, 3 questions chacun, `module` et `lesson` cohérents, longueurs du schéma ;
    - chaque citation des énoncés, des explications et des bonnes réponses retrouvée mot pour mot dans le texte du parcours, avec la normalisation de `quiz-citations.test.ts`.

## Sources

- **Études et relectures** : `~/.cache/promethee-autonome/robot-arm-etude.md` ; dans `robot-arm/` : `robot-arm-verification.md` (fait foi), `materiel.md`, `logiciel-pedagogie.md`, `securite.md`, `relecture-securite.md`, `relecture-pedagogie.md`, `arbitrage-v2.md` ; `decisions-aurelien.md` (31/12).
- **Kitronik 5693** : [page produit](https://kitronik.co.uk/products/5693-compact-robotics-board-for-bbc-micro-bit) (11+, 8 servos, interrupteur, voyant) ; [fiche technique (Farnell)](https://www.farnell.com/datasheets/3665387.pdf) (6,0 à 10,8 V recommandés, tension des piles transmise aux servos, prises SV1 à SV8 sous « GND V SIG », flèche « BBC micro:bit must face this way », voyant vert).
- **Extension** : [`pxt-kitronik-robotics-board`](https://github.com/KitronikLtd/pxt-kitronik-robotics-board), `robotics.ts` relu le 31/12 : catégorie « Robotics », blocs `set%Servo|to%degrees|degrees`, `stop %Servo`, `turn off all outputs`. La puce n’est initialisée qu’au premier `servoWrite` ; `secretIncantation` la remet à zéro. Carte 5694 écartée : [`pxt-kitronik-i2c-16-servo`](https://github.com/KitronikLtd/pxt-kitronik-i2c-16-servo).
- **MakeCode en français** (traductions approuvées) : [core-strings](https://makecode.microbit.org/api/translations?lang=fr&filename=microbit%2Fcore-strings.json&approved=true) et [strings](https://makecode.microbit.org/api/translations?lang=fr&filename=strings.json&approved=true) ; `Math.constrain` de pxt-common-packages (comportement avec bornes inversées, relu par la relecture pédagogique).
- **micro:bit** : [alimentation](https://tech.microbit.org/hardware/powersupply/), [servo](https://support.microbit.org/support/solutions/articles/19000101864-using-a-servo-with-the-micro-bit), [consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance/).
- **Servos** : [TowerPro SG90](https://www.towerpro.com.tw/product/sg90-7/), [TowerPro MG90S](https://www.towerpro.com.tw/product/mg90s-3/), [Protosupplies SG90](https://protosupplies.com/product/servo-motor-micro-sg90/), [Pololu 16](https://www.pololu.com/blog/16/electrical-characteristics-of-servos-and-introduction-to-the-servo-control-interface) et [17](https://www.pololu.com/blog/17/servo-control-interface-in-detail) (tressaillement à l’allumage).
- **Piles** : [Energizer, Alkaline Handbook](https://data.energizer.com/pdfs/alkaline_appman.pdf) (environ 6,4 V à vide pour 4 piles neuves).
- **Modèle** : [EEZYbotARM MK1](https://www.thingiverse.com/thing:1015238) (403 aux outils) ; [cvknet.de](https://cvknet.de/articles/2025/10/eezybotarm1/) et sa [nomenclature](https://cvknet.de/articles/2025/10/eezybotarm1/bom.txt).
- **Santé et écrans** : [HAS, pile bouton](https://has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton) ; [sante.gouv.fr, piles bouton](https://sante.gouv.fr/piles-bouton-prevention-des-risques-dingestion-par-les-jeunes-enfants) ; [Santé publique France, billes aimantées](https://www.santepubliquefrance.fr/presse/objets-contenant-des-billes-aimantees-a-tenir-hors-de-portee-des-enfants) ; [AAP, blessures du bout des doigts](https://www.healthychildren.org/English/health-issues/injuries-emergencies/Pages/Fingertip-Injuries.aspx) ; [HCSP 2020](https://www.vie-publique.fr/files/rapport/pdf/273315.pdf).
- **Dépôt (lu seulement)** : `packages/contracts/src/curriculum.ts`, `exercise.ts`, `quiz.ts`, `circuit.ts` ; `apps/api/src/modules/curriculum/content-sources.test.ts`, `quiz-citations.test.ts` ; `content/secret-code-box/`, `content/my-first-print/`, `content/pi-arcade/`, `content/bird-feeder-camera/`, `content/plant-watering/`.
