# Parcours Premiers pas avec l’imprimante 3D — Centauri Carbon 2

Onze leçons de 15 à 20 minutes pour installer l’Elegoo Centauri Carbon 2 (CC2) et imprimer ses premières pièces en PLA. L’adulte est l’opérateur de la machine et l’enfant est le copilote. Le parcours vise les enfants de 10 ans et plus (`audience.minAge` = 10).

## Une fiche atelier pour toutes les configurations

La première leçon fait remplir une fiche atelier à quatre cases. Les leçons suivantes contiennent un tronc commun et des étapes dont le titre commence par « Si… ». L’enfant ne lit que celles qui correspondent à sa fiche.

| Case               | Choix                                                     | Titre des étapes conditionnelles                                                                        |
| ------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Machine            | CC2 simple · Combo (CANVAS)                               | « Si tu as la CC2 simple » · « Si tu as le module CANVAS »                                              |
| Envoi des fichiers | Clé USB · réseau local (LAN Only) · cloud (compte parent) | « Si tu imprimes par clé USB » · « Si tu utilises le réseau local » · « Si tu utilises le cloud »       |
| Trancheur          | OrcaSlicer · ElegooSlicer                                 | « Si tu utilises ElegooSlicer » · « … et OrcaSlicer »                                                   |
| Filament           | Échantillon · Elegoo PLA RFID · PLA d’une autre marque    | « Si tu n’as que l’échantillon » · « … et une bobine RFID » · « Si ta bobine vient d’une autre marque » |

Le modèle de contenu ne filtre pas les étapes selon la fiche : les blocs sont des étapes ordinaires. La leçon `assemble-canvas` ne concerne que le Combo et l’indique dès sa première étape.

| Module                      | Leçons                                                                   | Durée indicative |
| --------------------------- | ------------------------------------------------------------------------ | ---------------: |
| Préparer l’atelier          | Règles et fiche, déballage, montage du CANVAS (Combo), premier démarrage |           80 min |
| Première impression         | Charger le PLA, modèle préchargé, retirer et nettoyer                    |           55 min |
| De mon fichier à mon objet  | Trancher le cube, imprimer et mesurer, plaque en une ou deux couleurs    |           60 min |
| Diagnostiquer et entretenir | Défauts courants et entretien de la semaine                              |           20 min |

Compter environ 3 h 35 de séances, ou 3 h 15 pour la version simple, qui saute la leçon CANVAS. La calibration et les impressions se font en temps masqué : elles démarrent en fin de leçon et se vérifient au début de la suivante.

## Ordre conseillé avec les autres parcours

Suivre les modules 1 et 2, puis les trois leçons du parcours `3d-printing` (OrcaSlicer), puis les modules 3 et 4. La leçon `print-freecad-plate` utilise la plaque du projet final FreeCAD (60 × 30 × 5 mm, deux trous de Ø 6 mm) ou la plaque d’exercice de 40 × 25 × 5 mm du parcours `3d-printing`. Le modèle de contenu ne gère pas de prérequis entre parcours : les leçons le rappellent dans leur texte.

## Matériel

La machine, du PLA uniquement (l’échantillon livré, puis une bobine de 1 kg conseillée), une clé USB FAT32 de 16 Go au plus, un pied à coulisse, un mètre ruban, une lampe de poche, un carnet d’atelier, des gants thermiques pour l’adulte et un anneau de porte-clés.

Prométhée ne fournit pas de STL de cube. Pour la leçon `slice-calibration-cube`, l’adulte choisit : l’enfant modélise le cube de 20 mm dans FreeCAD, ou l’ajoute dans le trancheur avec `Ajouter une primitive > Cube` (`Add Primitive > Cube`) puis le met à l’échelle à 20 mm. Ce menu existe dans OrcaSlicer ; sa présence dans ElegooSlicer, dérivé d’OrcaSlicer, est à vérifier.

