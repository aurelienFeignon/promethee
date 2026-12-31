# Mon tampon (`stamp-maker`)

Statut : **brouillon, non publié**. Avant toute publication, il faut :

- les relectures `pedagogy-reviewer`, `safety-reviewer` et `fact-checker` ;
- la relecture santé des lignes encre ;
- des essais sur la Centauri Carbon 2 avec l’encreur réel ;
- le GO d’Aurélien.

Les notes de travail (études, vérification, synthèse) sont hors dépôt, dans `~/.cache/promethee-autonome/` (dossier `stamp-maker/` et fichier `stamp-maker-etude.md`).

L’enfant fabrique son propre tampon et comprend pourquoi le dessin d’un tampon est à l’envers. Le parcours suit ces étapes :

1. il dessine ses motifs sur papier ;
2. il découvre le miroir contre une vitre ;
3. il modélise un tampon de lettres dans le trancheur qu’il connaît déjà ;
4. l’adulte l’imprime en PLA ;
5. le PLA dur marque mal : il fabrique donc aussi une face en mousse EVA aux ciseaux à bouts ronds, puis compare les deux empreintes ;
6. il tamponne une carte ou un marque-page, qu’il offre à la main.

Aucun nouveau logiciel, aucune nouvelle matière d’impression, aucune lame pour l’enfant.

## Public

- Âge du profil : **10 ans**, âge saisi à l’inscription de l’enfant.
- `audience` : `{"minAge": 10}`, sans `maxAge`, car le test compare avec `toEqual({ minAge })`. C’est l’âge de « Ma première impression », prérequis conseillé, qui a le même cadre d’impression.
- Lecture :
  - phrases courtes, tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte » ;
  - termes définis à leur première apparition : motif et croquis (leçon 1), relief (3), symétrie et racine de la clé (4), empreinte (7), dos de la mousse (8), composer (11) ;
  - « Ink up and stamp » est le titre anglais de la leçon 7, pour ne pas répéter celui du module 3 (« Ink and stamp »).
- Prérequis conseillé, non bloquant : « Ma première impression » (cube, `Redimensionner`, `Texte en relief`, export du G-code). Il est écrit dans le résumé du parcours, comme pour `custom-object`. Sans ce prérequis, la note adulte de la leçon 1 conseille de prévoir plus de temps aux leçons 3 et 4, et la leçon 4 propose une prédiction sans porte-clés (moins ou plus d’une heure).

## Plan

11 leçons en 4 modules. Chaque leçon apporte une seule nouveauté et laisse un choix à l’enfant, sans score. L’impression et l’encre sont coupées en deux leçons chacune, pour tenir les durées sans retirer de texte de sécurité.

|  N° | Module                 | Leçon                  | Titre FR                          | Nouveauté                                                                                                                                   | Choix de l’enfant                                             |
| --: | ---------------------- | ---------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
|   1 | `my-pattern`           | `my-stamp-idea`        | Dessiner mes motifs               | Formes pleines, traits d’au moins 1,5 mm                                                                                                    | Ses lettres (1 à 3 caractères) et sa forme, avant de dessiner |
|   2 |                        | `mirror-my-stamp`      | Le miroir du tampon               | Un tampon retourne son dessin : à l’envers sur la face, à l’endroit sur le papier                                                           | La lettre test : F, R ou G                                    |
|   3 | `from-screen-to-stamp` | `model-my-stamp`       | Modéliser mon tampon              | Le relief : seul le dessus touche l’encre                                                                                                   | La police et la place des lettres                             |
|   4 |                        | `mirror-in-the-slicer` | Retourner et exporter             | `Symétrie › Le long de l’axe X`                                                                                                             | Sa prédiction de durée                                        |
|   5 |                        | `prepare-the-print`    | Préparer l’impression             | Préparer sans lancer : le cadre de l’imprimante et la check-list de l’atelier (trouver le fichier est repris de « Ma première impression ») | La couleur du PLA ou de la gommette                           |
|   6 |                        | `print-my-stamp`       | L’adulte lance l’impression       | Réemploi de « Ma première impression » : lancer et surveiller deux pièces                                                                   | Le bloc à surveiller                                          |
|   7 | `ink-and-stamp`        | `ink-my-stamp`         | Encrer et tamponner               | Le geste du tampon                                                                                                                          | La couleur d’encre et le papier                               |
|   8 |                        | `foam-face`            | Une face en mousse                | Tracer au dos : la forme collée est retournée                                                                                               | Garder sa forme ou en prendre une plus simple                 |
|   9 |                        | `hard-or-soft`         | Dur ou souple                     | Comparer avec le même geste                                                                                                                 | Le tampon essayé en premier, la couleur d’encre               |
|  10 |                        | `clean-my-stamp`       | Nettoyer et ranger                | Eau froide ou tiède : le PLA se déforme vers 55 °C                                                                                          | Où ranger les tampons et l’encreur                            |
|  11 | `my-project`           | `my-stamp-card`        | Mon projet : carte ou marque-page | Composer : répéter, alterner, laisser de l’espace                                                                                           | Carte ou marque-page, et à qui l’offrir                       |

Chaque leçon suit la forme de `custom-object` :

1. « Objectif », avec sa note « Pour l’adulte » ;
2. une étape « Sécurité : … » ;
3. l’activité ;
4. « À toi de choisir » ;
5. « Garder la preuve » ;
6. « Vérifier le résultat », qui commence par « Résultat attendu. » et finit par une question « Raconte » non notée.

Quelques leçons ont en plus des étapes adultes :

- la leçon 1 commence par quatre étapes « Pour l’adulte, avant la séance » : la fiche d’urgence, ses lignes encre, le matériel et l’atelier ;
- les leçons 6, 7 et 11 ont chacune une étape adulte avant la séance : l’asthme (6), décoller les blocs (7), préparer le papier et son rôle (11) ;
- les leçons 7, 9 et 11 ont, juste avant « Objectif », l’étape « Pour l’adulte, avant d’ouvrir l’encreur : la question allergie » ; la leçon 10 a la variante « Pour l’adulte, avant de toucher les tampons encrés : la question allergie ». Ces étapes comptent dans la durée.

Dans la leçon 6, deux étapes portent sur la sécurité :

- « Sécurité : avant de lancer », courte, vient en 2ᵉ position, juste après « Objectif » et avant le lancement : écran, tôle, porte, mains, adulte devant la machine, pas d’écran ni de bouton pour l’enfant, conduite fumée et flamme ;
- « Sécurité : porte fermée, l’adulte aux commandes », le cadre complet lu en leçon 5, est relu pendant la chauffe. L’« Objectif » de la leçon 6 annonce cet ordre.

Les leçons 5 et 6 se suivent le même jour, avec une courte pause possible entre les deux. L’écran est revenu à l’accueil, et personne ne touche la machine pendant la pause. Au retour, si l’écran montre une impression en cours, l’adulte l’arrête et suit l’étape « Si la première couche se décolle » de la leçon 6 : cela compte comme la seule relance du jour. Si elles sont faites à des jours différents, la leçon 6 demande de refaire d’abord la leçon 5.

### Objectifs observables

