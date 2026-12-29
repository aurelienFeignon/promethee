# Parcours micro:bit : ma veilleuse

Parcours publié (`content/microbit-night-light/`, slug `microbit-night-light`). Rédigé hors du dépôt (version 3 du 24 décembre 2026, après `corrections-v2.md`, `corrections-v3.md` et `securite-verification.md`), révisé et publié avec son premier quiz le 27 décembre 2026 ; chaque leçon a reçu son quiz le 28 décembre 2026. Version publiée : `course.json` de 17f7106 (identique à celui de 6a130a6, publié le 27/12).

Treize leçons de 10 à 15 minutes. L’enfant programme une carte micro:bit V2 dans MakeCode, la fait marcher sur piles, mesure la lumière de sa chambre et choisit son seuil. Il écrit ensuite sa première condition « si … alors … sinon » et installe la carte dans un boîtier en PLA clair, dessiné par l’adulte et imprimé avec lui. Il la personnalise et la présente. **La veilleuse sert le soir en présence de l’adulte et s’éteint au coucher** (piles débranchées ou interrupteur sur OFF). Le texte ne propose pas de la laisser fonctionner toute la nuit.

## Public

- Âge du profil apprenant visé : **10 ans**, donné dans la commande. À confirmer avec la valeur `age` de `GET /api/v1/me` avant publication.
- `audience` : `{ "minAge": 10 }`, sans `maxAge`, comme les parcours imprimante. La leçon officielle « Nightlight » vise 7 à 11 ans, mais la carte n’est pas un jouet : la Fondation ne la conseille pas avant 8 ans. Le minimum de 10 ans vient de la leçon d’impression.
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Termes définis à leur première apparition : programme, LED, capteur, éditeur, simulateur, boucle, sachet antistatique, milliseconde, WebUSB, fichier .hex, niveau d’intensité lumineuse, seuil, condition, signe <, entrée, sortie.

## Prérequis conseillés, sans blocage

- **« Ma première impression »** pour `print-the-case` : trancheur réglé, envoi, cadre « adulte opérateur, enfant copilote », fiche d’urgence. Cité dans le résumé du parcours et dans l’étape adulte de la leçon.
- **Un fichier de boîtier dessiné et essayé par l’adulte** (voir « Boîtier »). Sans lui, le module 3 ne se fait pas.
- La leçon 1 d’« Électronique — Les fondamentaux » (`closed-circuit`), conseillée par la carte des contenus, n’est pas citée : ce parcours vise 10 ans et plus, comme `minAge`.

## Plan

Mots lus par l’enfant : texte français des étapes, sans les étapes ni les paragraphes « Pour l’adulte ». Les titres d’étapes sont comptés à part (entre parenthèses). Objectif de la relecture : ≤ 500 mots.

