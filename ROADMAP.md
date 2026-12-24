# Feuille de route

Le MVP couvre les phases 0 à 4. Les phases 0 à 3 sont implémentées pour le premier parcours. La première tranche des projets collaboratifs est validée. La première compétence FreeCAD couvre les quatre niveaux. La phase 6 est livrée. La phase 7 a livré l’inventaire de l’atelier. Les phases 8 et 9 sont à réaliser.

| Phase                           | État et objectif                                                                   | Critère d’acceptation                                                                            | Dépendances                                       |
| ------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| 0 · Fondations                  | Socle vérifié localement et sous Docker                                            | Build et tests, migration, communication web/API, langues et thèmes, validation Docker           | Node 24, accès Docker pour valider les conteneurs |
| 1 · Authentification et profils | Accès privé implémenté. Les deux comptes familiaux sont à provisionner localement. | Sessions révocables, protections CSRF et anti-bruteforce, tests RBAC, parcours connexion/erreurs | 0                                                 |
| 2 · Moteur pédagogique          | Premier parcours FreeCAD avec module et leçon FR/EN                                | Publication et lecture avec repli explicite, association entité/locale unique, import contrôlé   | 1                                                 |
| 3 · Progression et exercices    | Progression individuelle et évaluations                                            | Reprise, historique, états d’exercice et tests d’isolation entre comptes                         | 2                                                 |
| 4 · Projets collaboratifs       | Projets et tâches interdisciplines                                                 | Attribution et mise à jour collaborative, gestion des conflits, Kanban clavier                   | 1, 3                                              |
| 5 · Compétences et badges       | Découverte, pratique accompagnée, autonomie et maîtrise                            | Preuves et badges explicables, sans compétition ni mécaniques addictives                         | 3, 4                                              |
| 6 · Bibliothèque et 3D          | Fichiers STL, aperçu 3D, projets et réalisations livrés                            | Téléversements privés validés et alternative au visualiseur                                      | 4                                                 |
| 7 · Laboratoire et atelier      | Stocks livrés. Journal et supervision à réaliser                                   | Stock cohérent et parcours de supervision testés en atelier                                      | 4, 6                                              |
| 8 · Mobile                      | Client React Native/Expo                                                           | Contrats partagés, accès privé et UX mobile vérifiés                                             | 1, 4                                              |
| 9 · Assistant IA                | Aide pédagogique ciblée                                                            | Contrôles adaptés à l’enfant, confidentialité et évaluation pédagogique                          | 2, 3, 7                                           |

SQLite est la source des contenus publiés. Les parcours sont importés depuis des sources JSON FR/EN versionnées. Les consignes de sécurité futures nécessiteront une traduction validée.

## Validation de la phase 0

Le 27 novembre 2026, le lint, le format, le typage, la compilation web/API, les cinq tests Vitest et le parcours Chromium Playwright ont passé. La migration a été appliquée sur une base vierge en local et sur un volume Docker neuf. Les deux conteneurs ont atteint l’état sain, le proxy Nginx a servi l’API et le repli SPA a répondu sur un lien profond. Une copie SQLite de la base de validation a passé le contrôle d’intégrité. La définition GitHub Actions a été livrée. Son exécution sur GitHub reste à observer.

La revue de 21 maquettes Stitch et de leurs exports est consignée dans `design.md`. Le comportement tablette, les états manquants de connexion et l’accessibilité WCAG restent à valider. Vite signale un fichier JavaScript initial d’environ 710 ko minifiés. Mesurer le chargement avant de décider du découpage lorsque plusieurs parcours seront introduits.

## Phase 1

La connexion et le profil privé fonctionnent dans les deux langues. L’API vérifie les rôles, l’origine des requêtes de session et l’expiration. L’outil de création de comptes attend un mot de passe sur l’entrée standard. La procédure figure dans le README. Le prochain développement est la publication d’un premier parcours FreeCAD multilingue.

Les contrôles de phase 1 passent. Six tests Vitest et un scénario Playwright, ainsi que le lint, le typage, le format et les deux builds, ont été exécutés. Le test API couvre les rôles, l’expiration, la révocation, le contrôle d’origine et la limite de tentatives. La configuration Compose a été validée. La migration est appliquée à la base locale. Les comptes familiaux doivent être créés par leurs utilisateurs.