1. `my-stamp-idea` :
   - dire ce qu’est un bon motif (formes pleines, traits épais) ;
   - choisir ses lettres et sa forme, puis les dessiner dans deux carrés de 30 mm ;
   - dire ce que le tampon ne montre pas : visage, signature, prénom, nom complet, adresse, école, code QR, « Vu » ;
   - la fiche d’urgence est affichée avec ses lignes encre et la case du centre antipoison remplie.
2. `mirror-my-stamp` :
   - retourner une lettre contre une vitre, puis la vérifier par un report au crayon gras ;
   - recopier ses lettres à l’envers ;
   - dire « à l’envers sur la face, à l’endroit sur le papier ».
3. `model-my-stamp` :
   - expliquer par un frottage que seul le relief touche ;
   - le projet `tampon` est enregistré avec un cube de 40 × 40 × 15 mm et un texte en relief de 1,5 mm, d’une `Hauteur` de 10 mm au moins.
4. `mirror-in-the-slicer` :
   - appliquer la symétrie et vérifier en `Vue du Dessus` que le texte se lit à l’envers ;
   - ajouter un second cube sans texte et lancer `Organiser` ;
   - prédire la durée à partir de celle du porte-clés (ou « moins ou plus d’une heure »), puis la comparer à l’estimation du trancheur ;
   - `tampon.gcode` est à la racine de la clé, rien n’est envoyé ni imprimé.
5. `prepare-the-print` :
   - lire à voix haute le cadre de l’imprimante ;
   - cocher la check-list de l’atelier ;
   - lire l’écran avant que l’adulte ouvre la porte ;
   - vérifier la tôle et le PLA sans toucher ;
   - montrer `tampon.gcode` dans `Fichiers › USB`, sans toucher l’écran ni rien lancer, noter la durée prévue si l’écran l’affiche, puis voir l’adulte revenir à l’écran d’accueil.
6. `print-my-stamp` :
   - lire avec l’adulte la Sécurité courte avant le lancement ;
   - montrer le fichier et l’emplacement CANVAS sans toucher l’écran ;
   - reculer pendant que l’adulte lance ;
   - relire le cadre pendant la chauffe ;
   - reconnaître une bonne première couche, vue ou décrite par l’adulte.
7. `ink-my-stamp` :
   - faire trois empreintes annotées (trop, pas assez, bien) avec le geste en quatre temps ;
   - expliquer les blancs du PLA ;
   - ranger l’encreur et se laver les mains.
8. `foam-face` :
   - tracer sa forme à l’endroit au dos de la mousse, la découper aux ciseaux à bouts ronds et la coller ;
   - dire pourquoi l’empreinte sortira à l’endroit.
9. `hard-or-soft` : faire deux empreintes avec le même geste et les comparer dans un tableau dur / souple.
10. `clean-my-stamp` :
    - vider l’encre, laver à l’eau froide ou tiède, sécher à l’air ;
    - dire pourquoi ni eau chaude ni lave-vaisselle ;
    - ranger l’encreur fermé, hors de portée des petits enfants.
11. `my-stamp-card` : composer avec au moins une des trois idées ; l’objet fini ne porte ni prénom, ni nom complet, ni adresse, ni école, et il est offert à la main.

### Quiz

Il y a un quiz par leçon, dans `quizzes/<lesson-slug>.json` :

- 3 questions à 3 choix. Une question au moins porte sur la sécurité ou les rôles, en premier quand la leçon comporte un risque ;
- essais illimités, sans score ;
- chaque explication cite la leçon mot pour mot, dit pourquoi la bonne réponse est juste et pourquoi les deux autres ne le sont pas, puis finit par « Ce n’est pas grave : relis l’étape « … » » ;
- les bonnes réponses se répartissent en 11 a, 11 b et 11 c.

Aucune leçon de ce parcours n’ouvre un outil (`printLessonPaths`, `circuitLessonPaths`) : les quiz ne bloquent rien.

### Entrée du test

À ajouter par le développeur à la livraison, dans le bloc « workshop courses safety frame » de `apps/api/src/modules/curriculum/content-sources.test.ts` :

```ts
{
  folder: 'stamp-maker',
  firstLesson: 'my-stamp-idea',
  maxMinutes: 18,
  minAge: 10,
  // No circuit in this course: the conduct is not checked.
  conductExcept: null,
},
```

- `maxMinutes: 18` : c’est le plafond retenu pour ce parcours. Les `minutes` du parcours vont de 15 à 18.
- `conductExcept: null` : sans circuit, la conduite électrique n’est pas vérifiée. Les conduites d’arrêt de l’imprimante et les conduites encre ne sont donc pas contrôlées par le test : elles reposent sur les relectures, comme pour `my-first-print`.

## Durées

L’estimation haute additionne quatre postes :

- **mots lus ÷ 100**. On compte le titre et le résumé de la leçon, puis les titres et consignes de toutes les étapes, y compris :
  - les notes « Pour l’adulte » ;
  - les étapes « question allergie », qui se lisent pendant la séance ;
  - les deux variantes de trancheur de la leçon 3, alors qu’une seule est lue (environ 0,6 min de marge).

  Seules les étapes « Pour l’adulte, avant la séance » ne comptent pas.

- **gestes réels et manipulations à l’écran** :
  - aller voir la fiche, 0,5 min ;
  - recopier et cocher la check-list dans le carnet, 2,5 min ;
  - chauffe de 3 à 5 min, comptée 5 ;
  - première couche de 2 à 3 min, comptée 3 ;
  - découpe de la mousse de 4 à 5 min, comptée 5 ;
  - mise en place de la table d’encre, 1 min, à chaque séance d’encre et de lavage ;
  - lavage des mains, 1 min ;
- **0,5 min par choix**, et 0,5 min pour répondre à la question allergie ;
- **1 min pour « Raconte »**.

Le quiz n’est pas compté. Quand deux méthodes de comptage diffèrent, on retient la plus haute.

En leçon 5, le cadre de l’imprimante est compté à 90 mots par minute (environ 3,5 min), parce qu’il se lit à voix haute.

En leçon 6, trois étapes se lisent pendant la chauffe : le cadre complet, « La première couche » et « Si la première couche se décolle ». On les compte à 90 mots par minute (environ 6,5 min en FR, 6,6 en EN), et on retient le plus long de deux temps : cette lecture ou la chauffe (5 min). La Sécurité courte, lue avant le lancement, est comptée à 100 mots par minute avec le reste de la leçon.

Pour garder la leçon 6 sous 17,5 minutes sans toucher au texte de sécurité, deux contenus sont passés en leçon 5, qui avait de la marge :

- trouver `tampon.gcode` dans `Fichiers › USB`, avec la conduite « fichier absent » ;
- noter la durée prévue et la comparer à la prédiction, y compris la question « Raconte » sur la prédiction.

Détail des gestes :

1. **`my-stamp-idea`, 7,5 min** : la fiche 0,5, deux carrés 1, deux croquis 4, choix 0,5, date 0,5, Raconte 1.
2. **`mirror-my-stamp`, 8,5 min** : vitre et recopie 2,5, report 1,5, lettres à l’envers 2, lavage du crayon gras 0,5, preuve 0,5, choix 0,5, Raconte 1.
3. **`model-my-stamp`, 9 min** :
   - frottage 1,5, cube (adulte) 1, texte 2, placer 1 ;
   - enregistrer et coller le frottage 1,5, choix 0,5, marge 0,5, Raconte 1.
