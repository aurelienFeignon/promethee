# Référentiel graphique de Prométhée

## Sources examinées

Le projet privé [Prométhée Maker Family LMS](https://stitch.withgoogle.com/projects/9972815162706835487) contient le thème sombre « Atelier Prométhée » et 21 écrans DESIGN répertoriés par le MCP Stitch. Les fiches détaillées, 21 exports HTML et 21 captures PNG ont été récupérés en lecture seule. L’inventaire s’appuie sur la comparaison des 21 captures et la lecture des 21 exports HTML. Les références métier et les états proviennent des exports statiques. Les interactions générées ne constituent pas une validation du comportement, du responsive ou de l’accessibilité.

## Inventaire

| Écran et identifiant Stitch                                                         | Variante          | Route envisagée                              | Phase | Composants et états illustrés                       | À préciser                                               |
| ----------------------------------------------------------------------------------- | ----------------- | -------------------------------------------- | ----- | --------------------------------------------------- | -------------------------------------------------------- |
| Connexion & Profils · `a34defa222e346bb94b80846950d8a15`                            | Mobile 780×3010   | `/login`                                     | 1     | Sélecteur Louve/Papa, connexion et confirmation     | Échec, verrouillage, reprise de session                  |
| Tableau de Bord Personnel · `42f80a7634f6416e8d24c465c04fec8c`                      | Mobile 780×3320   | `/dashboard`                                 | 2     | Accueil individuel, progression et activité récente | Compte neuf et chargement                                |
| Catalogue des Parcours · `03d63c05be7f416298cc801797196ccf`                         | Mobile 780×6202   | `/paths`                                     | 2     | Catalogue, vedette et cartes des sept parcours      | Zéro résultat, erreur                                    |
| Détail du Parcours FreeCAD · `cd7a8d8ee21f4011b95f2d1c496ecbd1`                     | Mobile 780×3196   | `/paths/:pathId`                             | 2     | Objectifs FreeCAD et chemin pédagogique             | Versions et contenu indisponible                         |
| Interface de Leçon FreeCAD · `6f110d0aa1b04a3289152e27b669dc8b`                     | Mobile 780×4466   | `/paths/:pathId/lessons/:lessonId`           | 2     | Schéma, étapes, ressources et dépôt                 | Upload en cours, échec et reprise                        |
| Exercices et Quiz FreeCAD · `1155f169c55c4c668c677011c722aab6`                      | Mobile 780×5604   | `/paths/:pathId/lessons/:lessonId/exercises` | 3     | Défi Sketcher, questions et réponses                | Reprise et résultats persistants                         |
| Arbre de Compétences · `0b6f986b34e149f5950a6bb533756ee9`                           | Mobile 780×3962   | `/skills`                                    | 5     | Arbre, niveaux et détail de compétence              | Alternative linéaire et clavier                          |
| Nos Projets · `3318a67fb23b4ee6acbce4081acfe5a9`                                    | Mobile 780×5196   | `/projects`                                  | 4     | Galerie, filtres et progression                     | Liste vide et erreur                                     |
| Nos Projets — Vue Liste · `4e96198b827343acbd9ac2024e1e6795`                        | Mobile 780×3702   | `/projects?view=list`                        | 4     | Vue liste et tri                                    | Aligner l’ordre et les statuts avec la galerie           |
| Détail Projet : Construire notre robot · `fd3cf969d6a14061aec9044ec9de5fda`         | Mobile 780×4952   | `/projects/:projectId`                       | 4     | Kanban, étapes, aperçu BOM                          | Déplacement clavier, conflits, droits                    |
| Nomenclature BOM & Gestion des Stocks · `d04901f572ff44dc90e7dc1124c0053d`          | Mobile 780×6120   | `/workshop/inventory`                        | 7     | Nomenclature, filtres et états de stock             | Ajustement contradictoire et inventaire vide             |
| Scanner QR & Identification Atelier · `1a29bb09df0c48f9ad328a9d8a6dd0c5`            | Mobile 780×2938   | `/workshop/scanner`                          | 7     | Scanner et fiche de composant                       | Permission caméra refusée, saisie manuelle               |
| Brochage Pinout — ESP32 DevKit V1 · `3575916735dc4555924f1efae7129294`              | Mobile 780×3558   | `/workshop/components/:componentId`          | 7     | Brochage et détail de broche                        | Fiche accessible sous forme de tableau                   |
| Console Télémétrie & Télécommande Robot · `ec8881274685446692b0352370e64212`        | Mobile 780×3520   | `/workshop/telemetry`                        | 7     | Télécommande et télémétrie simulée                  | Connexion perdue et état sûr                             |
| Carnet de Bord & Trophées Maker · `fcb529eabd2e4f96a0b2aaee4b90145d`                | Mobile 780×6316   | `/journal`                                   | 7     | XP, badges, défis, galerie                          | Journal vide, périmètre des badges phase 5               |
| Diplôme Maker Officiel · `a4dd95b52046482e84dabcaf3c6b20f8`                         | Mobile 780×3638   | `/skills/certificates/:certificateId`        | 5     | Diplôme, signatures et partage                      | Impression, confidentialité et export                    |
| Poste 1 : Dashboard & Parcours d'Apprentissage · `32b43bd15d5445d4816edd86b6e2ea2e` | Desktop 2560×4496 | `/dashboard`                                 | 2     | Accueil duo, parcours, arbre et journal             | Arbitrer l’accueil duo et la progression individuelle    |
| Poste 3 : Projets & BOM Atelier · `d05f8b9842d34ede89d3d20e6a88c861`                | Desktop 2560×5052 | `/projects/:projectId`                       | 4     | Kanban et BOM dans le même espace                   | BOM complète en phase 7, alternative clavier             |
| Poste 4 : Station Télémétrie & Robot · `8ed725cb8992481d9b927acf6233c173`           | Desktop 2560×2818 | `/workshop/telemetry`                        | 7     | Console, contrôles et relevés                       | État déconnecté et arrêt sûr                             |
| Poste 2 : Studio CAO & Leçon FreeCAD · `95d0fb165bf44b309ee7a585cb57e462`           | Desktop 2560×4052 | `/paths/:pathId/lessons/:lessonId`           | 2     | Studio partagé, leçon et console                    | Définir l’alternative au visualiseur, futur périmètre 3D |
| Poste 5 : Carnet de Bord & Diplômes · `d33c3f86a8e34e92a9dd233e1505f543`            | Desktop 2560×3892 | `/journal`                                   | 7     | Carnet, trophées, photos, diplôme et supervision    | Droits des photos, découpage badges/journal              |

## Identité et observations

Interface d’atelier familiale avec fond ardoise, accents chauds et repères techniques cyan. Les titres s’adressent à l’enfant et les vues denses donnent au parent des détails techniques. Les exports emploient Material Symbols Outlined, des pictogrammes d’atelier, des illustrations de projets, des schémas et des photos. La marque apparaît sous forme de texte et de symbole de flamme. Aucun logo autonome et aucune déclinaison livrable n’ont été identifiés dans l’inventaire.

Les exports mobiles présentent un en-tête translucide et une barre inférieure fixes, avec zones sûres. Les cinq postes desktop partagent une sidebar de 18 rem et un header de 4 rem. Les postes assemblent plusieurs scénarios mobiles et contiennent des variantes de grille, mais conservent une sidebar fixe. Les dimensions sont celles des ressources raster. Stitch déclare une grille 4/8/12 colonnes aux seuils 768 et 1024 px. Aucun écran tablette ni export clair n’est répertorié. En tablette, le référentiel propose des panneaux escamotables. Vérifier la largeur des libellés FR/EN, autoriser le retour à la ligne et éviter les hauteurs fixes pour les contenus traduits.

## Tokens et adaptation MUI

| Rôle                      | Observé dans Stitch                                                                                                                                                                | Décision phase 0                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Toile et surfaces sombres | Exports `#0b1326`, `#131b2e`, `#171f33`, `#222a3d`, `#2d3449`. Prose `#0f172a`, `#1e293b`, `#334155`                                                                               | Mapping MUI background sur les valeurs exportées                                               |
| Texte sombre              | `#dae2fd` et `#e0c0b1`                                                                                                                                                             | text.primary et text.secondary                                                                 |
| Actions                   | `#ffb690` primaire, `#f97316` conteneur, `#552100` sur primaire                                                                                                                    | Contraste sombre sur l’accent. Le blanc sur orange suggéré dans Stitch offre environ 2,8:1     |
| Accents                   | `#ffc640` ambre, `#7bd0ff` cyan, `#34d399` validation, `#a78bfa` création, `#ffb4ab` erreur                                                                                        | Ambre avertissement, cyan information, menthe succès, rouge erreur                             |
| Clair                     | `#f8fafc`, `#ffffff`, `#f1f5f9`, encre `#0f172a` décrits dans le thème                                                                                                             | Surfaces reprises et accents foncés proposés dans les tokens                                   |
| Typo                      | Manrope titres 48/56 et 36/44, mobile 32/40 et 26/34, puis 24/32 et 20/28. Graisses 600–800. Inter corps 18/28, 16/24, 14/20 en 400. JetBrains Mono 14/20, 12/16, 11/14 en 500–600 | Manrope titres, Inter corps, monospace technique. Police locale si disponible et repli système |
| Espacements               | Pas 4 px, 4/8/16/24/40 px, marges 16/24/32, gouttières 16/24                                                                                                                       | Pas MUI de 4 px, grille fluide                                                                 |
| Rayons                    | 4/8/12/16/24 px et pilule                                                                                                                                                          | Base 8 px, cartes 16 px                                                                        |
| Bordures et élévation     | Bordures 1 px, `#584237` et micro-bordures ardoise. Ombres de panneaux `0 10px 25px -5px rgba(0,0,0,.5)`. Flou 12 px pour contrôles flottants                                      | Bordure du thème. Élévation légère pour les panneaux de validation                             |
| Mouvement et empilement   | Pression 150 ms à 98 %, courbe non spécifiée. Exports desktop sidebar 50 et header 40, mobile barres 50                                                                            | Courbe MUI et empilement MUI, supprimer le mouvement non essentiel si demandé                  |

Le package de tokens porte les valeurs utilisées. Le thème MUI mappe ces valeurs sur palette, typographie, formes et breakpoints. Le présent document conserve la provenance et les écarts. Stitch reste la référence des maquettes et toute évolution significative est répercutée dans les tokens et ce document.

## Composants et états

Les exports combinent boutons orange, boutons de contour, champs en creux, cartes de parcours, leçons et projets, avatars, badges, jauges, checklists, tableaux, onglets, colonnes Kanban et encarts de supervision. La fiche de broche et la confirmation de connexion illustrent des interactions superposées. Les dialogues et notifications demandent des règles communes de focus et d’annonce. La phase 0 utilise une carte de statut, des sélecteurs et des retours d’état MUI, sans reproduire le tableau de bord.

Pour tout contrôle, prévoir état normal, survol, focus visible, sélection ou activation, désactivation et chargement. Pour champs et checklists, signaler l’erreur au niveau du contrôle et annoncer le succès pertinent. Jauges et badges associent valeur ou libellé à la couleur. Tableaux et Kanban offrent une lecture linéaire, des actions clavier et des états vide, erreur et chargement. Les alertes de sécurité rendent explicites le risque, l’action et la supervision. Vérifier la prise de focus, sa restitution et la fermeture clavier des dialogues. Prévoir un libellé d’action pour chaque icône interactive.

## Accessibilité et arbitrages

Objectif WCAG 2.2 AA à vérifier. Prévoir focus visible, ordre clavier, labels explicites, cibles tactiles de 48 px sur mobile et réduction des animations avec `prefers-reduced-motion`. Vérifier le zoom, les contrastes sur surfaces réelles et la lisibilité à hauteur d’enfant. Les libellés d’avancement et de supervision restent compréhensibles indépendamment de la couleur.

Les deux palettes sombres du thème, le contraste des boutons, la navigation tablette et la relation entre les vues duo et individuelles demandent un arbitrage. Les exports mélangent exemples de profils, projets et contenus. Les états chargement, erreur, vide, accès refusé et réseau perdu restent à spécifier lorsqu’ils ne sont pas illustrés. Les scripts Stitch, polices CDN et conventions Tailwind ne sont pas des dépendances applicatives.

La capture de connexion montre un emplacement de logo cassé et des éléments de navigation et de progression visibles avant authentification. La phase 1 devra spécifier ce que l’écran public peut afficher et arbitrer le PIN et la biométrie illustrés. La capture du poste desktop confirme l’emblème de flamme dans la sidebar et les panneaux de progression. Le nom d’imprimante Prusa MK4 utilisé comme exemple sur ce poste diffère du matériel prévu.

La comparaison des captures confirme la palette sombre et les accents communs aux deux familles. Le catalogue et le journal mobiles sont longs et denses. La vue liste et la vue galerie des projets doivent utiliser un même jeu de données et une même nomenclature d’états. L’organisation desktop des données d’atelier demande un ordre de lecture explicite lorsqu’une colonne est déplacée ou réduite.

## Connexion en phase 1

La page publique affiche la marque, les préférences de langue et de thème, puis un formulaire avec identifiant et mot de passe. Le nom, le rôle et les données de profil sont affichés après une session valide. Les états de vérification, d’échec, de limite de tentatives, d’indisponibilité et d’expiration utilisent les retours d’état MUI. L’utilisateur peut passer d’un profil à l’autre en se déconnectant puis en se reconnectant.

## Composants réutilisables de phase 2

| Composant        | Base MUI                               | Règle d’usage                                                                                                                                                                                         |
| ---------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WorkshopLayout` | Container, Stack, Button               | Navigation privée latérale au large et repliée au-dessus du contenu sur les petits écrans. Les liens courants utilisent `aria-current`. Le thème et la langue restent accessibles pendant la lecture. |
| `Preferences`    | TextField natif, Stack                 | Contrôles communs à la connexion et à l’atelier privé. La variante compacte s’empile dans la navigation.                                                                                              |
| `PageHeading`    | Typography, Stack                      | Un titre principal par page et un résumé lorsque le contenu en fournit un. L’attribut `lang` suit la langue du contenu affiché.                                                                       |
| `SurfacePanel`   | Paper                                  | Surface bordée commune à la connexion, au statut de l’API et aux sections pédagogiques. Un identifiant de titre permet de nommer une section.                                                         |
| `QueryState`     | CircularProgress, Alert, Button        | Chargement annoncé, erreur traduite et relance. L’état vide reste défini par l’écran.                                                                                                                 |
| `CourseCard`     | Card, CardContent, CardActions, Button | Carte de parcours avec résumé, accent de palette et lien vers le détail.                                                                                                                              |

Les composants communs vivent sous `apps/web/src/components`, la navigation sous `apps/web/src/layouts` et les composants propres au catalogue sous `apps/web/src/features/curriculum`. Ajouter une variante au thème pour les règles visuelles communes à plusieurs composants. Composer les écrans avec MUI et les tokens existants. Les modèles de cours et les états réseau restent au niveau des fonctionnalités.

## Âge visé d’un parcours

La carte de parcours et l’en-tête du détail affichent la tranche d’âge dans une puce en contour, sous le résumé : « Dès 10 ans », « 9–12 ans » ou « 9 ans ». Dans le catalogue et la carte vedette de l’accueil, une puce pleine `success` « Adapté à ton âge » suit la tranche lorsque l’âge du profil connecté s’y trouve. Le texte porte l’information et la couleur ne fait que la renforcer. Aucun parcours n’est masqué ni réordonné. Sans tranche ou sans âge connu, la puce de repère n’apparaît pas.

## Registre des projets

La première tranche reprend la grille de cartes et l’entrée « Nos projets » des maquettes Stitch. La carte ouvre la fiche du projet. Le formulaire utilise les champs MUI standards. `PageControls` partage la navigation paginée entre l’historique et les projets. Les écrans réemploient `PageHeading`, `SurfacePanel` et `QueryState`.

Le tableau Kanban utilise des colonnes MUI disposées horizontalement sur grand écran et empilées sur les petits écrans. Chaque tâche propose un sélecteur natif de statut et d’attribution, puis un bouton d’enregistrement. Le lecteur d’écran dispose de régions nommées par colonne et d’une annonce de succès. Après un déplacement, le focus revient au titre du tableau.

## Réalignement avec les maquettes Stitch

Le cadre d’atelier reprend la sidebar de 288 px et le bandeau de 64 px du poste desktop. Sous 1024 px, la marque et le compte sont dans le bandeau supérieur et les six destinations disponibles restent accessibles dans une barre inférieure fixe. Les préférences de langue et de thème ainsi que la déconnexion sont regroupées dans le dialogue du compte. Le thème sombre est le choix initial et les préférences enregistrées restent prioritaires.

La connexion reprend le visuel d’atelier et l’introduction de « Connexion & Profils ». Elle utilise une saisie d’identifiant et mot de passe sans montrer les comptes avant authentification. L’accueil reprend le panneau de bienvenue, les indicateurs, la carte vedette et le panneau d’activité du tableau de bord. Les indicateurs présentent les parcours réellement publiés et les leçons réellement terminées. Le catalogue et le détail FreeCAD utilisent l’illustration du catalogue Stitch. La leçon reprend le schéma coté et les panneaux d’étapes. Sa mise en page répartit la lecture et les actions sur grand écran.

Les visuels locaux `apps/web/src/assets/stitch/workshop.jpg` et `freecad.jpg` proviennent respectivement des écrans `a34defa222e346bb94b80846950d8a15` et `03d63c05be7f416298cc801797196ccf`. La revue de la composition des écrans métier Projets et Compétences reste distincte de ce réalignement du cadre commun. [Projet Stitch](https://stitch.withgoogle.com/projects/9972815162706835487)

Le catalogue conserve FreeCAD en carte vedette et présente les nouveaux parcours dans la grille. Les visuels locaux `3d-printing.jpg` et `electronics.jpg` sont les illustrations correspondantes de l’écran « Catalogue des Parcours » (`03d63c05be7f416298cc801797196ccf`). [Projet Stitch](https://stitch.withgoogle.com/projects/9972815162706835487)

## Aperçu 3D de la bibliothèque

Chaque fichier propose un bouton d’aperçu en contour à côté du téléchargement. L’aperçu s’ouvre dans un `Dialog` MUI, en plein écran sous le seuil `sm`. Le titre reprend le nom du fichier. Les dimensions et le nombre de triangles précèdent la vue et servent d’alternative textuelle, reliée au canevas par `aria-describedby`. La pièce prend la couleur primaire du thème sur le fond de la toile, dans un cadre bordé de rayon 8 px. Une rangée de boutons en contour, avec retour à la ligne, permet de tourner, d’incliner, de zoomer et de recentrer. Chaque bouton respecte la cible tactile de 48 px. La vue n’a aucune animation automatique et le rendu ne se met à jour qu’à chaque changement de point de vue. La fermeture rend le focus au bouton d’aperçu.

## Fichiers d’un projet

La fiche de projet présente un `SurfacePanel` « Fichiers du projet » sous le tableau Kanban. Chaque fichier rattaché forme un élément de liste sur fond `action.hover`, avec son nom, ses métadonnées, l’auteur du rattachement et trois actions : aperçu 3D en contour, téléchargement, puis retrait en texte rouge. Le formulaire de rattachement utilise un sélecteur natif des cent derniers dépôts, sans les fichiers déjà rattachés. Une aide indique cette fenêtre et la limite de cinquante fichiers par projet. Une bibliothèque vide affiche un lien vers la Bibliothèque. Les succès sont annoncés par une alerte de statut. Après un retrait, le focus revient au titre du panneau. L’aperçu réutilise le dialogue de la bibliothèque et rend le focus au bouton qui l’a ouvert.

## Réalisation d’une leçon

La colonne d’actions du lecteur de leçon se termine par un `SurfacePanel` « Ma réalisation ». Une phrase rappelle que le lien est propre au compte et que le fichier reste dans la bibliothèque. La réalisation reprend l’élément de fichier des projets : nom, métadonnées, aperçu 3D en contour, téléchargement et retrait en texte rouge. Un sélecteur natif limité aux dépôts du compte permet de rattacher ou de remplacer le fichier. Sans dépôt personnel, un lien mène à la Bibliothèque. Les succès sont annoncés par une alerte de statut et le focus revient au titre après un retrait. L’historique ajoute « Réalisation : nom du fichier » après la date de fin.

## Lecteur de leçon aligné sur Stitch

Le lecteur reprend la structure des écrans « Interface de Leçon FreeCAD » (`6f110d0aa1b04a3289152e27b669dc8b`), « Exercices et Quiz FreeCAD » (`1155f169c55c4c668c677011c722aab6`) et « Poste 2 : Studio CAO & Leçon FreeCAD » (`95d0fb165bf44b309ee7a585cb57e462`). Une carte d’en-tête réunit le fil d’Ariane (parcours, module, « Leçon n sur m »), le titre, le résumé et des étiquettes en monospace pour la durée et le nombre d’étapes. La position et les leçons voisines viennent du détail du parcours déjà publié par l’API. Sans ce détail, le fil se réduit au lien « Retour au parcours » et la leçon reste lisible.

Chaque panneau porte un pictogramme sur une pastille teintée par le thème. Les étapes sont des tuiles numérotées. Le repère de lecture enregistré colore sa tuile et s’affiche en tête du panneau (« Repère 2 / 4 »). Aucune étape n’est cochée ni barrée, car l’API ne connaît pas l’avancement par étape. L’aide « Je suis bloqué » reprend le panneau repliable « Indices disponibles ». Le schéma coté est un SVG aux couleurs du thème : contour flamme, cotes cyan, origine ambre et étiquette d’unité. Le QCM présente ses réponses en tuiles lettrées de 56 px au minimum. Le bouton radio natif conserve le nom et le focus. L’en-tête de l’exercice indique « Réussi » ou « À revoir » d’après la dernière réponse enregistrée. La fin de leçon devient l’action principale pleine largeur, suivie des liens vers la leçon précédente et la suivante.

La grille passe en deux colonnes, lecture et panneaux personnels, lorsque la zone principale atteint 56 rem. Cette condition s’appuie sur une requête de conteneur, car la largeur utile dépend de la navigation latérale. Le module `LessonStepContent` rend une étape isolée pour le futur lecteur pas à pas. Les identifiants `lesson-step-n` restent les ancres du repère.

Éléments non reproduits : bascule Découverte/Approfondissement, objectifs pédagogiques, vidéo et documentation externes, notes personnelles, progression par étape, indice « de Papa », raccourcis, XP affichés à côté des actions, vue 3D du studio et console du solveur. L’API ne fournit pas ces données, ou ils relèvent d’autres phases. Le QCM reste dans la page de la leçon plutôt que sur une route `/exercises` distincte. Les mécaniques de série, de compte à rebours et de classement restent exclues.
