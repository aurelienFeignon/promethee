# Parcours Ma première impression — Centauri Carbon 2

Six leçons de 10 à 15 minutes pour qu’un enfant fabrique son premier objet avec l’Elegoo Centauri Carbon 2 (CC2) : un porte-clés en PLA qui porte ses initiales ou un pseudo inventé. L’adulte est l’opérateur de la machine et l’enfant est le copilote. Le parcours vise les enfants de 10 ans et plus (`audience.minAge` = 10, âge du profil apprenant visé : 10 ans).

## Prérequis : la machine et le trancheur sont prêts avant la première leçon

Le parcours ne couvre ni le montage, ni la calibration, ni le chargement du filament, ni l’installation du trancheur. Avant la première leçon, l’adulte prépare seul :

- la machine, avec tout le module « Préparer l’atelier » du parcours `3d-printer-start` (`workshop-rules`, `unbox-and-assemble`, `assemble-canvas` pour le Combo, `first-boot-calibration`) et sa leçon « Charger et décharger le PLA » (`load-filament`) ;
- le trancheur, avec les deux étapes « Pour l’adulte, avant la séance » de `hello-printer` (OrcaSlicer ou ElegooSlicer) ;
- s’il utilise le réseau local : le mode `LAN Only` activé sur la machine avec un code d’accès, et le trancheur relié à la machine (mêmes étapes).

La première étape de `hello-printer` fait cocher ces points dans un carnet d’atelier en papier et arrête la séance s’il en manque un. Le modèle de contenu ne gère pas de prérequis entre parcours : le résumé et les leçons le disent en toutes lettres.

## Plan

| Module                    | Leçon                                                     |  Durée |
| ------------------------- | --------------------------------------------------------- | -----: |
| Rencontre avec la machine | `hello-printer` — Faire connaissance avec l’imprimante    | 15 min |
|                           | `build-my-plate` — Construire ma plaque                   | 15 min |
|                           | `design-my-keychain` — Dessiner mon porte-clés            | 15 min |
|                           | `start-and-watch` — Lancer et regarder la première couche | 15 min |
| Je l’ai fait !            | `unbox-my-object` — Décoller et découvrir mon objet       | 15 min |
|                           | `whats-next` — Raconter et choisir la suite               | 10 min |

Environ 1 h 25 de séances. L’impression du porte-clés (environ 20 couches, durée à mesurer au tranchage) se fait en temps masqué entre `start-and-watch` et `unbox-my-object`. L’installation du trancheur, sa liaison au réseau local, la fiche d’urgence et la lecture du pourquoi des règles se font avant la séance : elles ne comptent pas dans la durée de `hello-printer`.

Objectifs observables :

1. `hello-printer` : nommer la bobine, la buse, le plateau, les deux faces de la tôle et la porte ; dire les trois règles de l’atelier ; calculer 20 couches de 0,2 mm pour 4 mm ; noter le nom du trancheur installé.
2. `build-my-plate` : choisir 1 à 4 caractères sans prénom réel et les écrire dans le carnet ; vérifier les profils et le type de plateau `Plaque PEI texturée` ; lire les cotes de la plaque de 50 × 22 × 3 mm et voir le cylindre de Ø 5 mm la traverser ; projet `portecles` enregistré.
3. `design-my-keychain` : ajouter le texte en relief de 1 mm, trancher, comparer les couches au calcul, voir le trou ouvert et les lettres au curseur ; `portecles.gcode` exporté par l’enfant sur la clé, l’adulte à côté, ou projet enregistré, sans rien envoyer.
4. `start-and-watch` : faire la check-list avec l’adulte, le regarder lancer l’impression à distance et reconnaître une bonne première couche.
5. `unbox-my-object` : décoller la pièce froide, observer les couches, mesurer environ 50 × 22 × 4 mm, monter l’anneau.
6. `whats-next` : raconter « idée, trancheur, impression, objet » et choisir la suite.

## Deux trancheurs, sans préférence

L’adulte installe OrcaSlicer ou ElegooSlicer avant la première séance, en suivant les étapes « Pour l’adulte » de `hello-printer`. Les leçons ont un tronc commun et des étapes « Si tu utilises OrcaSlicer » / « Si tu utilises ElegooSlicer » (`If you use OrcaSlicer` / `If you use ElegooSlicer`) là où les gestes diffèrent : installation, ajout du texte en relief, envoi en réseau local. Dans les leçons sur le trancheur, les gestes réservés à l’adulte commencent par « Pour l’adulte : » et ceux de l’enfant par « Toi ». Les libellés d’OrcaSlicer sont cités en français avec leur nom anglais. Ceux d’ElegooSlicer sont cités en anglais d’après la documentation Elegoo. Tout ce qui n’est pas confirmé par une source porte la mention « vérifie sur ton écran ».