4. **`mirror-in-the-slicer`, 9,5 min** :
   - ouvrir 0,5, symétrie 0,5, vue de dessus 1, second cube et `Organiser` 1,5 ;
   - retrouver la durée du porte-clés et prédire 1, trancher et vérifier le profil 1,5, lire et noter la durée 0,5, exporter 1,5 ;
   - preuve 0,5, Raconte 1.
5. **`prepare-the-print`, 7,75 min** : check-list 2,5, écran, porte et tôle 1,5, fichier 1, durée notée 0,5, retour à l’accueil 0,25, choix 0,5, preuve 0,5, Raconte 1.
6. **`print-my-stamp`, 7 min, plus la chauffe ou la lecture** :
   - choix 0,5, vérifications de la Sécurité courte 0,5, fichier et CANVAS 1, lancer 0,5, heure de début 0,25 ;
   - première couche 3, preuve 0,25, Raconte 1.
7. **`ink-my-stamp`, 8,5 min** :
   - allergie 0,5, table 1, gommette 0,5, trois empreintes 3 ;
   - choix 0,5, preuve et rangement 1, lavage des mains 1, Raconte 1.
8. **`foam-face`, 10,5 min** : tracé 2, découpe 5, décoller et coller 1, gommette 0,5, choix 0,5, preuve 0,5, Raconte 1.
9. **`hard-or-soft`, 8,5 min** :
   - allergie 0,5, table 1, deux empreintes 1,5, seconde paire facultative 1, tableau 1,5 ;
   - choix 0,5, rangement 0,5, lavage des mains 1, Raconte 1.
10. **`clean-my-stamp`, 9,5 min** :
    - allergie 0,5, table 1, vider l’encre 1, lavages 2,5, séchage 0,5 ;
    - bassine et rangement 1,5, choix 0,5, lavage des mains 1, Raconte 1.
11. **`my-stamp-card`, 11,5 min** :
    - allergie 0,5, table 1, essai sur brouillon 2, tamponnage 3,5, séchage 0,5, note 1 ;
    - choix 0,5, rangement 0,5, lavage des mains 1, Raconte 1.

|  N° | Leçon                  | Mots FR / EN |      Gestes, écran, choix, Raconte | Estimation haute FR | Estimation haute EN | `minutes` |
| --: | ---------------------- | -----------: | ---------------------------------: | ------------------: | ------------------: | --------: |
|   1 | `my-stamp-idea`        |    717 / 661 |                            7,5 min |            14,7 min |            14,1 min |        15 |
|   2 | `mirror-my-stamp`      |    496 / 500 |                            8,5 min |            13,5 min |            13,5 min |        15 |
|   3 | `model-my-stamp`       |    595 / 549 |                              9 min |            14,9 min |            14,5 min |        15 |
|   4 | `mirror-in-the-slicer` |    606 / 577 |                            9,5 min |            15,6 min |            15,3 min |        16 |
|   5 | `prepare-the-print`    |    866 / 865 |                           7,75 min |            16,8 min |            16,7 min |        17 |
|   6 | `print-my-stamp`       |    933 / 945 | 7 min + lecture pendant la chauffe |            17,0 min |            17,1 min |        18 |
|   7 | `ink-my-stamp`         |    602 / 592 |                            8,5 min |            14,5 min |            14,4 min |        15 |
|   8 | `foam-face`            |    463 / 454 |                           10,5 min |            15,1 min |            15,0 min |        16 |
|   9 | `hard-or-soft`         |    455 / 443 |                            8,5 min |            13,1 min |            12,9 min |        15 |
|  10 | `clean-my-stamp`       |    636 / 614 |                            9,5 min |            15,9 min |            15,6 min |        16 |
|  11 | `my-stamp-card`        |    579 / 557 |                           11,5 min |            17,3 min |            17,1 min |        18 |

Pour la leçon 5, les mots comprennent les 313 mots en FR et les 310 en EN du cadre, comptés à 90 mots par minute. Pour la leçon 6, ils comprennent les 585 mots en FR et les 597 en EN lus pendant la chauffe.

Total des estimations hautes : environ 2 h 48 en FR et 2 h 46 en EN, en onze séances.

Aucune leçon ne dépasse 17,5 minutes. Quand l’estimation dépasse 15, `minutes` vaut l’estimation arrondie au-dessus, sans dépasser 18. Six leçons sont dans ce cas : 4, 5, 6, 8, 10 et 11. La leçon 8 dépasse à peine (15,1 en FR, 15,0 en EN). Les plus proches du plafond sont la leçon 11 (17,3 en FR) et la leçon 6 (17,1 en EN). La note asthme et la note de rôle de la leçon 11 sont passées dans des étapes « avant la séance », ce qui leur a rendu de la marge sans couper de texte.

Deux autres points pour la leçon 6 :

- une relance demande d’attendre le refroidissement puis une nouvelle chauffe : la leçon dit que l’enfant peut arrêter la séance pendant le refroidissement, et l’adulte lui racontera la suite ;
- l’enfant peut aussi s’arrêter avant la première couche, que l’adulte lui décrit ensuite.

L’impression tourne en temps masqué entre les leçons 6 et 7.

## Rôles

- **L’adulte est l’opérateur de l’imprimante**, comme dans « Ma première impression ». Le manuel d’Elegoo réserve la machine à des personnes expérimentées, ce que la leçon 5 dit à l’enfant. L’adulte allume, ouvre la porte, branche la clé, touche l’écran, choisit l’emplacement CANVAS, lance, arrête, relance une fois au plus et décolle les blocs avant la séance 7. Il retire les bavures, avec des lunettes de protection.
- **L’enfant est le copilote**. Il lit l’écran, montre le fichier et l’emplacement de sa couleur en lisant à voix haute, sans toucher l’écran, puis recule et regarde à distance. Il ne touche ni la buse ni le plateau.
- **Dans le trancheur** (leçons 3 et 4) :
  - l’adulte fait le cube, son redimensionnement, l’ouverture et l’enregistrement du projet, et l’icône `Embosser` d’ElegooSlicer ;
  - l’enfant tape son texte, règle la police, la hauteur et la profondeur, fait la symétrie, la vue de dessus, la tranche et l’export.
- **À la table**, l’enfant dessine, découpe la mousse aux ciseaux à bouts ronds, encre, tamponne et lave ; l’adulte range.
- **L’adulte, à la table** :
  - il remplit la bassine d’eau froide ou tiède ;
  - il découpe le carton de secours et le papier de la carte ;
  - il sort l’encreur et les tampons de leur boîte, puis les y range, hors de portée des petits enfants : l’enfant ne monte sur rien pour les attraper ;
  - il ne corrige ni les dessins ni la composition, et dit seulement si un trait est trop fin.
- **Préparation hors séance par l’adulte** :
  - la fiche d’urgence et ses lignes encre, le matériel, la check-list de l’atelier (leçon 1) ;
  - le décollage des blocs, la vérification des bords des deux blocs et l’effacement de `tampon.gcode` (leçon 7) ;
  - le papier de la carte (leçon 11).