| Module             | Leçon                                                           |  Durée | Mots enfant (+ titres) | Objectif observable                                                                                    | Liberté                                         |
| ------------------ | --------------------------------------------------------------- | -----: | ---------------------: | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Faire connaissance | `meet-the-board` : Découvrir la carte                           | 10 min |              375 (+25) | Nommer boutons A et B, 25 LED, prise USB, connecteur ; LED = capteur de lumière                        | Nom de la veilleuse (sans prénom)               |
|                    | `open-makecode` : Ouvrir MakeCode et son simulateur             | 10 min |              353 (+23) | Projet `veilleuse` sans compte, icône affichée dans le simulateur                                      | Icône                                           |
|                    | `draw-with-leds` : Dessiner avec les LED                        | 15 min |              277 (+23) | Dessin qui clignote (« toujours », « montrer LEDs », « effacer l’écran », « pause (ms) »)              | Dessin, pause de 200 à 1 000 ms                 |
|                    | `send-to-the-board` : Envoyer sur la carte                      | 15 min |              403 (+39) | Programme sur la vraie carte par WebUSB, associé avec l’adulte, ou « Télécharger en tant que fichier » | Dessin ou icône à envoyer                       |
|                    | `run-on-batteries` : Faire marcher la carte sur piles           | 15 min |              465 (+28) | 2 AAA posées avec l’adulte à côté, carte allumée sans ordinateur, connecteur pincé                     | À qui montrer la carte allumée                  |
| Sentir la lumière  | `read-the-light` : Lire la lumière                              | 15 min |              392 (+37) | Niveau 0–255 sur la carte sur piles, qui baisse sous la main et monte près de la fenêtre               | Trois endroits                                  |
|                    | `choose-my-threshold` : Mesurer ma chambre et choisir mon seuil | 15 min |              388 (+25) | Mesure de jour et du soir sans ordinateur ; seuil entre les deux, justifié                             | **Le seuil**                                    |
|                    | `if-dark-then-light` : S’il fait noir, j’allume                 | 15 min |              454 (+30) | `toujours / si niveau < seuil alors montrer LEDs sinon effacer l’écran / pause (ms) 1000`              | Ajuster le seuil                                |
| Ma veilleuse       | `print-the-case` : Imprimer le boîtier                          | 15 min |              452 (+26) | Boîtier lancé par l’adulte après la liste complète 45/40 °C, première couche continue                  | **Couleur**, prédiction                         |
|                    | `assemble-my-night-light` : Monter ma veilleuse                 | 15 min |              427 (+32) | Boîtier décollé à froid par l’adulte, carte posée puis piles branchées, essai dans le noir             | Emplacement (surface dure, loin rideaux et eau) |
|                    | `tune-my-night-light` : Régler ma veilleuse                     | 10 min |              340 (+24) | Seuil corrigé à l’essai à travers le boîtier ; luminosité 1–255 facultative                            | Seuil, luminosité                               |
|                    | `make-it-mine` : Personnaliser ma veilleuse                     | 15 min |              444 (+29) | Au moins un changement choisi, testé dans le simulateur puis sur la carte                              | **Motif**, luminosité, seuil, idée libre        |
|                    | `present-my-night-light` : Présenter ma veilleuse               | 15 min |              374 (+23) | Expliquer entrée, condition, sortie à la personne choisie                                              | Public, ordre                                   |

**Total : 180 min**, soit 3 h (10 × 15 + 3 × 10). Les étapes « Pour l’adulte, avant la séance » (`meet-the-board`, `print-the-case`) ne comptent pas dans la durée. L’impression se fait entre `print-the-case` et `assemble-my-night-light`. La mesure du soir dure environ 2 minutes, sans écran. Toutes les leçons sont sous 500 mots lus par l’enfant, titres compris (au plus 493 pour `run-on-batteries`).

Modules : `get-to-know-the-board` (5 leçons), `sense-the-light` (3), `my-night-light` (5).

### Changements de la v3