## Phase 2

Le catalogue, le détail du parcours et le lecteur de leçon sont accessibles aux deux rôles après connexion. Chaque entité dispose de ses traductions et d’identifiants stables. Les réponses précisent la langue réelle et l’interface signale les replis en français. La commande locale de publication vérifie le format, accepte une réimportation identique et refuse les conflits de contenu pour un identifiant existant. La mise à jour éditoriale d’une publication existante reste à spécifier.

Les composants MUI partagés et leurs règles d’usage sont décrits dans `design.md`. La première leçon apprend à tracer un rectangle coté dans FreeCAD. La phase 3 pourra introduire le suivi individuel, les reprises et les exercices.

La migration du catalogue et la publication de FreeCAD sont vérifiées sur la base locale. Les sept tests Vitest et le scénario Playwright passent. Le scénario navigateur couvre la navigation entre catalogue, parcours et leçon, la lecture FR/EN, l’accès par lien direct et la mise en page à 390 px. Le lint, le typage, le format, les builds et la configuration Compose sont validés.

Le catalogue local compte désormais trois parcours bilingues et dix leçons. FreeCAD inclut les contraintes, la protrusion et l’export STL. Impression 3D introduit les aperçus dans OrcaSlicer, et Électronique propose des activités sur papier et en simulation. Le test d’intégration vérifie qu’une extension conserve la leçon initiale, son QCM et les preuves de progression. Playwright ouvre les nouveaux parcours et vérifie l’accès aux leçons FreeCAD ajoutées.

Chaque parcours peut déclarer la tranche d’âge visée. Le catalogue signale les parcours adaptés à l’âge de l’apprenant connecté, calculé à partir de l’année et du mois de naissance saisis par la ligne de commande en attendant une inscription autonome.

Les dix leçons ont été révisées pour les débutants. Les étapes indiquent les prérequis, les commandes ou repères, les erreurs fréquentes et le résultat attendu en français et en anglais. OrcaSlicer dispose d’une plaque STL d’exercice et les activités d’électronique sont réalisables sur papier. La révision conserve les identifiants et l’ordre des étapes.

## Phase 3

La première tranche enregistre la fin d’une leçon pour le profil connecté. Elle conserve la date du premier enregistrement, même en cas de double envoi. Le lecteur propose une action MUI et confirme la réussite. L’association utilisateur/leçon isole les données des deux comptes, y compris le compte administrateur.

Le lecteur propose aussi un repère enregistré par profil et par leçon. L’apprenant choisit une étape, enregistre son repère et dispose d’un lien direct vers cette étape. Le repère reste le même après changement de langue. Les traductions importées doivent présenter les mêmes étapes dans le même ordre.

Les deux migrations sont appliquées à la base locale. Le typage, le lint, le format, les sept tests Vitest et le scénario Playwright passent. Le scénario navigateur vérifie la reprise à une étape et la persistance de la fin de leçon après rechargement. L’onglet Historique affiche les leçons terminées du compte connecté par ordre de fin décroissant, avec des dates localisées et un accès direct à chaque leçon. Aucun nouveau changement de schéma n’est nécessaire. Le premier exercice de FreeCAD est publié en français et en anglais dans la base locale. Sa correction s’effectue côté API et la dernière réponse reste privée à chaque compte. Le typage, le lint ciblé et le test d’intégration passent. Le scénario Playwright a validé la lecture de l’historique, la correction du QCM et la persistance de la dernière réponse après rechargement.

Le lecteur pas à pas présente une étape par écran, puis le QCM avec un retour immédiat et des essais illimités, et enfin l’écran de fin de leçon. Il reprend au repère enregistré. L’API conserve en plus l’étape la plus avancée, ce qui permet à la page complète de cocher les étapes franchies. Les sons restent à étudier.

L’API agrège aussi la progression du compte connecté par parcours et par module, et désigne la leçon à reprendre. Le catalogue affiche l’état et le nombre de leçons terminées de chaque parcours. Le détail présente un chemin de modules avec leur état. L’accueil propose une carte « Reprendre mon apprentissage » qui ouvre le lecteur au repère. Le repère enregistre désormais la date de son dernier déplacement.

## Phase 4