## Sécurité

### Impression

Le cadre de l’imprimante assemble les règles de `my-first-print`, en FR et en EN, en reprenant leurs phrases presque mot pour mot :

- `hello-printer`, « Qui fait quoi » : opérateur, copilote et bouton de lancement ;
- `hello-printer`, « Sécurité : les trois règles de l’atelier » ;
- `start-and-watch`, « Sécurité : porte fermée jusqu’à la fin » : pièce jamais retirée, cause à chercher, refus de la reprise, caméra.

Aucune de ces trois étapes n’est copiée telle quelle : la mise en forme change (« Et aussi » en phrases, pas en liste) et les mots-clés à recopier sont retirés. Le texte est identique, au caractère près, dans deux étapes :

- « Sécurité : les règles de l’imprimante » (leçon 5) ;
- « Sécurité : porte fermée, l’adulte aux commandes » (leçon 6).

Aucun test du dépôt ne contrôle encore cette égalité : elle a été vérifiée par script avant la livraison. La check-list d’ouverture de `my-first-print` passe par deux endroits :

- l’étape adulte « Pour l’adulte, avant la séance : l’atelier » de la leçon 1 : machine montée et calibrée, PLA, trancheur et profil, lunettes, détecteurs de fumée, rien qui brûle autour, prise accessible ;
- la check-list de la leçon 5, cochée avec l’enfant : fiche, lunettes, détecteurs de fumée testés ce mois-ci, rien qui brûle autour, prise accessible.

Les ajouts autour du cadre sont les suivants :

- **seuils** : la note adulte de la leçon 5 précise que 45 °C et 40 °C sont des seuils de l’atelier, pas des valeurs Elegoo, et que la sonde demande une marge ;
- **ouverture de la porte** : l’écran est lu avant que l’adulte ouvre la porte (leçon 5, « Lire l’écran, puis vérifier la tôle ») ;
- **fichier** : il est trouvé en leçon 5 sans que personne appuie sur le bouton de lancement. S’il n’apparaît pas, on ne lance rien d’autre et l’adulte refait l’export. L’enfant montre le fichier sans toucher l’écran ni les boutons. L’adulte revient ensuite à l’écran d’accueil, sans rien lancer. La clé reste branchée et personne ne touche la machine jusqu’au lancement ;
- **retour de pause** : si l’écran montre une impression en cours, l’adulte l’arrête depuis l’écran et suit « Si la première couche se décolle » de la leçon 6. Cela compte comme la seule relance du jour, et ce n’est la faute de personne ;
- **Sécurité courte avant le lancement** (leçon 6) : écran, tôle, porte, mains, un adulte devant la machine, ni écran ni bouton pour l’enfant, fumée et flamme. Le cadre complet est relu pendant la chauffe ;
- **présence et nuit** : un adulte reste à la maison jusqu’à la fin, jamais la nuit. Les blocs refroidissent porte fermée, puis on aère (leçon 6) ;
- **asthme** : si quelqu’un de la maison a de l’asthme ou respire mal, on demande l’avis de son médecin avant que cette personne participe. Elle attend dans une autre pièce pendant l’impression et l’aération. C’est une précaution, pas une règle médicale officielle. La note est dans l’étape « Pour l’adulte, avant la séance : l’asthme » de la leçon 6, pour que l’avis du médecin se demande avant la séance ;
- **première couche décollée** :
  1. l’adulte arrête l’impression ;
  2. on attend que la buse soit sous 45 °C et le plateau sous 40 °C ;
  3. l’adulte sort la tôle et retire le plastique hors de la machine ;
  4. s’il reste du plastique collé autour de la buse, on ne relance rien ;
  5. sinon, l’adulte refait toute la check-list puis relance lui-même. Le refroidissement peut être long : l’enfant peut arrêter la séance, et l’adulte lui racontera la suite. **Il n’y a qu’une relance** : au second décollement, on ne relance plus ce jour-là et l’adulte passe par « Lire un défaut et entretenir sa machine » ;
- **décollage** : il est fait par l’adulte avant la séance 7, sans forcer et sans outil. Lunettes pour l’adulte, et pour l’enfant s’il est à côté. Les bords des deux blocs sont vérifiés avant de les donner ; sinon, l’adulte le fait au début de la leçon 7. S’il reste du plastique collé autour de la buse, l’adulte suit « Lire un défaut et entretenir sa machine » avant toute nouvelle impression. Les petits fils vont à la poubelle, hors de portée des enfants de moins de 3 ans ;
- **matière et envoi** : PLA uniquement, clé USB seulement, aucun envoi depuis le trancheur. Le bouton `Imprimer la plaque` n’est jamais touché.

Les leçons 3 et 4 se font dans le trancheur seul, imprimante éteinte, et jamais dans l’heure qui précède le coucher. Le parcours ne contient aucun circuit.

### Encre

- **Encreur** :
  - à l’eau, lavable, **vendu comme jouet** (marquage CE, âge indiqué) ;
  - EN 71-3 est la partie de la norme qui s’applique à une encre de jouet. C’est le statut de jouet qui fait jouer les plafonds légaux de conservateurs dans les matières aqueuses (directive 2009/48/CE modifiée en 2015) ;
  - « Lavable » et « jouet » ne veulent pas dire sans allergène ;
  - l’adulte **garde l’emballage** : il sert à l’appel au centre antipoison ;
  - jamais une encre de bureau, permanente, à solvant, « toutes surfaces », pour textile ou à embosser.
- **Question allergie, bloquante, à chaque séance d’encre** (leçons 7, 9, 10 et 11, et toute séance d’encre suivante) :
  - elle a sa propre étape adulte, juste avant « Objectif » : « Pour l’adulte, avant d’ouvrir l’encreur : la question allergie » (leçons 7, 9 et 11) ;
  - la question est identique partout, et elle concerne aussi les invités : « l’enfant, ou une autre personne qui tamponne avec lui, a-t-il une allergie de peau connue, ou une rougeur, une démangeaison ou des petites cloques apparues depuis la dernière séance d’encre ? » ;
  - si oui, pas d’encre ce jour-là : on demande d’abord l’avis du médecin. « La leçon attend : ce n’est la faute de personne. » ;
  - en leçon 10, l’étape s’appelle « Pour l’adulte, avant de toucher les tampons encrés : la question allergie ». Si oui, l’enfant ne lave pas les tampons ce jour-là : ils restent dans leur boîte fermée, hors de portée des petits enfants, et on demande d’abord l’avis du médecin ;
  - en leçon 7, la première séance d’encre, l’étape vérifie aussi que la case du centre antipoison de la fiche est remplie ;
  - rien n’est écrit dans Prométhée ;
  - elle est annoncée dans le matériel de la leçon 1. La leçon 8 n’utilise pas d’encre.
- **Règles de la table**, reprises en entier dans chaque leçon d’encre :
  - journal, vieux tee-shirt et manches relevées ;
  - « On tamponne seulement sur le papier, jamais sur la peau ni sur un animal » ;
  - rien à la bouche, ni à manger ni à boire, on ne se frotte pas les yeux ;
  - « Ça pique, ça gratte… : dis-le tout de suite. Ce n’est jamais une faute. »
