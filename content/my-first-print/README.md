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

Environ 1 h 25 de séances. L’impression du porte-clés (environ 20 couches, durée à mesurer au tranchage) se fait en temps masqué entre `start-and-watch` et `unbox-my-object`. L’installation du trancheur et sa liaison au réseau local se font avant la séance : elles ne comptent pas dans la durée de `hello-printer`.

Objectifs observables :

1. `hello-printer` : nommer la bobine, la buse, le plateau, les deux faces de la tôle et la porte ; dire les trois règles de l’atelier ; calculer 20 couches de 0,2 mm pour 4 mm ; noter le nom du trancheur installé.
2. `build-my-plate` : choisir 1 à 4 caractères sans prénom réel et les écrire dans le carnet ; vérifier les profils et le type de plateau `Plaque PEI texturée` ; lire les cotes de la plaque de 50 × 22 × 3 mm et voir le cylindre de Ø 5 mm la traverser ; projet `portecles` enregistré.
3. `design-my-keychain` : ajouter le texte en relief de 1 mm, trancher, comparer les couches au calcul, voir le trou ouvert et les lettres au curseur ; `portecles.gcode` sur la clé ou projet enregistré, sans rien envoyer.
4. `start-and-watch` : lancer avec l’adulte après la check-list et reconnaître une bonne première couche.
5. `unbox-my-object` : décoller la pièce froide, observer les couches, mesurer environ 50 × 22 × 4 mm, monter l’anneau.
6. `whats-next` : raconter « idée, trancheur, impression, objet » et choisir la suite.

## Deux trancheurs, sans préférence

L’adulte installe OrcaSlicer ou ElegooSlicer avant la première séance, en suivant les étapes « Pour l’adulte » de `hello-printer`. Les leçons ont un tronc commun et des étapes « Si tu utilises OrcaSlicer » / « Si tu utilises ElegooSlicer » (`If you use OrcaSlicer` / `If you use ElegooSlicer`) là où les gestes diffèrent : installation, ajout du texte en relief, envoi en réseau local. Dans les leçons sur le trancheur, les gestes réservés à l’adulte commencent par « Pour l’adulte : » et ceux de l’enfant par « Toi ». Les libellés d’OrcaSlicer sont cités en français avec leur nom anglais. Ceux d’ElegooSlicer sont cités en anglais d’après la documentation Elegoo. Tout ce qui n’est pas confirmé par une source porte la mention « vérifie sur ton écran ».

La plaque du porte-clés n’est pas fournie en STL : l’adulte la construit dans le trancheur pendant `build-my-plate` (`Ajouter une primitive > Cube` mis à 50 × 22 × 3 mm, puis `Ajouter une partie négative > Cylindre` de Ø 5 mm, centré à 6 mm d’un petit bord), la renomme `portecles` et enregistre le projet. Le texte, ajouté dans `design-my-keychain`, fait 10 mm de haut et 1 mm de relief, police grasse.

Pour une première impression, la tôle est posée face texturée vers le haut, celle qui accroche le mieux. Dans OrcaSlicer, cette face correspond au type de plateau `Plaque PEI texturée` (`Textured PEI Plate`) et à « Plateau texturé (côté A) » dans la fenêtre d’envoi ElegooLink. La face lisse correspond à `Cool Plate/Plaque PLA` et à « Plateau lisse (côté B) ».

## Envoi local uniquement, sans cloud

Ce parcours n’utilise pas le cloud : clé USB (FAT32, 16 Go au plus, fichier `portecles.gcode` à la racine) ou réseau local en mode `LAN Only` avec code d’accès, qui relie la machine à l’ordinateur sans passer par le cloud ni par un compte. Ce que la machine transmet d’autre en `LAN Only` n’est pas vérifié. L’envoi en LAN Only depuis OrcaSlicer passe par l’hôte ElegooLink, qu’Elegoo ne documente pas : la clé USB reste le secours. Aucun compte n’est créé dans les trancheurs.

En réseau local, on envoie seulement le fichier, puis on lance depuis l’écran de la machine (`Fichiers > Local`), comme avec la clé. Dans OrcaSlicer, la fenêtre d’envoi ElegooLink n’a qu’un bouton `Envoyer` (`Upload`) et des cases `Envoyer & Imprimer` (`Upload and Print`) et `Timelapse` dont l’état est mémorisé d’un envoi à l’autre : l’adulte les décoche et les vérifie à chaque envoi.

## Sécurité et vie privée