Avant la séance de premier démarrage, l’adulte décide s’il met à jour le micrologiciel. S’il le fait, il le fait seul, avant la séance, ce qui allège la leçon `first-boot-calibration`.

## Sécurité et vie privée

- Les manuels V2.0 (CC2) et V3.0 (Combo) réservent l’appareil à des personnes qualifiées et déconseillent les lieux où des enfants sont présents, alors que le manuel Combo V1.3 demande la supervision d’un adulte. Le parcours retient le cadre « adulte opérateur, enfant copilote ». **Condition de publication** : ce cadre doit être validé explicitement par le propriétaire avant toute publication ; il ne l’est pas encore.
- Les seuils de 50 °C pour la buse et 40 °C pour le plateau sont des règles de l’atelier, pas des valeurs Elegoo. Chaque étape où l’enfant met les mains dans la machine commence par la lecture de l’écran : aucune impression en cours, buse sous 50 °C, plateau sous 40 °C, porte ouverte par l’adulte. Une machine éteinte et débranchée n’est pas forcément froide.
- Le bouton `Print` des trancheurs peut lancer l’impression dès l’envoi. Les leçons exigent avant le clic : tôle vérifiée, porte fermée, mains dehors, adulte devant la machine.
- Le CANVAS est en haut de la machine (743 mm de haut pour le Combo). L’enfant ne monte jamais sur une chaise ni sur un escabeau : l’adulte fait les gestes en hauteur.
- Règle 6 de l’atelier : fumée, odeur de brûlé ou bruit anormal, l’enfant s’éloigne et l’adulte coupe l’interrupteur. La pièce est aérée après chaque impression.
- Pendant une mise à jour du micrologiciel, on ne coupe pas l’alimentation, sauf urgence.
- Pendant une impression, un adulte reste dans la maison et passe voir la machine de temps en temps.
- Le compte cloud est toujours celui du parent : la politique de confidentialité Elegoo exclut les enfants et exige un utilisateur majeur. En mode cloud, la machine transmet à Elegoo des données de fonctionnement et parfois des images de la caméra. Règle de l’atelier : l’enfant ne colle pas son visage à la vitre et l’adulte ne partage aucune image où il apparaît.

## À relever au déballage

Les leçons demandent de « vérifier sur ton écran » les points que la documentation ne confirme pas. Les relevés permettront de réviser les textes avec `--revise-from` :

1. libellés français des menus (barre latérale, Filament ou CANVAS, `Load`, `Unload`, `Edit`, `LAN Only`, `Check for Updates`, `Calibration`) ;
2. déroulé de l’assistant de premier démarrage, liaison au compte obligatoire ou non, Wi-Fi obligatoire ou non ;
3. nom exact de l’auto-test complet et durée réelle de la calibration ;
4. CC2 simple : déroulé du chargement et du déchargement à l’écran ;
5. Combo : fenêtre d’association couleurs et emplacements, état « en attente » après impression ;
6. emplacement de la goulotte ou du bac de purge et de l’interrupteur ;
7. fonctionnement de `Check for Updates` en mode LAN Only ;
8. envoi depuis OrcaSlicer par l’hôte ElegooLink avec code d’accès ;
9. outil `Plage de hauteur` (`Height Range`) d’OrcaSlicer à l’écran et acceptation de son G-code multicolore par la machine ;
10. longueur de l’échantillon et durées réelles du cube et de la plaque ;
11. comportement de la machine à l’ouverture de la porte pendant une impression ;
12. confirmation demandée ou non par le bouton `Print` avant le lancement ;
13. présence du mot « LITE » dans la version du micrologiciel, à comparer à la plaque signalétique ;
14. températures déjà remplies ou non dans la fenêtre `Edit` du CANVAS pour l’échantillon ;
15. type de plaque du trancheur qui correspond à la face « PLA » lisse de la tôle ;
16. menu qui ouvre l’assistant de configuration d’OrcaSlicer, et présence de `Ajouter une primitive > Cube` dans ElegooSlicer ;
17. essuie-buse à visser ou non selon la version du manuel Combo.