- **Arrêt en séance** : si ça pique ou ça gratte, on arrête l’encre pour la journée, l’enfant se lave à l’eau tiède et au savon doux, et l’adulte suit la ligne encre de la fiche.
- **Début de séance** : l’adulte sort l’encreur et les tampons de leur boîte ; l’enfant ne monte sur rien pour les attraper.
- **Fin de séance** : on ferme l’encreur, l’adulte range l’encreur et les tampons hors de portée des petits enfants, et on se lave les mains 30 secondes.
- **Nettoyage** :
  - eau froide ou tiède et un peu de savon ;
  - ni eau chaude, ni lave-vaisselle, ni sèche-cheveux, ni radiateur, car le PLA commence à se déformer vers 55 °C ;
  - ni alcool ni produit ménager ;
  - brosse, éponge et cuillère réservées à l’atelier.

### Outils

- **Enfant** : crayon, gomme, règle, crayon gras, bâton de colle, gommettes, ciseaux à bouts ronds (passés fermés, tendus par les anneaux, lames dans la main), mousse autocollante. Les chutes et le papier du dos vont tout de suite à la poubelle. Si l’enfant se coupe, se pince ou a mal à la main, il pose les ciseaux fermés et le dit tout de suite : la découpe attend.
- **Jamais pour l’enfant, et absents du parcours** : cutter, gouge, scalpel, couteau, lame de linogravure, virole de crayon, grattoir, pince coupante, pistolet à colle, pistolet à air chaud, papier abrasif.
- La forme en mousse n’a pas de trou intérieur : un creux demanderait un cutter. Une forme pareille dans un miroir (un cœur) ne montre pas le retournement, et la leçon 8 le dit.
- Le haut du tampon est marqué d’une gommette, pas d’un feutre sur le PLA.
- La vitre de la leçon 2 reste fermée, et l’enfant ne monte sur rien, ni pour la vitre ni pour attraper le matériel rangé. La leçon se fait de jour.

### Écran

Les leçons 3 et 4 se font sur ordinateur ; les leçons 5 et 6 se font devant la machine, sans toucher son écran ; les autres se font à la table. Écran à une longueur de bras, regard au loin à la fin de la leçon 4, aucune leçon d’écran dans l’heure qui précède le coucher.

### Fiche d’urgence

La leçon 1 reprend la fiche de `my-first-print` dans l’étape « Pour l’adulte, avant la séance : la fiche d’urgence », avec trois différences :

1. **Le numéro national.** La phrase « car il n’existe pas de numéro national unique » n’est pas recopiée, parce qu’elle est inexacte (décision 7). Le numéro national n’est pas ajouté.
2. **L’introduction.** Elle cite « Ma première impression » à côté de « Premiers pas avec l’imprimante 3D ».
3. **La fin.** Elle renvoie aux trois lignes encre, placées dans une seconde étape, « Pour l’adulte, avant la séance : les lignes encre de la fiche d’urgence ». Cette coupure est nécessaire, car la fiche et les lignes encre dépassent ensemble 4000 caractères. Cette seconde étape contient :
   - **encre avalée** : « ne rien donner à boire ni à manger, pas même du lait, et ne pas faire vomir. Appeler sans attendre le centre antipoison, même si l’enfant va bien, avec le coussin d’encre ou son emballage. Le 15 tout de suite si l’enfant ne répond plus, s’endort, respire mal ou s’étouffe » ;
   - **encre dans l’œil** : « suivre la ligne « Produit dans l’œil » ci-dessus » ;
   - **encre sur la peau** : « laver à l’eau tiède et au savon doux. Si une rougeur (ou une zone plus foncée sur une peau foncée), une démangeaison ou des petites cloques apparaissent, même le lendemain ou les jours suivants, arrêter l’encre et demander l’avis du médecin » ;
   - la phrase d’affichage, qui fait lire à l’enfant **trois** lignes (fumée, brûlure, encre avalée) au lieu de deux.

Le résultat attendu de la leçon 1 vérifie que la fiche est affichée « avec ses lignes encre et la case du centre antipoison remplie », et l’étape allergie de la leçon 7 le revérifie avant d’ouvrir l’encreur.

Le rinçage de 15 minutes et l’appel au centre antipoison ne valent que pour l’œil : ils ne sont pas prescrits pour une trace d’encre sur la peau. Une famille qui a déjà sa fiche papier y ajoute les trois lignes encre à la main. Sur cette fiche existante, la phrase sur le numéro national reste en place tant que la décision 7 n’est pas prise.

## Vie privée

- **Pour l’enfant**, sans loi ni peine : « Ton tampon, c’est toi qui l’inventes : pas le tampon ou le logo d’une vraie mairie, d’une école, d’un club ou d’une marque. On tamponne seulement ses cartes et son carnet, jamais un vrai document. »
  - Le tampon ne montre ni visage, ni signature, ni **prénom**, ni nom complet, ni adresse, ni **école**, ni code QR, ni le mot « Vu ».
  - Il peut montrer des initiales, un pseudo inventé, une forme ou un animal inventé.
  - La leçon 11 précise : ni carnet de correspondance, ni cahier, ni livre, ni papier d’adulte. Sur la carte, qui sort de l’atelier : « pas de prénom, de nom complet, d’adresse ni d’école : tes initiales suffisent ».
- **Note légale pour l’adulte**, écrite dans la leçon 1 (étape « Ce que ton tampon peut montrer ») :
  - imiter le sceau, le timbre ou le cachet d’une autorité publique, ou s’en servir, est un délit (Code pénal, art. 444-3 et 444-4) ;
  - la règle ne vise pas à faire peur à l’enfant : elle explique pourquoi il invente son tampon.

  Pour le contexte, ici seulement :
  - les articles 444-3 à 444-6 couvrent la contrefaçon, l’usage frauduleux, les imprimés qui ressemblent aux papiers officiels et la tentative ;
  - ces délits sont intentionnels ;
  - un enfant de moins de 13 ans est présumé ne pas être capable de discernement (CJPM, art. L11-1) ;
  - cette note n’est pas un avis juridique.

- **Assistant IA** : « Ne donnez à l’assistant ni le texte du tampon ni une photo du motif » (leçon 1, étape adulte du matériel). Côté enfant (leçon 3) : « Ton texte reste dans le carnet et dans le trancheur de l’atelier : jamais sur un site, ni dans l’assistant. »
- **Fichiers** :
  - les noms restent neutres : `tampon` et `tampon.gcode` ;
  - le projet reste sur l’ordinateur de l’atelier ;
  - après l’impression, l’adulte efface `tampon.gcode` de la clé, et de la machine s’il y a été copié ; il regarde aussi l’historique des impressions de la machine (étape adulte de la leçon 7) ;
  - le projet `tampon` peut être effacé à la fin du parcours (leçon 11) ;
  - **rien dans la bibliothèque** : l’encart « Ma réalisation » reste vide (leçon 11).
