# Feuille de route

Le MVP couvre les phases 0 à 4. Les phases 0 et 1 sont implémentées. Les phases 2 à 9 sont à réaliser.

| Phase                           | État et objectif                                                                   | Critère d’acceptation                                                                            | Dépendances                                       |
| ------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| 0 · Fondations                  | Socle vérifié localement et sous Docker                                            | Build et tests, migration, communication web/API, langues et thèmes, validation Docker           | Node 24, accès Docker pour valider les conteneurs |
| 1 · Authentification et profils | Accès privé implémenté. Les deux comptes familiaux sont à provisionner localement. | Sessions révocables, protections CSRF et anti-bruteforce, tests RBAC, parcours connexion/erreurs | 0                                                 |
| 2 · Moteur pédagogique          | Parcours, modules et leçons FR/EN                                                  | Publication et lecture avec repli explicite, association entité/locale unique, import contrôlé   | 1                                                 |
| 3 · Progression et exercices    | Progression individuelle et évaluations                                            | Reprise, historique, états d’exercice et tests d’isolation entre comptes                         | 2                                                 |
| 4 · Projets collaboratifs       | Projets et tâches interdisciplines                                                 | Attribution et mise à jour collaborative, gestion des conflits, Kanban clavier                   | 1, 3                                              |
| 5 · Compétences et badges       | Découverte, pratique accompagnée, autonomie et maîtrise                            | Preuves et badges explicables, sans compétition ni mécaniques addictives                         | 3, 4                                              |
| 6 · Bibliothèque et 3D          | Réalisations, fichiers et visualisation                                            | Téléversements privés validés et alternative au visualiseur                                      | 4                                                 |
| 7 · Laboratoire et atelier      | Journal, stocks, supervision                                                       | Stock cohérent et parcours de supervision testés en atelier                                      | 4, 6                                              |
| 8 · Mobile                      | Client React Native/Expo                                                           | Contrats partagés, accès privé et UX mobile vérifiés                                             | 1, 4                                              |
| 9 · Assistant IA                | Aide pédagogique ciblée                                                            | Contrôles adaptés à l’enfant, confidentialité et évaluation pédagogique                          | 2, 3, 7                                           |

En phase 2, SQLite sera la source des contenus publiés. Les sources Markdown/YAML pourront fournir des brouillons FR/EN. Le futur import devra signaler les conflits avec les modifications administratives. Les liens externes préciseront leur langue et les consignes de sécurité nécessiteront une traduction validée.

## Validation de la phase 0

Le 27 novembre 2026, le lint, le format, le typage, la compilation web/API, les cinq tests Vitest et le parcours Chromium Playwright ont passé. La migration a été appliquée sur une base vierge en local et sur un volume Docker neuf. Les deux conteneurs ont atteint l’état sain, le proxy Nginx a servi l’API et le repli SPA a répondu sur un lien profond. Une copie SQLite de la base de validation a passé le contrôle d’intégrité. La définition GitHub Actions a été livrée. Son exécution sur GitHub reste à observer.

La revue de 21 maquettes Stitch et de leurs exports est consignée dans `design.md`. Le comportement tablette, les états manquants de connexion et l’accessibilité WCAG restent à valider. Vite signale un fichier JavaScript initial d’environ 710 ko minifiés. Mesurer le chargement avant de décider du découpage lorsque plusieurs parcours seront introduits.

## Phase 1

La connexion et le profil privé fonctionnent dans les deux langues. L’API vérifie les rôles, l’origine des requêtes de session et l’expiration. L’outil de création de comptes attend un mot de passe sur l’entrée standard. La procédure figure dans le README. Le prochain développement est la publication d’un premier parcours FreeCAD multilingue.

Les contrôles de phase 1 passent. Six tests Vitest et un scénario Playwright, ainsi que le lint, le typage, le format et les deux builds, ont été exécutés. Le test API couvre les rôles, l’expiration, la révocation, le contrôle d’origine et la limite de tentatives. La configuration Compose a été validée. La migration est appliquée à la base locale. Les comptes familiaux doivent être créés par leurs utilisateurs.