- **Découpages** : `meet-the-board` (carte, 10 min, sans logo, broches ni bouton de remise à zéro) et `open-makecode` (10 min) ; `assemble-my-night-light` (monter, 15 min) et `tune-my-night-light` (régler, 10 min) ; `run-on-batteries` passe à 15 min.
- **Coupe commune A** (prise en main) : version complète dans `meet-the-board`, version courte ailleurs (« Touche d’abord un objet en métal, comme à la première leçon… »).
- **Coupe commune B** (posture) : version complète dans `open-makecode` et `draw-with-leds`, version courte ailleurs. La phrase « au moins une heure avant d’aller te coucher » est identique dans `open-makecode`, `draw-with-leds` et `make-it-mine`.
- **Notes adulte** : collecte des piles (jamais à la poubelle), changement des deux piles ensemble, retrait si la veilleuse ne sert pas plusieurs jours, mention de l’adulte sur le lancement de l’impression (l’enfant choisit le fichier avec l’adulte et en lit le nom ; seul l’adulte touche l’écran de la machine, de l’icône Fichiers jusqu’au lancement ; l’enfant ne touche ni l’écran ni les boutons de la machine et regarde à distance : décision du 26/12/2026), photo de la veilleuse. Pour `print-the-case`, l’arrêt et la relance passent dans le paragraphe adulte, avec la liste complète 45/40 °C conservée juste à côté.
- **Ordre des gestes** : « Pose la carte dans le boîtier, l’écran de LED tourné vers le dessus, puis branche les piles » ; « Débranche les piles, puis sors la carte du boîtier » ; « remets la carte dans le boîtier, puis rebranche les piles ».
- **Note épilepsie** (bloquant) : elle cite toutes les leçons qui peuvent faire clignoter les LED (« Dessiner avec les LED », « Envoyer sur la carte », « Faire marcher la carte sur piles », « Lire la lumière », « S’il fait noir, j’allume », « Mesurer ma chambre et choisir mon seuil », « Monter ma veilleuse », « Régler ma veilleuse », « Personnaliser ma veilleuse », « Présenter ma veilleuse »), « moins de 2 fois par seconde ».
- **Extinction au coucher** dans la note de la leçon 1 : « on l’éteint au coucher, piles débranchées ou interrupteur sur OFF ».
- **Libellés** : « clique sur Connexion (ou « Connecter » : vérifie sur ton écran) ». L’anglais cite le message d’échec (« Connection failed »).
- **Raccourcis** : objectifs en une phrase, explications répétées (WebUSB, .hex, condition, premier nombre à 0), résultats attendus sans listes de blocs ni dépannage redondant.
- **Non coupés** :
  - conduite d’arrêt mot pour mot ;
  - règles des piles avec la raison de l’absence de pile bouton ;
  - règles 1 à 3 de l’imprimante et liste avant lancement et relance ;
  - phrase « une heure » ;
  - paragraphe « Ta veilleuse sert le soir… » ;
  - attributions à la Fondation ;
  - « Partager » et « Se connecter » ;
  - la lampe en entier : « sans toucher l’ampoule ni l’abat-jour : une ampoule allumée peut être très chaude » ;
  - « fenêtre fermée ».

### Rappel des changements de la v2

Découpage de l’ancienne leçon 3 en envoi et piles, et de l’ancienne leçon 9 en personnalisation et présentation. WebUSB en méthode principale. Boîtier dessiné par l’adulte. Conduite d’arrêt. Option B pour le soir. Pause de 1 000 ms. Plus de renvoi du programme `mesure-lumiere` au montage.

### Gabarit

« Objectif » (avec une note « Pour l’adulte »), « Sécurité : … », l’activité, « À toi de choisir », « Garder la preuve », puis « Vérifier le résultat ». Cette dernière consigne commence par « Résultat attendu. » et finit par une question « Raconte à l’adulte, si tu veux » non notée. `meet-the-board` et `print-the-case` commencent par une étape « Pour l’adulte, avant la séance : … ».

## Programme de référence

```
au démarrage
  (facultatif, `tune-my-night-light` ou `make-it-mine`) spécifier la luminosité [1 à 255]
toujours
  si  niveau d’intensité lumineuse < [seuil]  alors
    montrer LEDs (25 LED ou motif de l’enfant)
  sinon
    effacer l’écran
  pause (ms) 1000
```

Programme de mesure `mesure-lumiere` (EN `light-meter`) : `toujours → montrer nombre (niveau d’intensité lumineuse)`.

La pause de 1 000 ms limite la veilleuse à moins d’un changement par seconde quand la lumière est proche du seuil, ou en cas de reflet dans le boîtier. Les clignotements des leçons restent sous 2 par seconde : 400 ms incluses dans « montrer LEDs », plus une pause de 200 à 1 000 ms. Le seuil WCAG est de 3 flashs par seconde.

## Boîtier

**Prométhée ne fournit pas le fichier.** L’étape « Pour l’adulte, avant la séance : le fichier du boîtier et l’imprimante » demande à l’adulte de le dessiner dans FreeCAD :

- intérieur d’au moins 56 × 46 mm (la carte mesure 51,6 × 42 × 11,65 mm) ;
- un logement pour le boîtier à piles, mesuré ;
- un passage de fil sans arête vive ;
- un dessus d’environ 1,2 mm ;
- des aérations ;
- le connecteur ou l’interrupteur accessible sans sortir la carte alimentée.

