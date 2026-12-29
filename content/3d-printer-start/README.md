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

Compter environ 3 h 35 de séances, ou 3 h 15 pour la version simple, qui saute la leçon CANVAS. La préparation de la fiche d’urgence et la lecture du pourquoi des règles, par l’adulte avant `workshop-rules`, ne comptent pas dans cette durée. La calibration et les impressions se font en temps masqué : elles démarrent en fin de leçon et se vérifient au début de la suivante.

## Ordre conseillé avec les autres parcours

Suivre les modules 1 et 2, puis les trois leçons du parcours `3d-printing` (OrcaSlicer), puis les modules 3 et 4. La leçon `print-freecad-plate` utilise la plaque du projet final FreeCAD (60 × 30 × 5 mm, deux trous de Ø 6 mm) ou la plaque d’exercice de 40 × 25 × 5 mm du parcours `3d-printing`. Le modèle de contenu ne gère pas de prérequis entre parcours : les leçons le rappellent dans leur texte.

## Matériel

La machine, du PLA uniquement (l’échantillon livré, puis une bobine de 1 kg conseillée), une clé USB FAT32 de 16 Go au plus, un pied à coulisse, un mètre ruban, une lampe de poche, un carnet d’atelier, des gants thermiques pour l’adulte, deux paires de lunettes de protection, une fiche d’urgence papier et un anneau de porte-clés.

Prométhée ne fournit pas de STL de cube. Pour la leçon `slice-calibration-cube`, l’adulte choisit : l’enfant modélise le cube de 20 mm dans FreeCAD, ou l’ajoute dans le trancheur avec `Ajouter une primitive > Cube` (`Add Primitive > Cube`) puis le met à l’échelle à 20 mm. Ce menu existe dans OrcaSlicer ; sa présence dans ElegooSlicer, dérivé d’OrcaSlicer, est à vérifier.

Avant la séance de premier démarrage, l’adulte décide s’il met à jour le micrologiciel. S’il le fait, il le fait seul, avant la séance, ce qui allège la leçon `first-boot-calibration`.

## Sécurité et vie privée