- **Condition de publication** : comme pour `3d-printer-start`, le cadre « adulte opérateur, enfant copilote » doit être validé explicitement par le propriétaire avant toute publication. Les manuels V2.0 (CC2) et V3.0 (Combo) réservent l’appareil à des personnes qualifiées et déconseillent les lieux où des enfants sont présents. Ce cadre n’est pas encore validé.
- Chaque leçon a une étape dont le titre commence par « Sécurité » et se termine par une étape « Résultat attendu. ». Le test `content-sources.test.ts` le vérifie.
- Trois règles enfant, version courte des six règles du parcours complet : porte fermée et mains dehors ; lire l’écran avant de toucher (aucune impression en cours, buse sous 50 °C, plateau sous 40 °C, seuils de l’atelier et non valeurs Elegoo) ; fumée, odeur de brûlé ou bruit anormal, l’enfant s’éloigne et l’adulte coupe l’interrupteur. S’y ajoutent : pas d’impression la nuit ni sans adulte à la maison, aération après chaque impression.
- Le CANVAS est en haut de la machine : l’enfant ne monte jamais sur une chaise ni sur un escabeau.
- Le bouton `Print` (« Imprimer la plaque » dans OrcaSlicer) ouvre l’envoi, et une case `Envoyer & Imprimer` restée cochée lance l’impression dès l’envoi : on ne le touche pas pendant `build-my-plate` ni `design-my-keychain`. Dans `start-and-watch`, l’adulte décoche `Envoyer & Imprimer` et `Timelapse` (la caméra filmerait), et avant le clic il faut tôle vérifiée, porte fermée, mains dehors, adulte devant la machine.
- Grattoir et pince coupante restent dans les mains de l’adulte.
- Vie privée : initiales ou pseudo inventé, jamais le prénom réel. Le texte s’écrit dans un carnet papier et dans le trancheur local, jamais dans Prométhée. Noms de fichiers et d’objet neutres (`portecles`, `portecles.gcode`). Rien qui porte les initiales ou le pseudo ne va dans la bibliothèque partagée : l’encart « Ma réalisation » reste vide dans `whats-next`. Photo de l’objet seul, sans visage, qui reste sur l’appareil de l’adulte : ni dans Prométhée ni en ligne. La caméra de la machine impose de ne pas coller son visage à la vitre.
- Pas de mécanique addictive : pas de compte à rebours, de série ni de comparaison. La durée prévue est une information, et l’échec de la première couche est présenté comme normal, avec la loutre en secours.

## Impression de secours

Si la première couche se décolle, l’adulte arrête l’impression, attend que la buse soit sous 50 °C et le plateau sous 40 °C, puis retire le plastique raté hors de la machine et remet la tôle propre, face texturée vers le haut et bien à plat. Avant toute relance : tôle vérifiée, porte fermée, mains dehors, et un adulte devant la machine. S’il voit du plastique collé autour de la buse, on ne relance rien ce jour-là. Sinon, ou si le fichier du porte-clés n’est simplement pas prêt, on refait les vérifications de l’étape « Lancer » (tôle en place, porte fermée, mains dehors) et l’enfant lance, à l’invitation de l’adulte, le modèle préchargé `ECC2_otter_PLA` (`Fichiers > Local`, environ 22 min, 18 couches). Le porte-clés est repris à la séance suivante, après la leçon `diagnose-and-maintain` du parcours complet. La loutre est aussi le modèle de `print-preloaded-model` : dans ce cas, l’enfant pourra y choisir le _Nameplate_.

## Hors de ce parcours

- La deuxième couleur avec le CANVAS : renvoi à la leçon `print-freecad-plate` du parcours complet.
- Le cloud, l’application Elegoo Matrix et la liaison à un compte.
- Le chargement du filament par l’enfant, le cube de calibration et l’entretien : parcours complet.

Prévoir deux anneaux de porte-clés : un pour ce parcours, un pour `print-freecad-plate`.

## À vérifier à la première séance

Ces points sont marqués « vérifie sur ton écran » dans les leçons. Les relevés permettront de réviser les textes avec `--revise-from` après une première publication :