Il l’imprime une première fois, vérifie que tout entre sans forcer, puis le dépose dans la bibliothèque sous le nom `boitier-veilleuse.stl`. « Sans ce fichier vérifié, ne faites pas cette leçon. » **Le module 3 n’est publiable qu’après un essai réel** de ce boîtier, du montage et de la veilleuse dans le noir.

## Matériel et coût

| Matériel                                                    | Coût indicatif                         | Remarque                                                                                    |
| ----------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| micro:bit V2 en pack Go                                     | environ 27 à 30 € (carte des contenus) | Contenu supposé : carte, câble USB, boîtier 2 × AAA, 2 piles. **À confirmer dans la boîte** |
| Boîtier à piles avec interrupteur (conseillé)               | à confirmer                            | La boutique officielle vend les deux versions                                               |
| 2 piles AAA alcalines de rechange                           | quelques euros                         | La Fondation demande des piles alcalines ou zinc, jamais rechargeables ; ici, alcalines     |
| Ordinateur avec Chrome ou Edge                              | existant                               | WebUSB : Chrome ou Edge 79 et plus ; « Télécharger en tant que fichier » en recours         |
| PLA blanc ou naturel, CC2, trancheur, FreeCAD pour l’adulte | existants                              | Ceux de `my-first-print`                                                                    |
| Gants de ménage, sachet fermé                               | déjà à la maison                       | Pour une pile qui coule                                                                     |
| Carnet d’atelier papier, crayon, fiche d’urgence papier     | existants                              |                                                                                             |

## Sécurité

La consigne la plus prudente l’emporte, sans assouplissement. Chaque leçon a une étape « Sécurité : … ». Les mots « sûr », « sans danger », « safe », « vite » et « 50 °C » sont absents.

- **Carte** : version complète dans `meet-the-board`, coupe A ailleurs. Toucher un objet en métal avant chaque manipulation ; la tenir par les bords ; carte allumée touchée le moins possible ; jamais les mains mouillées ni près d’un verre d’eau ; aucun objet métallique dessus (« brûlure ou feu », Fondation) ; rangée dans son sachet antistatique ; pas branchée sans surveillance ; hors de portée des moins de 8 ans.
- **Conduite d’arrêt pour l’enfant**, dans chaque étape Sécurité où l’on manipule la carte : « Si la carte, les piles ou leur fil deviennent chauds, sentent bizarre ou fument, ou si une pile a coulé (poudre blanche, liquide, pile gonflée) : ne touche plus rien, éloigne-toi et appelle l’adulte. Le liquide d’une pile qui coule brûle la peau et les yeux. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. »
- **Conduite de l’adulte** (`meet-the-board` avant la séance, résumée dans `run-on-batteries`) :
  - chauffe : débrancher en pinçant ou mettre l’interrupteur sur OFF, sans tirer les fils ni se brûler ; poser sur une surface dure loin du lit et des tissus ; fumée qui continue ou flamme : ligne « Flammes » de la fiche ; ne réutiliser ni la carte ni les piles ;
  - fuite : gants de ménage, sachet fermé, mains lavées ; peau rincée à l’eau tiède au moins 15 minutes, puis savon, et consulter si la peau reste rouge ou douloureuse ; œil rincé au moins 15 minutes, paupières ouvertes (ligne « Produit dans l’œil »), puis avis médical immédiat, centre antipoison ou 15 ;
  - **pile avalée, quelle qu’elle soit** : le 15 immédiatement, rien à boire ni à manger, ne pas faire vomir, garder l’emballage.

  **La conduite en cas de chauffe est une prudence de l’atelier, à confirmer par Aurélien** : aucune source officielle ne la décrit.