Le registre des projets couvre la liste paginée, la création et la fiche de détail. Les deux rôles peuvent créer et consulter les projets de l’atelier. Les routes exigent une session et la création est soumise au contrôle d’origine existant. L’auteur est dérivé de la session. Le test API ciblé vérifie le partage entre les comptes, l’accès privé et la validation de la saisie.

La migration est appliquée à la base locale. Playwright a validé la création puis la consultation d’un projet depuis l’interface. La fiche de projet inclut un tableau Kanban avec les colonnes À faire, En cours et Terminé. Les deux profils peuvent créer des tâches, modifier leur attribution et changer leur statut via des sélecteurs natifs. La version d’une tâche protège contre les écrasements entre deux modifications simultanées. Les huit tests Vitest, le lint et le contrôle de format passent. Playwright confirme la création et l’attribution d’une tâche, son déplacement au clavier et la persistance du statut après rechargement.

Les projets, tableaux et fichiers rattachés ouverts se mettent à jour sans rechargement lorsqu’un autre compte les modifie, via un flux Server-Sent Events décrit dans l’ADR 0002. Une tâche en cours d’édition conserve le brouillon et signale la modification concurrente, la version restant la protection contre l’écrasement.

## Phase 5

La page Compétences affiche les premiers pas dans Sketcher. Le niveau Découverte et le badge Première esquisse sont visibles sur le compte qui a marqué la leçon comme terminée. La preuve indique la leçon et sa date de fin. Ce premier badge réutilise la progression existante et ne nécessite pas de migration. Playwright valide la page Compétences après le QCM et la fin de la leçon.

Le niveau Pratique accompagnée exige la fin de la leçon et une réponse correcte au QCM. La première réussite est datée séparément de la dernière tentative. Une réponse ultérieure incorrecte ne retire pas le niveau. La migration récupère les dernières réponses déjà correctes avant ce changement. Les réussites plus anciennes qui avaient été remplacées par une réponse incorrecte ne sont plus présentes dans les données. Les huit tests Vitest, le scénario Playwright, le typage, le lint et le contrôle de format passent.

Le niveau Autonomie exige une esquisse réalisée seul et observée par un administrateur. Seuls les comptes apprenants ayant terminé la leçon et réussi le QCM apparaissent dans la liste de validation. L’administrateur confirme l’observation d’un rectangle fermé de 40 × 25 mm sur le plan XY et l’enregistrement du fichier. La validation est datée, rattachée à son auteur et affichée au compte apprenant. Le test API ciblé couvre les droits, les prérequis et le rejeu. Playwright a vérifié l’aller-retour entre les deux comptes pour le niveau Autonomie. Les huit tests Vitest et les contrôles de qualité passent pour cette tranche.

Le niveau Maîtrise demande un autre exercice. Créer un rectangle entièrement contraint et centré, modifier sa largeur, puis expliquer les contraintes qui préservent le centrage et la hauteur. L’administrateur atteste ce second exercice après la validation de l’autonomie. La preuve et la date de maîtrise sont indépendantes de la date d’autonomie. Le test API ciblé vérifie les droits, l’ordre des niveaux et le rejeu. Le scénario Playwright valide le passage d’Autonomie à Maîtrise entre les deux comptes. Les huit tests Vitest, le typage, le lint et le contrôle de format passent.

Compétences affiche aussi les récompenses personnelles. Chaque leçon terminée vaut dix points une seule fois. La collection réunit les jalons de progression, les modules FreeCAD, le projet final et les trois parcours. Les critères et les dates sont calculés à partir de l’historique, ce qui réutilise les acquis existants. Les seuils demeurent fixes quand le catalogue s’enrichit.

## Phase 6

La bibliothèque privée permet aux deux comptes de déposer et télécharger des fichiers STL binaires jusqu’à 5 Mio. SQLite stocke les métadonnées et les fichiers résident hors base. Le test API confirme la limite, le refus des fichiers invalides et l’accès aux téléchargements entre les deux rôles. Le typage passe. Playwright confirme le dépôt et le téléchargement avec le nom attendu. Les neuf tests Vitest, le typage, le lint et le contrôle de format passent.

