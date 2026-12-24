# Veille des versions d’outils

Les parcours suivent la dernière version viable des logiciels qu’ils enseignent. Le manifeste `content/tools.json` indique, pour chaque logiciel, la version sur laquelle les leçons ont été déroulées et les parcours à revoir quand il change.

## Le manifeste

Chaque entrée de `content/tools.json` contient :

- `id` et `name` : identifiant stable et nom affiché ;
- `source` : `{ "type": "github", "repository": "owner/repo" }`, ou `{ "type": "url", "url": "https://…" }` pour un logiciel qui ne publie pas sur GitHub ;
- `validatedVersion` et `validatedOn` : dernière version validée, sans `v` initial (`26.3`, `2.5.4`), et date de la validation (`2026-12-24`). Les deux valent `null` tant qu’aucune version n’a été validée ;
- `courses` : slugs des parcours qui citent le logiciel. Une liste vide signifie qu’aucun parcours ne l’utilise encore : le logiciel figure dans le rapport, sans issue ;
- `note` (facultatif) : contexte utile pour la prochaine validation.

Le schéma est `toolsManifestSchema` dans `packages/contracts/src/tools.ts`. Vitest vérifie que chaque slug cité correspond à un dossier de `content/`.

## Le contrôle hebdomadaire

Le workflow `.github/workflows/tool-releases.yaml` tourne chaque lundi à 06:17 UTC. On peut aussi le lancer à la main depuis l’onglet Actions (« Veille des versions d’outils », « Run workflow »). Il exécute `pnpm --filter @promethee/scripts check-tool-releases --sync-issues` avec le `GITHUB_TOKEN` du dépôt, limité à `contents: read` et `issues: write`.

Pour chaque dépôt GitHub, le script lit d’abord la publication que GitHub désigne comme la dernière (`releases/latest`). Si elle n’existe pas ou que son étiquette n’est pas un simple numéro, il parcourt au plus cinq pages de cent publications et retient la plus haute version stable. Il ignore les brouillons, les publications marquées comme pré-versions et les étiquettes qui ne sont pas un simple numéro (`v2.5.0-rc`, `26.3rc3`, `weekly-2026.12.23`, `nightly-builds`). Il la compare à `validatedVersion` et écrit un rapport en markdown dans le résumé de l’exécution.

| État                         | Signification                                                          | Issue                                                    |
| ---------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| À jour                       | La dernière version stable est la version validée, ou une plus vieille | aucune                                                   |
| Nouvelle version : revalider | Une version plus récente que la version validée est sortie             | « Nouvelle version de X (…) : revalider les parcours … » |
| Version à valider            | Aucune version n’est encore validée                                    | « Version de X à valider (…) : parcours … »              |
| Suivi manuel                 | Source hors GitHub : consulter la page indiquée                        | aucune                                                   |
| Erreur                       | Dépôt injoignable, réponse inattendue ou aucune version stable         | aucune, l’exécution échoue                               |

Le workflow garde une seule issue ouverte par logiciel. Il ne considère que les issues ouvertes portant le label `tool-release-watch` et créées par `github-actions[bot]`, et reconnaît le logiciel au marqueur caché `<!-- tool-release-watch:<id> -->` placé dans leur texte. Il crée le label au premier besoin. Si une version plus récente sort avant la fin de la validation, il met à jour le titre et le texte de l’issue ouverte. Tant que le titre ne change pas, il n’y touche pas, et les cases déjà cochées restent cochées. Une issue fermée alors que le manifeste n’a pas été mis à jour est rouverte sous la forme d’une nouvelle issue la semaine suivante.

En local, `pnpm tools:check` affiche le même rapport sans toucher aux issues.

## Valider une nouvelle version

1. Installer la version annoncée dans l’issue sur le poste de l’atelier, à partir de la page de publication officielle liée dans l’issue.
2. Dérouler chaque leçon des parcours listés, étape par étape : menus, libellés français et anglais, raccourcis, réglages par défaut, captures et résultats attendus. Les points à vérifier en priorité figurent dans la section « Vérifications » du `README.md` de chaque parcours.
3. Corriger les écarts dans `content/<parcours>/course.json` et dans son `README.md`, puis faire relire le contenu (`/relire-contenu`) et le republier avec `pnpm content:publish … --revise-from …` (voir « Publier un parcours » dans `README.md`). Si la version pose un problème bloquant, ne pas la valider : noter le motif dans l’issue et rester sur la version précédente.
4. Mettre à jour l’entrée du logiciel dans `content/tools.json` : `validatedVersion` (sans `v` initial), `validatedOn` à la date du jour, et `note` retirée ou mise à jour.
5. Livrer ces changements avec `/livrer`, en citant l’issue dans le commit, puis fermer l’issue une fois la modification fusionnée dans `main`.