- **Piles** (`run-on-batteries`) : seulement deux AAA ; pas de pile bouton, en une phrase (« petite et brillante, un enfant plus jeune pourrait l’avaler ») ; jamais à la bouche (« une pile avalée peut brûler à l’intérieur du corps ») ; jamais au feu ; alcalines ; deux piles changées ensemble, de la même sorte ; pas de métal entre les bornes ; collecte. Les piles sont posées la première fois avec l’adulte à côté. On les débranche avant l’USB, et on pince le connecteur « comme le demande la Fondation » (« tu pourrais abîmer les fils », sans raison prêtée à la Fondation). Collecte, changement des deux piles ensemble et retrait si la veilleuse ne sert pas plusieurs jours sont dans des notes pour l’adulte. Ordre des gestes : carte posée dans le boîtier puis piles branchées ; piles débranchées puis carte sortie.
- **Pas de secteur** : USB de l’ordinateur ou piles. Pas de port USB de charge (souvent marqué d’un éclair ou « SS ») ni de batterie portable.
- **Usage le soir** (option prudente, décision 27) : allumée le soir avec l’adulte, éteinte au coucher. Emplacement : table de nuit ou étagère, surface dure, loin des rideaux, du radiateur, de la fenêtre au soleil et du verre d’eau, jamais dans le lit ni sous la couette. La note pour l’adulte de `make-it-mine` demande de toucher le boîtier les premières fois et, s’il est tiède, de retirer les piles et de ne plus l’utiliser.
- **Écran** : « l’écran à environ une longueur de bras » ; « à la fin de la séance, lève-toi et regarde loin par la fenêtre ». La durée de 15 minutes n’est plus présentée comme une règle de santé. Le soir, la même phrase figure dans `open-makecode`, `draw-with-leds` et `make-it-mine` : « arrête l’écran au moins une heure avant d’aller te coucher » (HCSP 2020, carnet de santé 2025). La mesure du soir se fait sans ordinateur.
- **Épilepsie photosensible** : question à l’adulte dans `meet-the-board`, qui liste les huit leçons qui peuvent faire clignoter les LED. Avis du médecin avant ces leçons, arrêt en cas de malaise. Rien n’est enregistré.
- **Lumière** (`read-the-light`) : fenêtre fermée ; « sans toucher l’ampoule ni l’abat-jour : une ampoule allumée peut être très chaude » ; ne regarder ni le soleil ni une lampe de près.
- **Imprimante** (`print-the-case`, `assemble-my-night-light`) :
  - règles lues comme dans `my-first-print`, règle 3 complète (« on ne relance rien pendant la séance »), et « Je me brûle ou j’ai quelque chose dans l’œil : je le dis tout de suite. Ce n’est jamais une faute. » ;
  - liste complète avant le lancement et avant toute relance : buse sous 45 °C, plateau sous 40 °C, tôle propre face texturée en haut, porte fermée, mains dehors, adulte devant ;
  - lunettes et pince comme dans `unbox-my-object` ;
  - titres exacts « Charger et décharger le PLA » / « Load and unload PLA », dans le parcours « Premiers pas avec l’imprimante 3D — Centauri Carbon 2 ».
- **Fiche d’urgence** : non recopiée. Elle est vérifiée dans `meet-the-board`, dans l’étape dont le titre contient « fiche d’urgence » (règle du test), et dans `print-the-case`.

## Vie privée et absence de notation

- MakeCode est un **service en ligne** qui fonctionne sans compte. L’enfant ne clique ni sur « Se connecter » ni sur « Partager », qui met le projet sur Internet. Les projets restent dans le navigateur. Aucune donnée personnelle n’est demandée. Les cookies et la télémétrie de MakeCode sont **à confirmer**.
- Noms sans prénom : `veilleuse` et `mesure-lumiere` (EN `nightlight` et `light-meter`).
- Photo facultative : la veilleuse seule, sans visage, sans prénom ni élément de la chambre, gardée sur l’appareil de l’adulte.
- Présentation devant la personne choisie, éventuellement l’adulte seul. Personne ne note. Pas de points, de série, de compte à rebours ni de comparaison. Le seuil d’exemple a été retiré pour ne pas orienter le choix.

## Contrôles faits

- **Validation Zod faite** le 24 décembre 2026 avec `promethee-pn` et `tsx` : `courseSourceSchema` importé depuis `packages/contracts/src/curriculum.ts`, sur une copie temporaire dans `.claude/tmp-microbit/`, supprimée ensuite. Les règles du test `adult-operated printer courses safety frame` passent aussi :
  - `audience` = `{ minAge: 10 }` ;
  - première leçon `meet-the-board`, avec « fiche d’urgence » / « emergency sheet » dans un titre d’étape ;
  - aucun « 50 °C » ;
  - `minutes` ≤ 15 ;
  - une étape « Sécurité… » par leçon ;
  - dernière consigne commençant par « Résultat attendu. ».

  Résultat de la v3 : `OK: schema + safety frame, 13 lessons, 180 min`.