La plaque du porte-clés n’est pas fournie en STL : l’adulte la construit dans le trancheur pendant `build-my-plate` (`Ajouter une primitive > Cube` mis à 50 × 22 × 3 mm, puis `Ajouter une partie négative > Cylindre` de Ø 5 mm, centré à 6 mm d’un petit bord), la renomme `portecles` et enregistre le projet. Le texte, ajouté dans `design-my-keychain`, fait 10 mm de haut et 1 mm de relief, police grasse.

Pour une première impression, la tôle est posée face texturée vers le haut, celle qui accroche le mieux. Dans OrcaSlicer, cette face correspond au type de plateau `Plaque PEI texturée` (`Textured PEI Plate`) et à « Plateau texturé (côté A) » dans la fenêtre d’envoi ElegooLink. La face lisse correspond à `Cool Plate/Plaque PLA` et à « Plateau lisse (côté B) ».

Note pour l’adulte, dans ce README seulement et pas dans la leçon : Elegoo présente la face lisse comme celle marquée PLA. Le parcours prend quand même la face texturée, parce que c’est le type de plateau par défaut du profil CC2 d’OrcaSlicer et qu’elle accroche mieux.

## Envoi local uniquement, sans cloud

Ce parcours n’utilise pas le cloud : clé USB (FAT32, 16 Go au plus, fichier `portecles.gcode` à la racine) ou réseau local en mode `LAN Only` avec code d’accès, qui relie la machine à l’ordinateur sans passer par le cloud ni par un compte. Ce que la machine transmet d’autre en `LAN Only` n’est pas vérifié. L’envoi en LAN Only depuis OrcaSlicer passe par l’hôte ElegooLink, qu’Elegoo ne documente pas : la clé USB reste le secours. Aucun compte n’est créé dans les trancheurs.