## Sources

Elegoo :

- [Manuel Centauri Carbon 2 V2.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20User%20Manual%20English-V2.0.pdf)
- [Manuel Centauri Carbon 2 Combo V3.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20Combo%20User%20Manual-English-V3.0.pdf)
- [Fiche produit et contenu de la boîte](https://eu.elegoo.com/products/centauri-carbon-2)
- [Wiki Centauri 2 Series](https://wiki.elegoo.com/en/centauri-carbon-2-combo) et [FAQ CC2 Combo](https://wiki.elegoo.com/en/faq/centauri-carbon-2-combo)
- [Connexion LAN et WAN, ElegooSlicer et Matrix](https://wiki.elegoo.com/en/centauri-carbon-2-combo/how-to-connect-the-printer-using-elegoo-slicer-and-elegoo-matrix-app)
- [Chargement bloqué et numéros des porte-bobines](https://wiki.elegoo.com/en/centauri-carbon-2-combo/troubleshooting/filament-load-is-stuck)
- [Contrôle du diamètre du filament](https://wiki.elegoo.com/en/centauri-carbon-2-combo/filament-diameter-inspection-guide)
- [Bobines en plastique et adaptateur de 72 mm](https://wiki.elegoo.com/en/centauri-carbon-2-combo/how-to-use-plastic-spool-filament)
- [Coloriage multicolore dans ElegooSlicer](https://wiki.elegoo.com/en/centauri-carbon-2-combo/elegoo-slicer-multi-color-printing-model-coloring-guide)
- [Guide d’entretien](https://wiki.elegoo.com/en/centauri-carbon-2-combo/printer-maintenance-guide) et [débouchage de la buse](https://wiki.elegoo.com/en/centauri-carbon-2-combo/unclogging-the-nozzle)
- [Mise à niveau CC2 vers Combo](https://wiki.elegoo.com/en/centauri-carbon-2-combo/upgrade-centauri-carbon-2-to-centauri-carbon-2-combo)
- [Politique de confidentialité](https://www.elegoo.com/pages/privacy-policy)

Trancheurs :

- [Profils Elegoo d’OrcaSlicer (CC2)](https://github.com/SoftFever/OrcaSlicer/tree/main/resources/profiles/Elegoo) et [hôte ElegooLink](https://github.com/SoftFever/OrcaSlicer/blob/main/src/slic3r/Utils/ElegooLink.cpp)
- [Traduction française d’OrcaSlicer](https://github.com/SoftFever/OrcaSlicer/blob/main/localization/i18n/fr/OrcaSlicer_fr.po) : libellés français cités entre parenthèses avec leur nom anglais (`Densité de remplissage`, `Nombre de parois`, `Activer les supports`, `Découper la plaque`, `Exporter le fichier G-code`, `Type de plaque`, `Type de bordure`, `Ajouter une primitive`, `Redimensionner`, `Échelle uniforme`, `Assistant de configuration`, `Imprimante Physique`, `Mettre en couleur`, `Plage de hauteur`, `Tour d’amorçage`)
- [ElegooSlicer](https://github.com/ELEGOO-3D/ElegooSlicer) et [ses versions publiées](https://github.com/ELEGOO-3D/ElegooSlicer/releases)

Tests et sites cités dans les leçons (durée de calibration, accroche de la face lisse, durée d’un changement de couleur, échantillon de PLA blanc, mot « LITE » du micrologiciel de la Centauri 2) :

- [Tom’s Hardware](https://www.tomshardware.com/3d-printing/elegoo-centauri-carbon-2-review)
- [Notebookcheck](https://www.notebookcheck.net/Elegoo-Centauri-Carbon-2-3D-printer-review-Lot-of-features-for-not-a-lot-of-money.1239803.0.html)
- [printer-hub, Centauri 2 : problèmes connus](https://printer-hub.com/posts/elegoo-centauri-2-known-issues)