La prévisualisation 3D s’ouvre depuis chaque fichier de la bibliothèque. Le dialogue affiche les dimensions et le nombre de triangles en texte, puis une vue three.js orientable à la souris, au toucher ou par des boutons utilisables au clavier. three.js est chargé à l’ouverture de l’aperçu, dans un fichier séparé d’environ 140 ko compressés. Sans WebGL, un message remplace la vue et les dimensions restent lisibles. Aucune migration ni nouvelle route n’est nécessaire. Le lint, le format, le typage, les builds, les onze tests Vitest et le scénario Playwright passent. Ce scénario ouvre l’aperçu, vérifie les dimensions et le canevas, pilote la vue, puis contrôle le retour du focus après fermeture.

La fiche de projet réunit désormais des fichiers de la bibliothèque. Les deux comptes rattachent un fichier parmi les cent derniers dépôts, l’ouvrent en aperçu 3D, le téléchargent ou le retirent du projet. Le retrait conserve le fichier dans la bibliothèque. Le rattachement est idempotent, daté et attribué à son auteur. Un projet réunit au plus cinquante fichiers. La migration ajoute la table de liaison `ProjectArtifact`, supprimée en cascade avec le projet ou le fichier. Le test API couvre l’accès privé, le contrôle d’origine, le rejeu, le retrait, les ressources inconnues et la limite. Playwright rattache, prévisualise puis retire un fichier d’un projet. Le lint, le format, le typage, les builds, les douze tests Vitest et le scénario Playwright passent.

Chaque leçon propose aussi un encart « Ma réalisation ». Le profil connecté y rattache un STL qu’il a lui-même déposé, choisi parmi ses cent derniers dépôts, puis le prévisualise, le remplace ou le retire. Une réalisation au plus est conservée par profil et par leçon. Le lien est privé au compte, tandis que le fichier reste dans la bibliothèque partagée. L’historique mentionne la réalisation à côté de la leçon terminée. La migration ajoute la table `LessonRealization`, supprimée en cascade avec le compte, la leçon ou le fichier. La bibliothèque accepte le filtre `mine=true`. Le test API couvre l’accès privé, le contrôle d’origine, le refus d’un fichier déposé par un autre compte, le remplacement, le retrait, l’isolation entre comptes et l’historique. Playwright rattache, prévisualise et retire une réalisation, puis vérifie l’historique et l’isolation du compte administrateur. Le lint, le format, le typage, les builds, les treize tests Vitest et le scénario Playwright passent. Les objectifs de la phase 6 sont atteints. Le visualiseur dispose d’une alternative textuelle et les dépôts restent privés à l’atelier.

## Phase 7

La première tranche livre l’inventaire de l’atelier, partagé par tous les profils de l’installation. Chaque article porte un nom, une catégorie et une unité choisies dans des listes fermées, une quantité entière, un seuil bas facultatif, un emplacement et une note. La quantité ne change que par un ajustement daté, motivé (achat, utilisation, correction, perte) et attribué à son auteur. La quantité initiale ouvre le journal par une correction, si bien que la somme des ajustements explique toujours le stock. Chaque écriture porte la version connue du client. Une version périmée reçoit 409 avec l’état courant, sans écrasement. Un ajustement qui rendrait le stock négatif est refusé. Des contraintes SQLite répètent ces règles. La suppression d’un article emporte son journal ; celle d’un profil conserve le journal sans auteur.

La migration ajoute `InventoryItem` et `InventoryAdjustment`. Elle a été appliquée sur une base vierge et sur une base existante contenant un compte et un projet, sans écart avec le schéma Prisma. L’écran `/workshop/inventory` est atteint depuis Projets, sans sixième destination de navigation. Le test API couvre l’accès privé, le contrôle d’origine, la validation, les filtres, la pagination, le 409, le refus d’un stock négatif et deux ajustements simultanés. Le test de base couvre la cascade, l’auteur remis à null et les contraintes. Playwright crée deux articles, provoque un ajustement concurrent entre les deux comptes, le résout, filtre le stock bas et lit l’historique.

Restent à réaliser le journal d’atelier, la supervision, la nomenclature des projets reliée au stock et le scanner QR, qui dépendent du modèle de comptes de l’ADR 0003. L’inventaire ne publie pas encore d’événement temps réel : un autre profil voit les changements à la prochaine lecture, et la version protège les écritures.