- **Photos** : facultatives, de l’objet seul, sans main ni visage, sur l’appareil de l’adulte, ni dans Prométhée, ni en ligne, ni envoyées par message. Le dessin papier n’est ni photographié ni écrit dans Prométhée (leçon 1).
- **Tampons et cartes** : les tampons restent à la maison et ne vont pas à l’école, parce qu’ils portent les initiales de l’enfant (leçon 10). Les cartes se donnent à la main.
- **Bien-être** :
  - pas de points, d’étoiles, de série, de compte à rebours ni de comparaison entre enfants ;
  - le droit à l’erreur est écrit dans les leçons 2, 4, 6, 7, 8 et 11 ;
  - les mots « sûr » et « safe » sont absents.

## Décisions à confirmer

Ligne appliquée par défaut, la plus prudente et la plus réversible : **1A 2A 3A 4A 5A 6A 7A 8A 9A**, avec 11 leçons au lieu de 9 (décision 5).

1. **Logiciel (1A)** : le trancheur (OrcaSlicer ou ElegooSlicer), avec `Cube`, `Texte en relief` et `Symétrie › Le long de l’axe X`. La variante SolidCraft (1B) reste possible plus tard, sur une leçon de plus.
2. **TPU (2A)** : pas de TPU. Le parcours utilise du PLA et une face en mousse EVA ; le cadre « PLA uniquement » ne change pas.
3. **Gomme gravée par l’adulte (3A)** : hors parcours. Ni gouge, ni virole, ni pomme de terre au couteau, même pour l’adulte.
4. **Âge (4A)** : `minAge` 10, « Ma première impression » en prérequis conseillé, cadre d’impression identique.
5. **Nombre de leçons** : **11 leçons** au lieu de 9. L’impression est coupée en `prepare-the-print` et `print-my-stamp`, la mousse en `foam-face` et `hard-or-soft`.
   - Les `minutes` vont de 15 à 18, avec `maxMinutes: 18` dans le test.
   - Le repli « leçons de 20 minutes » sans découpe est **écarté** : il aurait laissé l’impression et la mousse au-delà de l’attention d’un enfant de 10 ans, et le texte de sécurité ne se raccourcit jamais pour gagner du temps.
6. **Lignes encre (6A)** : elles sont écrites dans ce parcours seulement (étape adulte de la leçon 1, ajout à la main sur la fiche papier). La fiche commune des autres parcours ne change pas. Leur publication suppose l’accord d’Aurélien sur leur texte (ADR 0003, « Gouvernance de la sécurité »).
7. **Numéro national dans les parcours publiés (7A appliquée, 7B recommandée)** :
   - La phrase « il n’existe pas de numéro national unique » est inexacte. Le 01 45 42 59 59 est présenté par les centres antipoison comme leur numéro national. Depuis le 12/10/2023, ils le gèrent eux-mêmes, et il transfère l’appel vers le centre le plus proche.
   - La phrase reste dans les JSON publiés de `my-first-print`, `3d-printer-start` et `custom-object`. Ce brouillon ne la recopie pas et n’ajoute pas le numéro.
   - **7B, recommandée avant la publication de `stamp-maker`** : une tranche de correction relue de ces parcours. Elle garde la case du centre de la région et ajoute « ou 01 45 42 59 59, numéro national qui transfère vers le centre le plus proche ». Ce brouillon serait aligné dans la même tranche.
   - 7C (le seul numéro national) ferait perdre le numéro direct du centre régional.
8. **Bibliothèque et photos (8A)** :
   - rien dans la bibliothèque, « Ma réalisation » reste vide, `tampon.gcode` et l’historique sont vérifiés après l’impression ;
   - les photos sont facultatives, de l’objet seul, sur l’appareil de l’adulte.
9. **Alternative sans impression (9A)** : hors parcours.
   - Si le second bloc manque, la mousse se colle sur un carré de carton épais de 40 mm, découpé par l’adulte (note de la leçon 8).
   - Si le bloc de lettres est raté, on refait la leçon « L’adulte lance l’impression » (note de la leçon 7).
   - Une leçon bonus « Graver sans lame » (polystyrène au crayon) pourra s’ajouter après la leçon 11.

Décisions nées de la rédaction :

10. **Clé USB seulement** : les leçons 4 et 6 n’envoient le fichier que par la clé, pour qu’aucune case `Envoyer & Imprimer` ne puisse lancer l’impression. Une famille en réseau local seul devra suivre « Ma première impression » pour l’envoi : à confirmer.
11. **Gestes du trancheur** : l’adulte fait le cube et son redimensionnement, comme dans « Ma première impression » ; l’enfant fait le texte, la symétrie et l’export.
12. **Texte « Encre avalée »** : « ne répond plus, s’endort, respire mal ou s’étouffe » reprend les cas « inconscient ou ne respire pas » des centres antipoison et de sante.fr, en les élargissant ; « pas même du lait » et « même si l’enfant va bien » viennent des centres antipoison. La gêne respiratoire garde aussi sa ligne propre.
13. **Une seule relance du même fichier** après une première couche décollée, avec la liste complète. C’est plus strict en nombre que `my-first-print`. Mais `my-first-print` ne relance jamais le fichier raté dans la séance : il lance la loutre préchargée, et le porte-clés attend la recherche de la cause. Sa relance après un démarrage automatique n’a pas de plafond. À confirmer par Aurélien pour aligner les deux parcours. Il peut aussi choisir la variante la plus stricte : « au premier décollement, le tampon attend la recherche de la cause ».
14. **Check-list de l’atelier** : elle est cochée par l’adulte avant la séance (leçon 1), puis avec l’enfant (leçon 5). Faute d’une case, il n’y a pas d’impression.
15. **Question allergie à chaque séance d’encre**, invités compris, bloquante. Elle a sa propre étape adulte, placée avant « Objectif », dans les leçons 7, 9 et 11, et sa variante « avant de toucher les tampons encrés » en leçon 10 ; le parent la relit donc quatre fois.
16. **Note légale et consigne sur l’assistant IA** : elles sont écrites dans les leçons (leçon 1 pour l’adulte, leçon 3 pour l’enfant), et plus seulement dans ce README.
17. **Pause entre les leçons 5 et 6** : autorisée et courte. L’écran est revenu à l’accueil, la clé reste branchée, et personne ne touche la machine. Au retour, si l’écran montre une impression en cours, l’adulte l’arrête depuis l’écran et suit l’étape « Si la première couche se décolle » de la leçon 6 : elle compte comme la seule relance du jour. Ce n’est la faute de personne.
18. **Contenu passé de la leçon 6 à la leçon 5** : le fichier trouvé dans `Fichiers › USB`, la durée prévue et la comparaison avec la prédiction. Ce n’est pas du texte de sécurité, et c’est ce qui garde la leçon 6 sous 17,5 minutes.

## Relectures santé à faire

À relire par un professionnel de santé avant publication, avec la fiche de `my-first-print`, qui n’a pas encore eu cette relecture :

1. **Encre avalée** : « ne rien donner à boire ni à manger, pas même du lait, et ne pas faire vomir. Appeler sans attendre le centre antipoison, même si l’enfant va bien, avec le coussin d’encre ou son emballage. Le 15 tout de suite si l’enfant ne répond plus, s’endort, respire mal ou s’étouffe ».
   - Le texte est sourcé : centres antipoison, sante.fr, MedlinePlus.
   - « ni à manger » n’est pas dans les sources mais va dans leur sens.