- Le script Python a vérifié en plus : JSON valide, parité FR/EN des étapes et des nombres (seul écart : « moins de 2 fois » / « less than twice »), étape « Safety… » en anglais, mots interdits. Consigne la plus longue : 3 264 caractères (avant-séance de `meet-the-board`). Mots comptés par un script : paragraphes « Pour l’adulte » exclus.

## À confirmer

1. **Âge** : `age` = 10 dans `GET /api/v1/me`.
2. **Libellés MakeCode en français** :
   - corrigés par la relecture : « Entrée », « LED », « spécifier la luminosité », « effacer l’écran » dans Base, dépôt « à la place de vrai » ;
   - restent à confirmer à l’écran : « montrer l’icône », « montrer nombre », « si vrai alors … sinon », la section « … plus » de LED, Nouveau projet, Créer, Mes projets, Se connecter, Partager ;
   - WebUSB : Suivant, Associer, **Connexion ou « Connecter » selon la version** (le texte demande de vérifier à l’écran), « Connecté à micro:bit », « Échec de connexion » / « Connection failed » ;
   - menu à droite de Télécharger › « Télécharger en tant que fichier » / « Download as File ».
3. **Simulateur** : forme du réglage de lumière (le texte ne décrit plus sa position). La luminosité n’y est pas visible.
4. **Pack Go** : contenu de la boîte, présence d’un interrupteur, sachet antistatique fourni. Voyant jaune pendant la copie sur V2.
5. **Boîtier** : essai réel du fichier, effet du PLA sur le capteur, oscillation dans le noir avec et sans la pause de 1 000 ms, lisibilité du motif à travers le dessus de 1,2 mm.
6. **Chauffe** : conduite de l’atelier à confirmer par Aurélien (aucune source officielle).
7. **Pile avalée, quelle qu’elle soit → le 15** : règle prudente, sans recommandation française propre aux piles cylindriques. À faire relire par un professionnel de santé. Il reste aussi à décider si la ligne « pile bouton » de la fiche canonique devient « pile avalée (bouton ou autre) ».
8. **Retrait des piles en cas de non-usage prolongé** et **collecte des piles** : pratiques courantes, non sourcées dans une source primaire.
9. **Cookies et télémétrie de MakeCode**.
10. **Durées réelles** des 13 leçons, surtout `run-on-batteries` (465 mots), `if-dark-then-light` (454) et `print-the-case` (452).

## Doutes à trancher

- **Usage la nuit (décision 27 de `decisions-aurelien.md`)** : **option B (retenue) : allumée le soir avec l’adulte, éteinte au coucher.** Option A : nuit entière, décidée par l’adulte avec des consignes (aérations, surface dure, boîtier touché les premières nuits). Option C : un autre projet sans usage nocturne. Si A était choisie, il faudrait réécrire la note de `make-it-mine` et l’étape « Où vit ta veilleuse » avec `--revise-from`. Question ouverte auprès de la Fondation : sa consigne « unsupervised » vise-t-elle aussi le boîtier à piles ?
- **Qui dessine le boîtier à terme** : l’adulte (v2), ou une future leçon FreeCAD pour l’enfant (découpe lune ou étoile).
- **Choix de la couleur avant `print-the-case`** : le changement de bobine est un geste d’adulte. Autre possibilité : déplacer ce choix en fin de `if-dark-then-light`.
- **Noms de projet différents selon la langue**.
- **Suite** : « micro:bit : capteurs et jeux » n’existe pas encore. Il faudra la citer avec `--revise-from` une fois publiée.

## Publication