Règle commune avec `3d-printer-start` (décision du 26/12/2026), aucune source n’imposant qui exporte : l’enfant peut exporter le G-code sur l’ordinateur, l’adulte à côté ; c’est toujours l’adulte qui branche et retire la clé sur la machine. Si la machine ne lit pas la clé, l’adulte essaie une autre clé, plus petite. Les 32 Go cités ailleurs viennent des [pages Elegoo Neptune 4](https://wiki.elegoo.com/neptune/neptune-4-series-unable-to-read-usb-drive), pas de la CC2.

En réseau local, on envoie seulement le fichier, puis on lance depuis l’écran de la machine (`Fichiers > Local`), comme avec la clé. Dans OrcaSlicer, la fenêtre d’envoi ElegooLink n’a qu’un bouton `Envoyer` (`Upload`) et des cases `Envoyer & Imprimer` (`Upload and Print`) et `Timelapse` dont l’état est mémorisé d’un envoi à l’autre : l’adulte les décoche et les vérifie à chaque envoi.

## Sécurité et vie privée

- **Publication** : comme pour `3d-printer-start`, le cadre « adulte opérateur, enfant copilote » est validé par Aurélien, c’est-à-dire accepté par lui comme décision de l’atelier ; parcours publié le 26/12/2026. Les manuels V2.0 (CC2) et V3.0 (Combo) réservent l’appareil à des personnes qualifiées et déconseillent les lieux où des enfants sont présents. Ce cadre n’est donc validé ni par Elegoo ni par un professionnel de la sécurité : il s’écarte des manuels.
- Chaque leçon a une étape dont le titre commence par « Sécurité » et se termine par une étape « Résultat attendu. ». Le test `content-sources.test.ts` le vérifie.
- Trois règles enfant, version courte des six règles du parcours complet : porte fermée et mains dehors ; lire l’écran avant de toucher (aucune impression en cours, buse sous 45 °C, plateau sous 40 °C, seuils de l’atelier et non valeurs Elegoo) ; fumée, odeur de brûlé ou bruit anormal, l’enfant sort de la pièce et l’adulte débranche la machine à la prise murale ou à la multiprise. S’y ajoutent : pas d’impression la nuit ni sans adulte à la maison, aération après chaque impression. Le métal brûle en une minute dès 51 °C (ISO 13732-1). Le seuil de la buse est passé de 50 à 45 °C pour garder une vraie marge, parce que l’écran affiche la température d’une sonde placée dans le bloc de chauffe, pas celle de la surface : une goutte de plastique sur la buse peut avoir quelques degrés d’écart. Cette explication, comme le pourquoi des autres règles (20 premières minutes, filtre et aération, petites pièces, lunettes, rien de relancé après une fumée, asthme), est dans l’étape « Pour l’adulte, avant la séance : le pourquoi des règles » de la première leçon. Pendant la séance, l’enfant lit des règles courtes (environ 160 mots) et recopie des mots-clés.
- **Préparation avant la séance** : la première leçon commence par deux étapes pour l’adulte seul, « Pour l’adulte, avant la séance : la fiche d’urgence » et « … : le pourquoi des règles ». Elles se lisent et se préparent avant la séance et ne comptent pas dans la durée de la leçon. Pendant la séance, l’enfant ne lit pas la fiche : l’étape « Où est la fiche ? » la lui montre et fait lire seulement les lignes fumée et brûlure.
- **Fiche d’urgence papier** : l’adulte la prépare à la main **avant** la première leçon (`hello-printer`) ; sa préparation ne compte pas dans la durée de la leçon. Elle fait partie de la check-list d’ouverture de `hello-printer` : sans elle, la séance s’arrête. Elle est affichée près de la machine et reste sur papier, jamais dans Prométhée. Elle suit le texte final vérifié le 24 décembre 2026 : numéros 18, 15, 112 et 114 par SMS, une case pour le centre antipoison de la région et le 01 45 42 59 59, numéro national qui transfère vers le centre le plus proche (corrigé le 31/12/2026 ; une fiche papier déjà écrite se complète à la main), adresse du logement, interrupteur et prise à débrancher ; flammes (tout le monde sort, l’adulte ferme la porte de la pièce sans la verrouiller et appelle le 18 ou le 112, personne ne rouvre la pièce avant les pompiers, pas d’eau sur la machine, prise murale ou multiprise débranchée seulement sans approcher du feu) ; fumée ou odeur sans flamme (l’enfant sort, l’adulte débranche la prise sans ouvrir la porte de la machine ; si une flamme apparaît ou si la fumée continue, on sort, l’adulte ferme la porte de la pièce et on appelle le 18, sans rouvrir la pièce avant les pompiers ; sinon, une fois la fumée arrêtée, on aère et on attend que la machine ait refroidi avant de l’ouvrir ; rien n’est relancé pendant la séance et l’adulte refuse la reprise d’impression proposée au rallumage) ; œil (ne pas frotter, mains lavées, lentilles retirées, eau tiède, aucun objet rigide ; urgences ophtalmologiques si ça ne sort pas, si ça fait mal, si la vue est floue ou en cas de doute ; objet planté : ne rien retirer, ne pas rincer, le 15 ; produit : rincer au moins 15 minutes l’œil ouvert, lentilles retirées seulement si c’est facile, puis centre antipoison ou 15 avec l’emballage) ; brûlure d’un enfant (eau du robinet ni glacée ni chaude pendant 10 minutes, l’enfant gardé au chaud, car la Croix-Rouge déconseille de prolonger au-delà chez l’enfant ; ni glace, ni corps gras, ni dentifrice, cloques non percées ; le 15 sans hésiter, et toujours pour une cloque, le visage, la bouche ou les mains, une brûlure électrique ou un doute ; brûlure étendue : appeler pendant l’arrosage, le 15 dira la suite) ; pile bouton avalée (le 15 immédiatement, même usée) ; gêne respiratoire (air frais, traitement de secours habituel, le 15 si ça ne passe pas vite). Pas d’extincteur ni de couverture anti-feu comme étape. **À faire (TODO)** : la fiche n’a pas encore été relue par un professionnel de santé ; le parcours est publié sans cette relecture, par décision d’Aurélien du 26/12/2026.
- Fumées : PLA uniquement ; pas le nez devant la machine pendant les 20 premières minutes d’une impression, où UL a mesuré le pic d’émission ; aération après chaque impression : dans l’étude UL, une enceinte ventilée et filtrée retenait environ 99,7 % des particules mais seulement 69,5 % des COV (composés organiques volatils). Ces chiffres ne sont pas ceux de la CC2, et un filtre n’agit que s’il est en place et en bon état.
- Filtre HEPA et charbon actif de la CC2 : pièce d’usure vendue en rechange par Elegoo, sans intervalle de remplacement officiel. Son entretien est suivi dans la leçon `diagnose-and-maintain` du parcours complet.
- Lunettes, une seule règle partout : quand on coupe le filament ou une bavure à la pince, l’adulte porte des lunettes de protection, et l’enfant aussi s’il est à côté ; sinon, il garde son visage à distance.
- Après une fumée, une odeur de brûlé ou un bruit anormal, rien n’est relancé pendant la séance ; l’adulte cherche la cause avec `diagnose-and-maintain` et refuse la reprise d’impression que l’écran peut proposer au rallumage (affichage à vérifier).
- Emplacement : détecteur de fumée dans le logement (obligatoire), testé chaque mois, et un autre près de l’atelier ; rien d’inflammable sur la machine ni autour ; prise murale atteignable sans passer au-dessus de la machine, car l’interrupteur de la CC2 est à l’arrière. En cas d’urgence, l’adulte coupe le courant à la prise murale ou à la multiprise, seulement sans danger.
- Asthme, dans les règles de l’atelier et non sur la fiche : une personne asthmatique demande l’avis de son médecin avant de participer et, par prudence, n’attend pas dans la pièce pendant l’impression. C’est une précaution, pas une recommandation officielle.
- Pied à coulisse électronique : sa pile bouton reste dans l’appareil fermé, rangé hors de portée des petits ; pile avalée, le 15 immédiatement.
- L’enfant le dit tout de suite à l’adulte s’il se brûle, même un peu, ou si quelque chose entre dans son œil : ce n’est jamais une faute.
- Petites pièces, vis, purge et chutes de plastique : rangées ou jetées hors de portée des enfants de moins de 3 ans de la maison.
- Le CANVAS est en haut de la machine : l’enfant ne monte jamais sur une chaise ni sur un escabeau.
- **Lancement (décision du 26/12/2026, relectures)** : l’enfant choisit le fichier avec l’adulte et en lit le nom ; seul l’adulte touche l’écran de la machine, de l’icône Fichiers jusqu’au lancement, CANVAS compris (l’enfant montre l’emplacement du doigt). L’enfant recule et regarde à distance ; l’adulte lance et relance lui-même, toujours depuis l’écran de la machine : en réseau local ou en cloud, il envoie seulement le fichier, sans lancer. Règle générale de l’atelier : l’enfant ne touche pas l’écran ni les boutons de la machine, c’est l’adulte qui le fait ; l’enfant lit l’écran et dit ce qu’il voit.
- Le bouton `Print` (« Imprimer la plaque » dans OrcaSlicer) ouvre l’envoi, et une case `Envoyer & Imprimer` restée cochée lance l’impression dès l’envoi : on ne le touche pas pendant `build-my-plate` ni `design-my-keychain`. Dans `start-and-watch`, l’adulte décoche `Envoyer & Imprimer` et `Timelapse` (la caméra filmerait), et avant le clic il faut tôle vérifiée, porte fermée, mains dehors, adulte devant la machine.
- Grattoir et pince coupante restent dans les mains de l’adulte.
- Vie privée : initiales ou pseudo inventé, jamais le prénom réel. Le texte s’écrit dans un carnet papier et dans le trancheur local, jamais sur un site extérieur à l’atelier ; ni prénom, ni nom, ni adresse, ni école. Depuis la décision A15 du 26/12/2026, la leçon `whats-next` présente aussi le gabarit `text-keychain` (« Porte-clés à texte ») de Prométhée, à utiliser avec l’adulte : l’enfant y tape son texte, le STL est rendu dans le navigateur seulement et téléchargé sous `portecles.stl`, sans être enregistré ni envoyé, et il ne va pas dans la bibliothèque. Les leçons `hello-printer`, `build-my-plate` et `design-my-keychain` ne disent donc plus « jamais dans Prométhée » pour ce texte ; les notes du carnet restent hors de Prométhée. Noms de fichiers et d’objet neutres (`portecles`, `portecles.gcode`). Rien qui porte les initiales ou le pseudo ne va dans la bibliothèque partagée : l’encart « Ma réalisation » reste vide dans `whats-next`. Photo de l’objet seul, sans visage, qui reste sur l’appareil de l’adulte : ni dans Prométhée ni en ligne. La caméra de la machine impose de ne pas coller son visage à la vitre.
- Pas de mécanique addictive : pas de compte à rebours, de série ni de comparaison. La durée prévue est une information, et l’échec de la première couche est présenté comme normal, avec la loutre en secours.

## Impression de secours

Si la première couche se décolle, l’adulte arrête l’impression, attend que la buse soit sous 45 °C et le plateau sous 40 °C, puis retire le plastique raté hors de la machine et remet la tôle propre, face texturée vers le haut et bien à plat. Avant toute relance : tôle vérifiée, porte fermée, mains dehors, et un adulte devant la machine. S’il voit du plastique collé autour de la buse, on ne relance rien ce jour-là. Sinon, ou si le fichier du porte-clés n’est simplement pas prêt, on refait les vérifications de l’étape « Lancer » (tôle en place, porte fermée, mains dehors, un adulte devant la machine) et l’enfant choisit avec l’adulte le modèle préchargé `ECC2_otter_PLA` (`Fichiers > Local`, environ 22 min, 18 couches) et en lit le nom, sans toucher l’écran ; puis il recule et l’adulte lance lui-même l’impression. Le porte-clés est repris à la séance suivante, après la leçon `diagnose-and-maintain` du parcours complet. La loutre est aussi le modèle de `print-preloaded-model` : dans ce cas, l’enfant pourra y choisir le _Nameplate_.

## Hors de ce parcours

- La deuxième couleur avec le CANVAS : renvoi à la leçon `print-freecad-plate` du parcours complet.
- Le cloud, l’application Elegoo Matrix et la liaison à un compte.
- Le chargement du filament par l’enfant, le cube de calibration et l’entretien : parcours complet.

Prévoir deux anneaux de porte-clés (un pour ce parcours, un pour `print-freecad-plate`), deux paires de lunettes de protection et la fiche d’urgence papier.

## À vérifier à la première séance

Ces points sont marqués « vérifie sur ton écran » dans les leçons. Les relevés permettront de réviser les textes avec `--revise-from` lors d’une prochaine révision :

1. assistant de premier lancement d’OrcaSlicer et d’ElegooSlicer, et proposition de compte dans ElegooSlicer ;
2. noms des profils CC2 et des types de plateau dans ElegooSlicer ;
3. présence de `Add Primitive > Cube`, `Add Negative Part > Cylinder` et `Rename` dans ElegooSlicer ;
4. emplacement des réglages `Hauteur` et `Profondeur` de la fenêtre `Texte en relief` d’OrcaSlicer, et sens du relief posé sur la face du dessus ;
5. nom du réglage de hauteur des lettres de l’outil `Emboss` d’ElegooSlicer ;
6. lisibilité réelle des lettres de 10 mm et durée réelle d’impression du porte-clés ;
7. fenêtre d’envoi d’OrcaSlicer vers la CC2 en LAN Only : cases `Envoyer & Imprimer` et `Timelapse` bien décochées, puis fichier visible dans `Fichiers > Local` ; fenêtre du bouton `Print` d’ElegooSlicer et cases éventuelles ;
8. emplacement des températures sur l’écran de la machine, nom du bouton de lancement, fenêtre d’association du CANVAS ;
9. présence d’une ligne de purge au début de l’impression.

## Schémas

Dix schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` des étapes. Ils reprennent l’imprimante générique et les conventions du parcours `3d-printer-start` : aucun ne reproduit la forme exacte de la CC2, ni l’écran de la machine, ni l’interface d’un trancheur.

| Fichier                                       | Leçon, étape                                                  | Ce qu’il montre                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `hello-printer-if-it-smokes`                  | `hello-printer`, « Sécurité : les trois règles de l’atelier » | la règle 3 (fumée, odeur, bruit) recopiée mot pour mot, en quatre cases numérotées                                       |
| `hello-printer-parts-and-hot-nozzle`          | `hello-printer`, « Faire le tour de la machine »              | porte vitrée, buse, tôle et plateau nommés ; buse jusqu’à 350 °C, plateau qui chauffe aussi ; bobine et écran à chercher |
| `hello-printer-keychain-height`               | `hello-printer`, « Calculer les couches de ton porte-clés »   | plaque de 3 mm, lettres de 1 mm, 4 mm en tout, une couche de 0,2 mm, sans la réponse                                     |
| `build-my-plate-hole-position`                | `build-my-plate`, « Percer le trou »                          | trou de 5 mm à 6 mm d’un petit bord, au milieu de la largeur ; cylindre de 10 mm                                         |
| `design-my-keychain-letters-next-to-the-hole` | `design-my-keychain`, « Placer les lettres »                  | lettres (exemple P3D) à côté du trou, sur le dessus de la plaque, sans dépasser du bord ; relief d’environ 1 mm          |
| `start-and-watch-sheet-textured-side-up`      | `start-and-watch`, « Vérifier la tôle »                       | face texturée vers le haut, face lisse dessous, tôle tenue par les bords                                                 |
| `start-and-watch-adult-starts-you-step-back`  | `start-and-watch`, « Lancer »                                 | vue de côté : l’adulte devant la façade vérifie, l’enfant recule, puis l’adulte lance (repère 3 sur sa main)             |
| `start-and-watch-purge-outline-fill`          | `start-and-watch`, « Observer la première couche »            | ligne de purge au bord, contour, puis intérieur ; critères d’une bonne première couche                                   |
| `unbox-my-object-wait-for-the-cold`           | `unbox-my-object`, « Sécurité : attendre le froid »           | jauges buse 45 °C et plateau 40 °C ; l’adulte ouvre la porte, sinon on attend                                            |
| `unbox-my-object-bend-the-sheet`              | `unbox-my-object`, « Décoller l’objet »                       | courber doucement, dans l’autre sens s’il résiste, puis laisser l’objet et appeler l’adulte, sans outil                  |

Textes révisés avec les schémas (titres, ordre et nombre d’étapes inchangés) :

- T1, `unbox-my-object`, « Lire l’écran » : « Si la buse est à 45 °C ou plus, ou le plateau à 40 °C ou plus, attends et relis-les toutes les quelques minutes. » (EN : “If the nozzle is at 45 °C or more, or the bed at 40 °C or more, wait and read them again every few minutes.”), comme dans `3d-printer-start` ;
- T2, `unbox-my-object`, « Décoller l’objet » : ajout de « S’il résiste encore, laisse-le sur la tôle et demande à l’adulte. Tu ne prends ni grattoir ni outil. » (EN : “If it is still stuck, leave it on the sheet and ask the adult. Do not use a scraper or any tool.”) ;
- T3, `hello-printer`, règle 3 : inchangée. La relecture proposait « l’adulte … appelle le 18 » en français ; la phrase actuelle (« on appelle le 18 ») est citée mot pour mot par la fiche d’impression (`content/print-slip/print-slip.json`), les modèles STL et trois parcours imprimante : l’harmonisation se fera en une seule passe sur tous ces textes, sur décision d’Aurélien ;
- T4, `hello-printer`, « Faire le tour de la machine » : ajout de « Le plateau chauffe aussi : on ne le touche pas quand la machine chauffe ou imprime. » (EN : “The bed heats up too: we don’t touch it while the machine heats up or prints.”).

Le quiz `start-and-watch` change aussi (question 2 : « encore à 40 °C ou plus », “still at 40 °C or more”, dans le choix et dans l’explication).

Précisions de faits : 350 °C est la température maximale que la buse peut atteindre, pas celle d’une impression en PLA (environ 210 °C). « Courbe dans l’autre sens » est une pratique de l’atelier, pas une consigne d’Elegoo.

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine :

```sh
git show 17f7106:content/my-first-print/course.json > data/my-first-print-avant.json
pnpm content:publish content/my-first-print/course.json --revise-from data/my-first-print-avant.json
pnpm content:publish-quiz my-first-print content/my-first-print/quizzes/start-and-watch.json --revise
```

La base `17f7106` a la même empreinte que la version en production (`47360319…`, calculée par `courseDigest` sur le parcours lu). Les autres quiz ne changent pas. Comme pour tout parcours illustré, la migration `20261231150000_lesson_figures` doit être appliquée et les téléphones doivent avoir l’APK qui affiche les schémas.

## Quiz

Décision d’Aurélien : chaque leçon du parcours a un quiz de 3 questions à 3 choix, soit 6 fichiers. Sur une leçon qui ouvre un outil de l’atelier, l’outil s’ouvre quand l’enfant a les 3 bonnes réponses dans la même tentative ; sur les autres, le quiz vérifie la compréhension sans rien bloquer. Les réessais sont illimités, sans score ni compte à rebours, et l’explication s’affiche pour chaque réponse fausse.

Les fichiers sont dans `quizzes/<leçon>.json` (`module`, `lesson`, `questions` : `correct`, puis `fr` et `en` avec `prompt`, `choices` a/b/c et `explanation`). Limites : 300 caractères pour l’énoncé et chaque choix, 1 200 pour l’explication. Ils ne modifient pas `course.json`. Ils ont été publiés les 27 et 28/12/2026 avec `pnpm content:publish-quiz my-first-print content/my-first-print/quizzes/<leçon>.json` ; un quiz modifié se republie avec `--revise` (README racine, « Publier un parcours »).

Règles suivies : les questions ne portent que sur le texte publié de la leçon, d’abord les règles de sécurité et les rôles (qui fait quoi, conduite d’arrêt), puis une notion technique. Une seule bonne réponse, des distracteurs plausibles mais contredits par la leçon, pas de piège de formulation. La bonne réponse change de position. L’explication cite la règle mot pour mot, dit pourquoi les autres choix ne conviennent pas, nomme l’étape à relire et finit par « Ce n’est pas grave ». Le texte anglais suit le texte anglais publié de la leçon.

| Leçon                | Question                                                                    | Bonne réponse |
| -------------------- | --------------------------------------------------------------------------- | :-----------: |
| `hello-printer`      | Qui appuie sur le bouton de lancement (rôles)                               |       a       |
|                      | Odeur de brûlé pendant l’impression (conduite d’arrêt, rien relancé)        |       c       |
|                      | Nombre de couches de 0,2 mm pour 4 mm (20)                                  |       b       |
| `build-my-plate`     | Quel texte mettre sur le porte-clés (initiales ou pseudo, jamais le prénom) |       b       |
|                      | Le bouton Print aujourd’hui (on ne clique pas)                              |       c       |
|                      | À quoi sert le cylindre en partie négative (le trou de l’anneau)            |       b       |
| `design-my-keychain` | Nom du fichier ou du projet (neutre, court, sans accent)                    |       c       |
|                      | Quand apparaissent les lettres au curseur (dernières couches)               |       a       |
|                      | Une police aux traits très fins (en choisir une plus épaisse)               |       b       |
| `start-and-watch`    | La première couche se décolle (conduite d’arrêt, écran réservé à l’adulte)  |       b       |
|                      | Quand ouvrir la porte après l’arrêt (buse sous 45 °C et plateau sous 40 °C) |       a       |
|                      | La ligne de purge au bord du plateau                                        |       c       |
| `unbox-my-object`    | Qui coupe les fils à la pince, et avec quelle protection (adulte, lunettes) |       a       |
|                      | Épaisseur attendue à l’endroit des lettres (environ 4 mm)                   |       b       |
|                      | Durée réelle différente de la durée prévue (rien d’anormal)                 |       c       |
| `whats-next`         | Où va la photo de l’objet (sur l’appareil de l’adulte seulement)            |       b       |
|                      | Ce que fait le trancheur (découpe l’objet en couches)                       |       c       |
|                      | Qui décide de décharger le filament (l’adulte, la buse chauffe)             |       a       |

## Sources

Parcours et études internes :

- Parcours `content/3d-printer-start` : règles de l’atelier, seuils de température, modèles préchargés, relevés au déballage.
- Étude interne sur la Centauri Carbon 2 et brief pédagogique du parcours (non versionnés).

Elegoo :

- [Manuel Centauri Carbon 2 V2.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20User%20Manual%20English-V2.0.pdf) : modèles préchargés (p. 11), consignes de sécurité.
- [Manuel Centauri Carbon 2 Combo V3.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20Combo%20User%20Manual-English-V3.0.pdf)
- [Connexion LAN et WAN, ElegooSlicer et Matrix](https://wiki.elegoo.com/en/centauri-carbon-2-combo/how-to-connect-the-printer-using-elegoo-slicer-and-elegoo-matrix-app) : LAN Only, `Device > Add Printer > Connect`.
- [FAQ CC2 Combo](https://wiki.elegoo.com/en/faq/centauri-carbon-2-combo) : clé USB FAT32 de 16 Go au plus, fichier à la racine, nom court sans caractère spécial (les 32 Go viennent des [pages Elegoo Neptune 4](https://wiki.elegoo.com/neptune/neptune-4-series-unable-to-read-usb-drive)).
- Gabarit `text-keychain` : brouillon relu des gabarits OpenSCAD (non versionné), rendu dans le navigateur, nom de téléchargement `portecles.stl`, consignes de vie privée.
- [Ajouter du texte dans ElegooSlicer](https://www.elegoo.com/blogs/3d-printer-user-guide/how-to-add-text-to-a-3d-model-in-elegoo-slicer) : outil `Emboss`, `Font`, `Depth`, `Char gap`, modes `Join` et `Cut`.
- [ElegooSlicer](https://github.com/ELEGOO-3D/ElegooSlicer) et [ses versions publiées](https://github.com/ELEGOO-3D/ElegooSlicer/releases)
- [Politique de confidentialité](https://www.elegoo.com/pages/privacy-policy)

OrcaSlicer :

- [Versions publiées d’OrcaSlicer](https://github.com/SoftFever/OrcaSlicer/releases) : v2.5.4, installeurs Windows, macOS et Linux.
- [Profils Elegoo d’OrcaSlicer (CC2)](https://github.com/SoftFever/OrcaSlicer/tree/main/resources/profiles/Elegoo) et [hôte ElegooLink](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/Utils/ElegooLink.cpp)
- Code de l’interface d’OrcaSlicer : [`GUI_Factories.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/GUI_Factories.cpp) (menus `Ajouter une primitive`, `Ajouter une pièce`, `Ajouter une partie négative`, `Renommer` dans le menu d’un objet), [`Plater.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/Plater.cpp) (fenêtre ouverte pour l’hôte ElegooLink) et [`PrintHostDialogs.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/PrintHostDialogs.cpp) (`ElegooPrintHostSendDialog` : bouton `Upload`, cases `Upload and Print` et `Time-lapse` mémorisées, choix de la face de tôle).
- [Traduction française d’OrcaSlicer](https://github.com/SoftFever/OrcaSlicer/blob/main/localization/i18n/fr/OrcaSlicer_fr.po) : `Ajouter une primitive`, `Redimensionner`, `Échelle uniforme`, `Taille`, `Ajouter une partie négative`, `Cylindre`, `Déplacer`, `Ajouter une pièce`, `Texte`, `Texte en relief`, `Police`, `Hauteur`, `Profondeur`, `Découper la plaque`, `Exporter le fichier G-code`, `Imprimer la plaque`, `Envoyer`, `Envoyer & Imprimer`, `Timelapse`, `Plateau texturé (côté A)`, `Plateau lisse (côté B)`, `Plaque PEI texturée`, `Cool Plate/Plaque PLA`, `Renommer`, `Imprimante Physique`, `Enregistrer le projet`, `Type de plaque`, `Assistant de configuration`.

Sécurité et premiers secours :

- [Guide CENELEC 29](https://boss.cenelec.eu/media/Guides/CLC/29_cenelecguide29.pdf), tableau A.1 reprenant l’ISO 13732-1:2006 : seuils de brûlure par contact (métal 51 °C en 1 min, 48 °C en 10 min).
- [sante.fr, brûlure](https://www.sante.fr/brulure) : refroidir à l’eau tout de suite, aucun corps gras, ne pas percer les cloques, toujours appeler le 15 ou le 112 pour un enfant.
- [Logigramme brûlure de la DGSCGC (formation aux premiers secours)](https://enasis.fr/pluginfile.php/126514/mod_resource/content/0/Logigramme%20br%C3%BBlure.pdf) : eau tempérée de 15 à 25 °C, au moins 10 minutes, idéalement 20 chez l’adulte ; chez l’enfant, la fiche suit la Croix-Rouge (10 minutes).
- [INRS, mesures d’urgence](https://www.inrs.fr/risques/chimiques/mesures-urgence.html) : projection oculaire, rinçage d’au moins 15 minutes pour un produit, centre antipoison.
- [UL Chemical Insights, émissions des imprimantes 3D](https://chemicalinsights.ul.org/?p=39525) et [rapport sur les écoles](https://chemicalinsights.org/wp-content/uploads/2019/09/3DPrint_IAQSchools.pdf) : pic d’émission dans les 20 premières minutes, effet de l’enceinte sur les particules et les COV.
- [Croix-Rouge, que faire en cas de brûlure](https://www.croix-rouge.fr/les-gestes-de-premiers-secours/que-faire-en-cas-de-brulure) : eau tempérée, pas plus de 10 minutes d’arrosage chez l’enfant, reste du corps au chaud.
- [ameli, corps étranger dans l’œil](https://www.ameli.fr/assure/sante/urgence/corps-etrangers/oeil) : ne pas frotter, lentilles retirées, eau tiède, aucun objet rigide, critères de consultation.
- [Sécurité civile, incendie domestique](https://www.securite-civile.interieur.gouv.fr/reagir/risques-de-vie-courante/incendie-domestique) : évacuer, fermer la porte sans la verrouiller, appeler le 18 ou le 112.
- [service-public, détecteur de fumée](https://www.service-public.gouv.fr/particuliers/vosdroits/F19950) et [HAS, pile bouton](https://has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton).
- [American Lung Association, imprimantes 3D](https://www.lung.org/clean-air/indoor-air/indoor-air-pollutants/3d-printers) : précaution pour les personnes asthmatiques.
- [INRS, fabrication additive et santé](https://www.inrs.fr/risques/fabrication-additive/effets-sante)
- [Elegoo, filtre composite pour Centauri Carbon 2](https://us.elegoo.com/products/composite-filter-for-centauri-carbon-2-3-pcs) : HEPA et charbon actif, pièce de rechange.

Tiers :

- Test de la Centauri Carbon 2 par Tom’s Hardware : la face lisse de la tôle accroche moins que la face texturée.
