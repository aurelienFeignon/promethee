# Conventions de développement

## Code et TypeScript

Écrire les identifiants, les routes et le code en anglais. Écrire la documentation en français et enregistrer en UTF-8. Nommer les modules par leur responsabilité. Préférer la composition, limiter les duplications avérées et retirer le code mort. Justifier les dépendances et garder les modules et fonctions ciblés.

Activer TypeScript strict. Traiter les données externes comme `unknown` jusqu’à leur validation Zod. Dériver les DTO des schémas. Nommer les types et composants en PascalCase, les valeurs en camelCase et les fichiers par responsabilité. Préférer les exports nommés et les imports de types explicites. Gérer les valeurs nullables et les erreurs au point pertinent, avec un graphe de dépendances acyclique.

## React et Material UI

Utiliser des composants fonctionnels et suivre les règles des hooks. Organiser par fonctionnalité lorsque plusieurs modules le justifient. TanStack Query porte l’état serveur. React Hook Form et Zod portent les formulaires métier. Traiter les états chargement, erreur, vide et succès. Garder l’état local minimal et mesurer avant d’optimiser.

Consulter `design.md` et utiliser les tokens via le thème avec `sx` pour les adaptations locales et `styled` pour les variantes réutilisées. Concevoir les états clavier et les petits écrans en même temps. L’ajout de Tailwind exige une décision architecturale explicite.

## API, erreurs et persistance

Versionner les routes métier sous `/api/v1`. Employer des noms de ressources anglais, des codes HTTP adaptés et un corps d’erreur à code stable avec paramètres structurés. Décrire entrées et sorties dans OpenAPI à partir des contrats Zod. Spécifier des tris stables, des filtres validés et une pagination bornée lorsque nécessaire. Définir l’idempotence des opérations rejouables et conserver la compatibilité des contrats. Les services métier sont indépendants de Fastify et appliquent les autorisations côté serveur. Utiliser des logs structurés et expurger identifiants sensibles, cookies et secrets.

Les repositories concentrent Prisma. Préférer les UUID générés, expliciter les relations, les contraintes uniques et la politique de suppression. Justifier les index. Versionner les migrations et les vérifier sur une base vierge et une base existante. Utiliser des transactions pour les écritures cohérentes. Le client SQLite partagé met en file toutes ses requêtes, lectures comprises, et ses transactions. Dans un rappel de `$transaction`, interroger uniquement le client de transaction reçu : un appel au client principal y lève une erreur. Une requête qui attend son tour plus de 10 s échoue sans s’exécuter. Porter les données relationnelles via des types portables. Stocker les fichiers volumineux en dehors de la base. Vérifier les sauvegardes par restauration.

## Internationalisation

Déclarer les textes dans les namespaces `common`, `navigation`, `dashboard`, `errors`. Noms stables et explicites en anglais. Employer des messages ICU complets pour interpolations et pluriels. Utiliser `Intl` pour les formats, FR comme repli et une vérification automatique des clés. Traduire les codes d’erreur côté client. Préserver l’indépendance entre langue d’interface, langue du contenu et identifiants métier. Pour préparer la pseudo-localisation, garder les libellés complets en catalogues et les conteneurs extensibles. Une locale de test pourra transformer les segments littéraux des messages en préservant les paramètres et la syntaxe ICU.

## Sécurité

Valider aux frontières, encadrer les droits côté API et réduire les privilèges. Conserver les secrets hors Git et hors images. En phase 1, employer des sessions HttpOnly, révocables, avec protection CSRF, contrôle des tentatives et hash de mot de passe. Échapper les sorties et contrôler type, taille et droits d’accès des fichiers téléversés. Protéger en particulier les données de l’enfant et vérifier les mises à jour des dépendances.

## Tests, Git et exécution

Tester les comportements critiques avec fixtures déterministes et ressources isolées. Utiliser Vitest pour unités, catalogues et intégration, `app.inject()` pour HTTP, Testing Library pour React et Playwright pour le parcours navigateur. Ajouter des tests de régression et des scénarios d’autorisation avec la fonctionnalité. Chaque développement apporte ses tests. Un test utile vérifie un comportement observable : réponse et droits de l’API, état affiché, appel envoyé, focus ou annonce. Les tests écrits seulement pour exécuter des lignes sont refusés. La CI impose le seuil de couverture configuré dans `vitest.config.ts`. Une modification de test doit refléter un changement de comportement ou une correction démontrable.

Utiliser Conventional Commits, des branches courtes et des commits atomiques. Préserver les changements en cours. Décrire les décisions structurantes dans un ADR. Les publications et opérations destructives requièrent une autorisation. Les validations et la CI font partie de la livraison. Avant chaque push, passer `/code-review`, `/security-review` et `/simplify` sur les commits concernés, puis relancer les contrôles après correction.

Maîtriser les versions des images. Employer des processus non-root sans accès privilégié ni socket Docker. Définir des probes, une persistance explicite, une procédure de restauration et un traitement des signaux. Restreindre les interfaces locales et les flux réseau.

## Critères de livraison

Vérifier comportement, contrats et droits concernés, traductions, états UI et accessibilité pertinente. Exécuter tests, lint, typage et build. Mettre à jour la documentation et signaler les limites réellement rencontrées.