Publié. Toute révision passe par `pnpm content:publish content/microbit-night-light/course.json --revise-from <version publiée>`, sans changer ni les titres, ni l’ordre, ni le nombre d’étapes, puis par `pnpm content:publish-quiz microbit-night-light content/microbit-night-light/quizzes/<leçon>.json --revise` pour chaque quiz modifié. La décision appartient à Aurélien, après `pedagogy-reviewer` et, pour une étape pratique, `safety-reviewer`. `print-the-case` dépend de `my-first-print`, déjà publié.

## Schémas

Dix schémas SVG dans `figures/` (variantes `-en`), déclarés par le champ `figure` des étapes, sans aucune copie de l’interface de MakeCode : la carte tenue par les bords et la clé posée dessus, barrée (`meet-the-board`, étape 3) ; l’écran de 5 × 5 LED entre les boutons A et B (étape 4), les LED comme capteur de lumière (étape 5) ; la prise USB tenue, le fil tiré barré (`send-to-the-board`, étape 8) ; le bout plat contre le ressort (`run-on-batteries`, étape 3) et le connecteur pincé, les fils tirés barrés (étape 5) ; un seuil sans valeur, « noir » dessous et « clair » dessus (`choose-my-threshold`, étape 1) ; la phrase du programme en schéma (`if-dark-then-light`, étape 3) ; la carte écran vers le dessus dans le boîtier, fil libre (`assemble-my-night-light`, étape 4) ; la table de nuit, et le lit barré (`make-it-mine`, étape 6). Le connecteur des piles est au dos de la carte, sur le bord du haut, après le petit bouton de réinitialisation (Micro:bit Educational Foundation, visite de la carte en texte, microbit.org/accessibility/full-text-tour) : `meet-the-board` étape 4 le dit, et le schéma du montage le place au dos, près d’un bord.

La même révision change trois textes, sans toucher aux titres, à l’ordre ni au nombre d’étapes : `meet-the-board` étape 4 (place de la prise USB et du connecteur des piles), `run-on-batteries` étape 5 (« S’il résiste, remue-le doucement, sans forcer. », support.microbit.org, article 19000013982) et `assemble-my-night-light` étape 6 (liste des endroits alignée sur `make-it-mine`, « jamais dans le lit »). Aucune phrase citée par un quiz ne change : aucun quiz n’est à republier. Procédure, sur décision d’Aurélien et après relecture :

1. `git show 17f7106:content/microbit-night-light/course.json > data/microbit-night-light-avant.json` ;
2. `pnpm content:publish content/microbit-night-light/course.json --revise-from data/microbit-night-light-avant.json`.

Les téléphones doivent avoir l’APK qui affiche les schémas.

## Quiz

Décision d’Aurélien : chaque leçon qui ouvre un outil de l’atelier reçoit un quiz de 3 questions à 3 choix. L’outil s’ouvre quand l’enfant a les 3 bonnes réponses dans la même tentative. Les réessais sont illimités, sans score ni compte à rebours, et l’explication s’affiche pour chaque réponse fausse.

Les fichiers sont dans `quizzes/<leçon>.json` (`module`, `lesson`, `questions` : `correct`, puis `fr` et `en` avec `prompt`, `choices` a/b/c et `explanation`). Limites : 300 caractères pour l’énoncé et chaque choix, 1 200 pour l’explication. Les fichiers de quiz ne modifient pas `course.json`. En revanche, le parcours lui-même a changé (conduite « pile chaude », plus bas), et le quiz de `run-on-batteries` en cite le nouveau texte. Ordre de mise en production : réviser d’abord `microbit-night-light` avec `pnpm content:publish content/microbit-night-light/course.json --revise-from <version publiée>`, puis publier le quiz avec `pnpm content:publish-quiz microbit-night-light content/microbit-night-light/quizzes/run-on-batteries.json`. Publié le 27 décembre 2026.

Règles suivies : les questions ne portent que sur le texte publié de la leçon, d’abord les règles de sécurité et les rôles (qui fait quoi, conduite d’arrêt), puis une notion technique. Une seule bonne réponse, des distracteurs plausibles mais contredits par la leçon, pas de piège de formulation. La bonne réponse change de position. L’explication cite la règle mot pour mot, dit pourquoi les autres choix ne conviennent pas, nomme l’étape à relire et finit par « Ce n’est pas grave ». Le texte anglais suit le texte anglais publié de la leçon.