2. **Encre dans l’œil** : renvoi à la ligne existante « Produit dans l’œil » (rinçage d’au moins 15 minutes l’œil ouvert, puis centre antipoison ou 15 avec l’emballage).
3. **Encre sur la peau** : « laver à l’eau tiède et au savon doux. Si une rougeur (ou une zone plus foncée sur une peau foncée), une démangeaison ou des petites cloques apparaissent, même le lendemain ou les jours suivants, arrêter l’encre et demander l’avis du médecin ».
   - Le texte est sourcé : NHS, fiche aha!/OFSP sur les isothiazolinones.
   - « les jours suivants » vient du délai de 24 à 96 heures de la réaction allergique.
4. **Question allergie** : posée à chaque séance d’encre, pour l’enfant et pour toute personne qui tamponne avec lui. Elle porte sur une allergie de peau connue ou des signes apparus depuis la dernière séance. Si oui, pas d’encre ce jour-là et avis du médecin d’abord. En leçon 10, les tampons encrés restent dans leur boîte fermée et l’enfant ne les lave pas ce jour-là.
5. **Arrêt en séance** : « Si ça pique ou ça gratte : on arrête l’encre pour aujourd’hui. Tu te laves à l’eau tiède et au savon doux, et l’adulte suit la ligne encre de la fiche d’urgence. »
6. **Asthme** : avis du médecin avant que la personne participe, puis attente dans une autre pièce pendant l’impression et l’aération. C’est une précaution, pas une règle médicale officielle.
7. **Coupure ou pincement aux ciseaux** (leçon 8) : l’enfant pose les ciseaux fermés et le dit tout de suite. La conduite de soin de l’adulte n’est pas écrite dans ce parcours ; si elle est ajoutée à la fiche, `fact-checker` doit d’abord la sourcer.

Ajouts proposés au professionnel de santé, **non écrits dans la fiche ni dans les leçons** :

8. **Signes d’infection de la peau** (d’après le NHS) : « Si la peau devient de plus en plus douloureuse, suinte, ou si l’enfant a de la fièvre : consulter rapidement. »
9. **Allergie déjà suivie** (phrase reprise de `bird-feeder-camera`, non sourcée pour l’encre) : « Un enfant déjà suivi pour une allergie suit d’abord son protocole prescrit. »

## À vérifier en séance réelle

Avant la publication, par l’adulte sur la CC2 et avec l’encreur réel :

1. **Symétrie appliquée à un texte en relief** :
   - dans OrcaSlicer et dans ElegooSlicer, le clic droit sur un côté du bloc puis `Symétrie › Le long de l’axe X` retourne-t-il bien le `Texte en relief` déjà posé ?
   - le texte se lit-il à l’envers en `Voir › Vue du Dessus`, et dans l’aperçu tranché ?
   - une modification du texte après la symétrie le remet-elle à l’endroit ?

   Replis prévus si l’effet n’est pas obtenu, dans l’ordre :
   1. sélectionner la pièce texte seule dans la liste des objets et lui appliquer la symétrie ;
   2. passer à la variante SolidCraft (décision 1B) ;
   3. imprimer un tampon à formes symétriques, le miroir n’étant alors enseigné que sur papier et sur la mousse.

   La leçon 4 dit déjà à l’enfant que « ton tampon attendra ».

2. **Libellés à l’écran** : `Embosser`, `Joindre` et `Hauteur` sont confirmés dans le `.po` d’ElegooSlicer : il reste à les retrouver à l’écran, comme `Voir › Vue du Dessus`, `Organiser` et `Annuler`. En anglais, `Along X axis` (ElegooSlicer) ou `Along X Axis` (OrcaSlicer). Il faut aussi voir l’écran CANVAS d’association des couleurs.
3. **Empreinte du PLA nu** : des blancs sont attendus, mais les lettres doivent rester lisibles. Sinon, l’enfant ne peut pas vérifier son miroir à la leçon 7 : essayer le magazine sous la feuille ou un appui plus long. L’encre lavable perle-t-elle sur la face lisse ?
4. **Empreinte de la mousse** : prise de l’encre lavable, tenue de l’autocollant sur le dessus d’un bloc PLA, tenue au rinçage.
5. **Durées réelles** :
   - la découpe de la mousse par un enfant de 10 ans aux ciseaux à bouts ronds (5 minutes comptées) ;
   - la chauffe avant la première couche (5 minutes comptées) ;
   - la lecture du cadre pendant la chauffe en leçon 6, comptée à 90 mots par minute ;
   - la durée d’une relance (refroidissement puis nouvelle chauffe) ;
   - l’enchaînement des leçons 5 et 6 (environ 34 minutes, plus la pause) ;
   - les leçons 4, 5, 6, 8, 10 et 11, au-dessus de 15 minutes.
6. **Report au crayon gras** (leçon 2) : la lettre se reporte-t-elle assez nettement en frottant au dos d’une cuillère ?
7. **Éprouvette** à imprimer par l’adulte avant la leçon 3 :
   - une plaque de 60 × 25 × 5 mm, avec des traits en relief de 1,5 mm larges de 0,8, 1,2 et 2 mm, et une lettre « E » de 8, 10 et 12 mm ;
   - elle confirme le trait de 1,5 mm, le relief de 1,5 mm et la hauteur de 10 mm, qui n’ont pas de source primaire.
8. **Impression** :
   - durée et nombre de couches des deux blocs de 40 × 40 × 15 mm, lus au tranchage ;
   - adhérence et décollage à froid sur la plaque texturée, coins qui se soulèvent ;
   - le fichier lancé depuis la clé est-il copié dans la mémoire de la machine (pour l’effacement) ?
9. **Écran `Fichiers › USB`** : affiche-t-il la durée prévue quand on choisit `tampon.gcode`, sans lancer l’impression ? La leçon 5 dit « Si l’écran affiche la durée prévue ». Comment revient-on à l’écran d’accueil sans rien lancer ? Le second passage par `Fichiers` en leçon 6 retrouve-t-il le fichier tel quel ?
10. **Historique des impressions de la machine** : garde-t-il le nom ou une image du fichier, et peut-on l’effacer ? Ce point n’est pas vérifié ; l’étape adulte de la leçon 7 dit seulement « vérifiez sur votre écran ».
11. **Encreur acheté** : marquage CE, âge indiqué, mention « lavable », conduite donnée par le fabricant en cas d’ingestion. Ce qui part réellement des mains, de la table et d’un tee-shirt.
12. **PLA de l’atelier** : seuil de déformation. 55 °C est celui d’Ingeo 4043D ; aucune fiche Elegoo n’a été trouvée.

## Contrôles faits

Par script Python sur l’hôte, sans Docker ni Node :

- **schémas** : structure stricte de `courseSourceSchema` et de `quizSourceSchema` (clés, slugs, longueurs, 30 étapes au plus, consignes de 4000 caractères au plus, aucun champ `figure`) ;
- **parité FR/EN** : mêmes étapes, et position identique des étapes « Sécurité » et « Pour l’adulte » ;
- **règles du bloc « workshop courses safety frame »** :
  - `audience` égal à `{"minAge": 10}` et première leçon `my-stamp-idea` ;
  - titre « fiche d’urgence » / « emergency sheet » ;
  - aucune température refusée par la regex du test ;
  - `minutes` ≤ 18 ;
  - une étape « Sécurité » et « Safety » par leçon ;
  - dernière consigne « Résultat attendu. » / « Expected result. » ;