- Les manuels V2.0 (CC2) et V3.0 (Combo) réservent l’appareil à des personnes qualifiées et déconseillent les lieux où des enfants sont présents, alors que le manuel Combo V1.3 demande la supervision d’un adulte. Le parcours retient le cadre « adulte opérateur, enfant copilote ». **Publication** : cadre validé par Aurélien et parcours publié le 26/12/2026.
- Les seuils de 45 °C pour la buse et 40 °C pour le plateau sont des règles de l’atelier, pas des valeurs Elegoo. Chaque étape où l’enfant met les mains dans la machine commence par la lecture de l’écran : aucune impression en cours, buse sous 45 °C, plateau sous 40 °C, porte ouverte par l’adulte. Une machine éteinte et débranchée n’est pas forcément froide. Le métal brûle en une minute dès 51 °C (ISO 13732-1). Le seuil de la buse est passé de 50 à 45 °C pour garder une vraie marge, parce que l’écran affiche la température d’une sonde placée dans le bloc de chauffe, pas celle de la surface : une goutte de plastique sur la buse peut avoir quelques degrés d’écart. Cette explication, comme le pourquoi des autres règles (20 premières minutes, filtre et aération, petites pièces, lunettes, rien de relancé après une fumée, asthme), est dans l’étape « Pour l’adulte, avant la séance : le pourquoi des règles » de la première leçon. Pendant la séance, l’enfant lit des règles courtes (environ 160 mots) et recopie des mots-clés.
- **Préparation avant la séance** : la première leçon commence par deux étapes pour l’adulte seul, « Pour l’adulte, avant la séance : la fiche d’urgence » et « … : le pourquoi des règles ». Elles se lisent et se préparent avant la séance et ne comptent pas dans la durée de la leçon. Pendant la séance, l’enfant ne lit pas la fiche : l’étape « Où est la fiche ? » la lui montre et fait lire seulement les lignes fumée et brûlure.
- **Fiche d’urgence papier** : l’adulte la prépare à la main **avant** la première leçon (`workshop-rules`) ; sa préparation ne compte pas dans la durée de la leçon. L’emplacement de l’interrupteur et de la prise se complète après le choix de la place ou au montage ; le résultat de `unbox-and-assemble` le vérifie. Elle est affichée près de la machine et reste sur papier, jamais dans Prométhée. Elle suit le texte final vérifié le 24 décembre 2026 : numéros 18, 15, 112 et 114 par SMS, une case pour le centre antipoison régional (pas de numéro national unique), adresse du logement, interrupteur et prise à débrancher ; flammes (tout le monde sort, l’adulte ferme la porte de la pièce sans la verrouiller et appelle le 18 ou le 112, personne ne rouvre la pièce avant les pompiers, pas d’eau sur la machine, prise murale ou multiprise débranchée seulement sans approcher du feu) ; fumée ou odeur sans flamme (l’enfant sort, l’adulte débranche la prise sans ouvrir la porte de la machine ; si une flamme apparaît ou si la fumée continue, on sort, l’adulte ferme la porte de la pièce et on appelle le 18, sans rouvrir la pièce avant les pompiers ; sinon, une fois la fumée arrêtée, on aère et on attend que la machine ait refroidi avant de l’ouvrir ; rien n’est relancé pendant la séance et l’adulte refuse la reprise d’impression proposée au rallumage) ; œil (ne pas frotter, mains lavées, lentilles retirées, eau tiède, aucun objet rigide ; urgences ophtalmologiques si ça ne sort pas, si ça fait mal, si la vue est floue ou en cas de doute ; objet planté : ne rien retirer, ne pas rincer, le 15 ; produit : rincer au moins 15 minutes l’œil ouvert, lentilles retirées seulement si c’est facile, puis centre antipoison ou 15 avec l’emballage) ; brûlure d’un enfant (eau du robinet ni glacée ni chaude pendant 10 minutes, l’enfant gardé au chaud, car la Croix-Rouge déconseille de prolonger au-delà chez l’enfant ; ni glace, ni corps gras, ni dentifrice, cloques non percées ; le 15 sans hésiter, et toujours pour une cloque, le visage, la bouche ou les mains, une brûlure électrique ou un doute ; brûlure étendue : appeler pendant l’arrosage, le 15 dira la suite) ; pile bouton avalée (le 15 immédiatement, même usée) ; gêne respiratoire (air frais, traitement de secours habituel, le 15 si ça ne passe pas vite). Pas d’extincteur ni de couverture anti-feu comme étape. **À faire (TODO)** : la fiche n’a pas encore été relue par un professionnel de santé ; le parcours est publié sans cette relecture, par décision d’Aurélien du 26/12/2026.
- Fumées : PLA uniquement ; pas le nez devant la machine pendant les 20 premières minutes d’une impression, où UL a mesuré le pic d’émission ; aération après chaque impression : dans l’étude UL, une enceinte ventilée et filtrée retenait environ 99,7 % des particules mais seulement 69,5 % des COV (composés organiques volatils). Ces chiffres ne sont pas ceux de la CC2, et un filtre n’agit que s’il est en place et en bon état.
- Filtre HEPA et charbon actif de la CC2 : pièce d’usure vendue en rechange par Elegoo, sans intervalle de remplacement officiel. La leçon `diagnose-and-maintain` fait noter sa date de mise en place et son état ; l’intervalle est à demander à Elegoo. Filtre absent ou abîmé : on n’imprime pas avant de l’avoir remplacé.
- Lunettes, une seule règle partout : quand on coupe le filament ou une bavure à la pince, l’adulte porte des lunettes de protection, et l’enfant aussi s’il est à côté ; sinon, il garde son visage à distance.
- Après une fumée, une odeur de brûlé ou un bruit anormal, rien n’est relancé pendant la séance ; l’adulte cherche la cause avec `diagnose-and-maintain` et refuse la reprise d’impression que l’écran peut proposer au rallumage (affichage à vérifier).
- Emplacement : détecteur de fumée dans le logement (obligatoire), testé chaque mois, et un autre près de l’atelier ; rien d’inflammable sur la machine ni autour ; prise murale atteignable sans passer au-dessus de la machine, car l’interrupteur de la CC2 est à l’arrière. En cas d’urgence, l’adulte coupe le courant à la prise murale ou à la multiprise, seulement sans danger.
- Asthme, dans les règles de l’atelier et non sur la fiche : une personne asthmatique demande l’avis de son médecin avant de participer et, par prudence, n’attend pas dans la pièce pendant l’impression. C’est une précaution, pas une recommandation officielle.
- Pied à coulisse électronique : sa pile bouton reste dans l’appareil fermé, rangé hors de portée des petits ; pile avalée, le 15 immédiatement.
- L’enfant le dit tout de suite à l’adulte s’il se brûle, même un peu, ou si quelque chose entre dans son œil : ce n’est jamais une faute.
- Petites pièces, vis, purge et chutes de plastique : rangées ou jetées hors de portée des enfants de moins de 3 ans de la maison.
- **Lancement (décision du 26/12/2026, relectures)** : l’enfant choisit le fichier avec l’adulte et en lit le nom ; seul l’adulte touche l’écran de la machine, de l’icône Fichiers jusqu’au lancement, CANVAS compris (l’enfant montre l’emplacement du doigt). L’enfant recule et regarde à distance ; l’adulte lance et relance lui-même, toujours depuis l’écran de la machine : en réseau local ou en cloud, il envoie seulement le fichier, sans lancer. Règle générale de l’atelier : l’enfant ne touche pas l’écran ni les boutons de la machine, c’est l’adulte qui le fait ; l’enfant lit l’écran et dit ce qu’il voit. Dans `first-boot-calibration`, l’adulte touche aussi l’écran pendant l’assistant de démarrage.
- **Clé USB (décision du 26/12/2026)** : clé formatée en FAT32, de 16 Go au plus, fichier à la racine avec un nom court sans caractère spécial ; si la machine ne la lit pas, l’adulte essaie une autre clé, plus petite, et il vérifie ce point. Les 32 Go cités ailleurs viennent des [pages Elegoo Neptune 4](https://wiki.elegoo.com/neptune/neptune-4-series-unable-to-read-usb-drive), pas de la CC2. Règle commune à `3d-printer-start` et `my-first-print`, aucune source n’imposant qui exporte : l’enfant peut exporter le G-code sur l’ordinateur, l’adulte à côté ; c’est toujours l’adulte qui branche et retire la clé sur la machine.
- Le bouton `Print` des trancheurs peut lancer l’impression dès l’envoi. Les leçons exigent avant le clic : tôle vérifiée, porte fermée, mains dehors, adulte devant la machine.
- Le CANVAS est en haut de la machine (743 mm de haut pour le Combo). L’enfant ne monte jamais sur une chaise ni sur un escabeau : l’adulte fait les gestes en hauteur.
- Règle 6 de l’atelier : fumée, odeur de brûlé ou bruit anormal, l’enfant sort de la pièce et l’adulte débranche la machine à la prise murale ou à la multiprise. La pièce est aérée après chaque impression.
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
17. essuie-buse à visser ou non selon la version du manuel Combo ;
18. emplacement du filtre HEPA et charbon, date de sa mise en place, et intervalle de remplacement à demander à Elegoo.
19. **À confirmer** : position des 3 vis de transport (le texte dit deux à l’avant, une à l’arrière au centre) et leur couleur ; le schéma prévu a été retiré faute de source ;
20. **À confirmer** : sens de la nappe de l’écran (« contacts dorés tournés vers le haut ») ;
21. **À confirmer** : présence dans la boîte Combo d’un support de hub fixé par 2 vis PM3×14 et de 8 vis PM3×12, cités par le kit de mise à niveau du wiki.

## Schémas des étapes

Onze schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`. Ils sont génériques et simplifiés : aucun ne reproduit la forme exacte de la CC2.

| Leçon                    | Étape                                                   | Fichier                                   |
| ------------------------ | ------------------------------------------------------- | ----------------------------------------- |
| `workshop-rules`         | Sécurité : repérer les trois zones à risque             | `workshop-rules-risk-zones.svg`           |
| `unbox-and-assemble`     | Sécurité : machine débranchée, deux adultes pour porter | `unbox-and-assemble-two-adults-lift.svg`  |
| `assemble-canvas`        | Sécurité : l’adulte en hauteur, toi au sol              | `assemble-canvas-adult-up-high.svg`       |
| `assemble-canvas`        | Trier les vis                                           | `assemble-canvas-screw-code.svg`          |
| `assemble-canvas`        | Poser les porte-bobines à leur numéro                   | `assemble-canvas-spool-numbers.svg`       |
| `load-filament`          | Dire le trajet du filament                              | `load-filament-filament-path.svg`         |
| `print-preloaded-model`  | Observer la première couche                             | `print-preloaded-model-first-layer.svg`   |
| `remove-and-clean`       | Lire les températures                                   | `remove-and-clean-temperatures.svg`       |
| `remove-and-clean`       | Décoller la pièce                                       | `remove-and-clean-bend-sheet.svg`         |
| `print-and-measure-cube` | Mesurer X, Y et Z                                       | `print-and-measure-cube-xyz.svg`          |
| `diagnose-and-maintain`  | Associer défaut, cause et correction                    | `diagnose-and-maintain-three-defects.svg` |

Publication par révision : `git show 8a556e6:content/3d-printer-start/course.json > data/3d-printer-start-avant.json`, puis `pnpm content:publish content/3d-printer-start/course.json --revise-from data/3d-printer-start-avant.json`. L’empreinte de la version en production commence par `73a7cb4f`. Elle est calculée par `courseDigest` sur le parcours lu, donc l’empreinte brute du fichier diffère : c’est normal.

## Quiz

Décision d’Aurélien : chaque leçon qui ouvre un outil de l’atelier reçoit un quiz de 3 questions à 3 choix. L’outil s’ouvre quand l’enfant a les 3 bonnes réponses dans la même tentative. Les réessais sont illimités, sans score ni compte à rebours, et l’explication s’affiche pour chaque réponse fausse.

Les fichiers sont dans `quizzes/<leçon>.json` (`module`, `lesson`, `questions` : `correct`, puis `fr` et `en` avec `prompt`, `choices` a/b/c et `explanation`). Limites : 300 caractères pour l’énoncé et chaque choix, 1 200 pour l’explication. Ils ne modifient pas `course.json` : aucune extension ni révision du parcours n’est nécessaire pour eux. Ils ne sont pas encore publiés : sur décision d’Aurélien, chacun se publie après le parcours avec `pnpm content:publish-quiz 3d-printer-start content/3d-printer-start/quizzes/<leçon>.json` (README racine, « Publier un parcours »).

Règles suivies : les questions ne portent que sur le texte publié de la leçon, d’abord les règles de sécurité et les rôles (qui fait quoi, conduite d’arrêt), puis une notion technique. Une seule bonne réponse, des distracteurs plausibles mais contredits par la leçon, pas de piège de formulation. La bonne réponse change de position. L’explication cite la règle mot pour mot, dit pourquoi les autres choix ne conviennent pas, nomme l’étape à relire et finit par « Ce n’est pas grave ». Le texte anglais suit le texte anglais publié de la leçon.

| Leçon                    | Question                                                            | Bonne réponse |
| ------------------------ | ------------------------------------------------------------------- | :-----------: |
| `workshop-rules`         | Qui branche, allume, lance et arrête la machine (rôles)             |       c       |
|                          | Bruit anormal pendant l’impression (conduite d’arrêt, rien relancé) |       b       |
|                          | Buse à 60 °C, plateau à 35 °C : main dans la machine ? (règle 3)    |       a       |
| `print-preloaded-model`  | Une boule de plastique se forme (conduite d’arrêt, règle 2)         |       a       |
|                          | Choisir la loutre sans toucher l’écran (rôles)                      |       b       |
|                          | Reconnaître une bonne première couche                               |       c       |
| `slice-calibration-cube` | Pourquoi l’adulte vérifie le profil (buse bouchée)                  |       c       |
|                          | Qui branche la clé USB sur la machine (rôles)                       |       a       |
|                          | Pourquoi 5 % de remplissage est plus rapide                         |       b       |

## Sources

Elegoo :

- [Manuel Centauri Carbon 2 V2.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20User%20Manual%20English-V2.0.pdf)
- [Manuel Centauri Carbon 2 Combo V3.0 (PDF)](https://elegoo-downloads.oss-us-west-1.aliyuncs.com/tutorials/Centauri%20Carbon%202%20Combo/Centauri%20Carbon%202%20Combo%20User%20Manual-English-V3.0.pdf)
- [Fiche produit et contenu de la boîte](https://eu.elegoo.com/products/centauri-carbon-2)
- [Wiki Centauri 2 Series](https://wiki.elegoo.com/en/centauri-carbon-2-combo) et [FAQ CC2 Combo](https://wiki.elegoo.com/en/faq/centauri-carbon-2-combo) : clé USB FAT32 de 16 Go au plus, fichier à la racine, nom court sans caractère spécial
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

Tests et sites cités dans les leçons (durée de calibration, accroche de la face lisse, durée d’un changement de couleur, échantillon de PLA blanc, mot « LITE » du micrologiciel de la Centauri 2) :

- [Tom’s Hardware](https://www.tomshardware.com/3d-printing/elegoo-centauri-carbon-2-review)
- [Notebookcheck](https://www.notebookcheck.net/Elegoo-Centauri-Carbon-2-3D-printer-review-Lot-of-features-for-not-a-lot-of-money.1239803.0.html)
- [printer-hub, Centauri 2 : problèmes connus](https://printer-hub.com/posts/elegoo-centauri-2-known-issues)