| Leçon              | Question                                                                          | Bonne réponse |
| ------------------ | --------------------------------------------------------------------------------- | :-----------: |
| `run-on-batteries` | Carte ou piles chaudes (« ne touche plus rien, éloigne-toi et appelle l’adulte ») |       a       |
|                    | Avant de brancher le câble USB (débrancher les piles en pinçant le connecteur)    |       c       |
|                    | Sens des piles (le –, bout plat, contre le ressort)                               |       b       |

La conduite « pile chaude » des dix étapes Sécurité du parcours est alignée sur `electrical-safety` : « ne touche plus rien, éloigne-toi et appelle l’adulte » (« stop touching anything, move away and call the adult »). Titres et ordre des étapes inchangés : si le parcours est déjà publié, ce changement passe par `--revise-from`.

## Sources

Consultées le 24 décembre 2026.

Internes : `corrections-v3.md`, `corrections-v2.md` et `securite-verification.md` (ce dossier), `maker-carte-contenus.md` (4.5), `pedagogie-principes.md`, `decisions-aurelien.md` (27, 28), `fiche-urgence-verification.md` ; parcours `content/my-first-print`, `content/3d-printer-start`, `content/custom-object`, `content/music-first-steps` ; `courseSourceSchema` et `content-sources.test.ts`.

Externes :

- MakeCode : [First Lessons](https://makecode.microbit.org/microbit-org/first-lessons), [light level](https://makecode.microbit.org/reference/input/light-level) (0 à 255, mesure par les LED, première lecture à 0), [if](https://makecode.microbit.org/blocks/logic/if), [show leds](https://makecode.microbit.org/reference/basic/show-leds) (400 ms en blocs), [transfert USB](https://makecode.microbit.org/device/usb), [WebUSB](https://makecode.microbit.org/device/usb/webusb) (Chrome ou Edge 79+, Download › Next › Pair › « BBC micro:bit CMSIS-DAP » › Connect), [enregistrement](https://makecode.microbit.org/save) (stockage local du navigateur).
- Fondation micro:bit : [leçon Nightlight](https://microbit.org/teach/lessons/nightlight/) (7-11 ans, exercice de classe), [sécurité](https://microbit.org/get-started/user-guide/safety/), [consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance/) (bords, électricité statique, métal, piles alcalines ou zinc, pas de mélange, polarité, connecteur pincé, moins de 8 ans, pas sans surveillance, pas de port de charge ni de batterie portable, pièce aérée), [fonctions en détail](https://microbit.org/get-started/user-guide/features-in-depth/), [conformité](https://microbit.org/compliance/) (« not a toy »), [achat](https://microbit.org/buy/) (boîtiers avec ou sans interrupteur). Ajoutées pour les schémas (relecture du 29 décembre 2026, non revérifiées ici) : [visite de la carte en texte](https://microbit.org/accessibility/full-text-tour/) (connecteur des piles au dos, sur le bord du haut, après le bouton de réinitialisation) ; support micro:bit, article 19000013982 (connecteur qui résiste : le remuer doucement).
- micro:bit, fiches techniques : [alimentation](https://tech.microbit.org/hardware/power-supply/) (USB et piles peuvent être branchés en même temps, diode) ; [schéma](https://tech.microbit.org/hardware/schematic/) (51,60 × 42,00 × 11,65 mm, JST PH).
- Piles (via `securite-verification.md`) : INRS FicheTox 35, FDS Energizer alcalines (FR, 2026), PSDS Duracell 2025, MedlinePlus, Vidal, NHS, HAS (pile bouton).
- Écrans : HCSP, « Effets de l’exposition des enfants et des jeunes aux écrans » (janvier 2020) ; solidarites.gouv.fr (carnet de santé 2025) ; AAO (longueur de bras).
- Veilleuses : AAP, healthychildren.org (loin des rideaux et de la literie). Épilepsie : Epilepsy Society ; W3C WCAG 2.3.1.
- Imprimante et fiche d’urgence : mêmes sources que `content/my-first-print/README.md`, non revérifiées ici.