1. assistant de premier lancement d’OrcaSlicer et d’ElegooSlicer, et proposition de compte dans ElegooSlicer ;
2. noms des profils CC2 et des types de plateau dans ElegooSlicer ;
3. présence de `Add Primitive > Cube`, `Add Negative Part > Cylinder` et `Rename` dans ElegooSlicer ;
4. emplacement des réglages `Hauteur` et `Profondeur` de la fenêtre `Texte en relief` d’OrcaSlicer, et sens du relief posé sur la face du dessus ;
5. nom du réglage de hauteur des lettres de l’outil `Emboss` d’ElegooSlicer ;
6. lisibilité réelle des lettres de 10 mm et durée réelle d’impression du porte-clés ;
7. fenêtre d’envoi d’OrcaSlicer vers la CC2 en LAN Only : cases `Envoyer & Imprimer` et `Timelapse` bien décochées, puis fichier visible dans `Fichiers > Local` ; fenêtre du bouton `Print` d’ElegooSlicer et cases éventuelles ;
8. emplacement des températures sur l’écran de la machine, nom du bouton de lancement, fenêtre d’association du CANVAS ;
9. présence d’une ligne de purge au début de l’impression.

## Sources

Parcours et études internes :

- Parcours `content/3d-printer-start` : règles de l’atelier, seuils de température, modèles préchargés, relevés au déballage.
- Étude interne sur la Centauri Carbon 2 et brief pédagogique du parcours (non versionnés).

Elegoo :

- [Manuel Centauri Carbon 2 V2.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20User%20Manual%20English-V2.0.pdf) : modèles préchargés (p. 11), consignes de sécurité.
- [Manuel Centauri Carbon 2 Combo V3.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20Combo%20User%20Manual-English-V3.0.pdf)
- [Connexion LAN et WAN, ElegooSlicer et Matrix](https://wiki.elegoo.com/en/centauri-carbon-2-combo/how-to-connect-the-printer-using-elegoo-slicer-and-elegoo-matrix-app) : LAN Only, `Device > Add Printer > Connect`.
- [FAQ CC2 Combo](https://wiki.elegoo.com/en/faq/centauri-carbon-2-combo) : clé USB FAT32 de 16 Go au plus, fichier à la racine, nom court.
- [Ajouter du texte dans ElegooSlicer](https://www.elegoo.com/blogs/3d-printer-user-guide/how-to-add-text-to-a-3d-model-in-elegoo-slicer) : outil `Emboss`, `Font`, `Depth`, `Char gap`, modes `Join` et `Cut`.
- [ElegooSlicer](https://github.com/ELEGOO-3D/ElegooSlicer) et [ses versions publiées](https://github.com/ELEGOO-3D/ElegooSlicer/releases)
- [Politique de confidentialité](https://www.elegoo.com/pages/privacy-policy)

OrcaSlicer :

- [Versions publiées d’OrcaSlicer](https://github.com/SoftFever/OrcaSlicer/releases) : v2.5.4, installeurs Windows, macOS et Linux.
- [Profils Elegoo d’OrcaSlicer (CC2)](https://github.com/SoftFever/OrcaSlicer/tree/main/resources/profiles/Elegoo) et [hôte ElegooLink](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/Utils/ElegooLink.cpp)
- Code de l’interface d’OrcaSlicer : [`GUI_Factories.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/GUI_Factories.cpp) (menus `Ajouter une primitive`, `Ajouter une pièce`, `Ajouter une partie négative`, `Renommer` dans le menu d’un objet), [`Plater.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/Plater.cpp) (fenêtre ouverte pour l’hôte ElegooLink) et [`PrintHostDialogs.cpp`](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/GUI/PrintHostDialogs.cpp) (`ElegooPrintHostSendDialog` : bouton `Upload`, cases `Upload and Print` et `Time-lapse` mémorisées, choix de la face de tôle).
- [Traduction française d’OrcaSlicer](https://github.com/SoftFever/OrcaSlicer/blob/main/localization/i18n/fr/OrcaSlicer_fr.po) : `Ajouter une primitive`, `Redimensionner`, `Échelle uniforme`, `Taille`, `Ajouter une partie négative`, `Cylindre`, `Déplacer`, `Ajouter une pièce`, `Texte`, `Texte en relief`, `Police`, `Hauteur`, `Profondeur`, `Découper la plaque`, `Exporter le fichier G-code`, `Imprimer la plaque`, `Envoyer`, `Envoyer & Imprimer`, `Timelapse`, `Plateau texturé (côté A)`, `Plateau lisse (côté B)`, `Plaque PEI texturée`, `Cool Plate/Plaque PLA`, `Renommer`, `Imprimante Physique`, `Enregistrer le projet`, `Type de plaque`, `Assistant de configuration`.

Tiers :

- Test de la Centauri Carbon 2 par Tom’s Hardware : la face lisse de la tôle accroche moins que la face texturée.