- **citations des quiz** : le même algorithme que `quiz-citations.test.ts` (guillemets de premier niveau, normalisation, mots entiers) ;
- **sécurité** :
  - le cadre de l’imprimante est identique dans les leçons 5 et 6 ;
  - en leçon 6, une étape « Sécurité » précède le lancement ;
  - la question allergie est identique et a sa propre étape adulte avant « Objectif » dans les leçons 7, 9, 10 et 11, avec le texte exact de chaque variante ;
  - les règles d’encre, la phrase « l’adulte sort l’encreur et les tampons » et le lavage des mains sont présents dans les leçons d’encre ;
- **quiz** : chaque « relis l’étape » renvoie à une étape de la même leçon, et chaque citation se trouve dans la leçon du quiz ;
- **durées** : une estimation haute par leçon, au plus 17,5 minutes ;
- **test négatif** : une citation altérée, une citation prise dans une autre leçon, un renvoi vers une étape inexistante, une température refusée par la regex, une question allergie modifiée et une Sécurité de leçon 6 déplacée après le lancement sont bien détectés.

Schémas (`courseSourceSchema`, `quizSourceSchema` de `packages/contracts`) et citations des quiz validés dans le conteneur (`promethee-pn`, `tsx`) le 31/12/2026. Vitest reste à lancer à la livraison.

## Sources

Dépôt :

- `content/bird-feeder-camera/` : étape adulte titrée pour les allergies ; `content/my-first-print/` : fiche d’urgence (`hello-printer`, étape 0), règles de l’imprimante (`hello-printer`, étapes 3 et 4 ; `start-and-watch`, étape 0), libellés du trancheur, `audience` ; `content/custom-object/` : forme des leçons ; `apps/api/src/modules/curriculum/content-sources.test.ts` et `quiz-citations.test.ts`.

Trancheur :

- [Traduction française d’OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer/blob/main/localization/i18n/fr/OrcaSlicer_fr.po) : `Symétrie` (Mirror), `Le long de l’axe X` (Along X Axis), `Vue du Dessus` (Top View), `&Voir` (&View), `Organiser` (Arrange), `Annuler` (Undo), `Ajouter une primitive`, `Cube`, `Redimensionner`, `Échelle uniforme`, `Taille`, `Ajouter une pièce`, `Texte`, `Texte en relief`, `Police`, `Hauteur`, `Profondeur`, `Découper la plaque`, `Exporter le fichier G-code`, `Imprimer la plaque`, `Enregistrer le projet`. Lue le 31/12/2026.
- [Traduction française d’ElegooSlicer](https://github.com/elegooofficial/ElegooSlicer/blob/main/localization/i18n/fr/ElegooSlicer_fr.po) : mêmes libellés, dont `Symétrie`, `Le long de l’axe X` (Along X axis), `Vue du Dessus`, `Organiser`, `Annuler`, `Ajouter une primitive`, ainsi que `Embosser` (Emboss), `Joindre` (Join), `Hauteur` (Height), `Profondeur` (Depth) et `Police` (Font). Lue le 31/12/2026.
- [Ajouter du texte dans ElegooSlicer](https://www.elegoo.com/blogs/3d-printer-user-guide/how-to-add-text-to-a-3d-model-in-elegoo-slicer) : outil `Emboss`, `Font`, `Depth`, mode `Join` (repris de `my-first-print`).
- [FAQ CC2 Combo](https://wiki.elegoo.com/en/faq/centauri-carbon-2-combo) : clé FAT32 de 16 Go au plus, fichier à la racine (repris de `my-first-print`).

Tampons et matières :

- [Prusa, How to 3D print stamps](https://blog.prusa3d.com/how-to-3d-print-stamps_108285/) : empreinte régulière en PLA « pretty much impossible », face souple, relief de « quelques millimètres ».
- [Hackaday, 27/01/2025](https://hackaday.com/2025/01/27/3d-print-stamps-and-ink-stuff-to-your-hearts-content-with-these-tips) : résumé de l’article de Prusa.
- [Fiche Ingeo 4043D (copie)](https://cdn.shopify.com/s/files/1/1223/5992/files/PLA_4043D_TDS.pdf) : HDT de 55 °C, Tg de 55 à 60 °C.
- [EUR-Lex, directive 2015/2117](https://eur-lex.europa.eu/eli/dir/2015/2117/oj/eng) (MI, CMI) et [directive 2015/2115](https://eur-lex.europa.eu/eli/dir/2015/2115/oj/eng) (formamide des mousses de jouets) ; [BSI, EN 71-3](https://knowledge.bsigroup.com/products/safety-of-toys-migration-of-certain-elements-1) (extrait) ; [REACH, art. 31](https://legislation.gov.uk/eur/2006/1907/article/31/data.pdf) (pas de fiche de données de sécurité pour un produit grand public non classé, extrait).

Urgences et santé :

- [Centres antipoison](https://www.centres-antipoison.net/) : rien à boire, ne pas faire vomir, le lait n’est pas un antidote, appeler sans attendre, le 15 si la personne est inconsciente ou ne respire pas ; numéro national et son transfert. [Compositions / Industriels](https://centres-antipoison.net/compositions-industriels) et [INERIS, numéro ORFILA](https://reach-info.ineris.fr/numero-orfila) pour la décision 7.
- [sante.fr, produits chimiques à la maison](https://sante.fr/comment-proteger-son-enfant-des-produits-chimiques-la-maison) : ne pas faire vomir ni donner à boire, centre antipoison de sa région ou 15, 18, 112, garder l’emballage.
- [MedlinePlus, Ink poisoning](https://medlineplus.gov/ency/article/002791.htm) : ne pas faire vomir sauf avis du centre antipoison.
- [INRS, mesures d’urgence](https://www.inrs.fr/risques/chimiques/mesures-urgence.html) : rinçage de l’œil d’au moins 15 minutes.
- [NHS, Contact dermatitis](https://www.nhs.uk/conditions/contact-dermatitis/) : rinçage de la peau à l’eau tiède, signes, délai de quelques heures à quelques jours.
- [aha! Centre d’Allergie Suisse et OFSP, isothiazolinones (08/2019)](https://www.bag.admin.ch/dam/fr/sd-web/pwsQjNIVEQG9/factsheet-isothiazolinone.pdf) : conservateurs des préparations à l’eau, sensibilisateurs cutanés, réaction 24 à 96 heures après l’exposition.
- [DermNet, Methylisothiazolinone allergy](https://www.dermnetnz.org/topics/methylisothiazolinone-allergy/) ; Cotton et al., Pediatr Dermatol 2017 ([PMID 28523864](https://pubmed.ncbi.nlm.nih.gov/28523864/)) : risque chez l’enfant.

Vie privée :

- [Sénat, Code pénal, art. 444-3 à 444-9](https://www.senat.fr/reglement/pouvoirs_publics65.html) (Légifrance en 403).
- [DPJJ, présomption de non-discernement](https://www.justice.gouv.fr/sites/default/files/migrations/portail/art_pix/cjpm_ft_presomption_non_discernement.pdf).
