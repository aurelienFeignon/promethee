---
name: livrer
description: Livre une tranche de développement Prométhée selon le workflow du projet (branche, tests, contrôles, revues, fusion). À utiliser quand une modification est prête à être intégrée à main.
---

Applique ce workflow sans sauter d'étape. Toutes les commandes passent par `promethee-pn` (Node n'est pas installé sur l'hôte).

1. **État** : `git status` et `git log --oneline origin/main..main`. Préserve les travaux en cours. Travaille sur une branche courte (`feat/…`, `fix/…`, `test/…`, `chore/…`).
2. **Tests** : chaque comportement modifié a ses tests utiles (Vitest pour la logique, l'API et les composants, Playwright pour le parcours touché). Un correctif s'accompagne d'un test qui échoue sans lui.
3. **Documentation** : README, `design.md`, `ROADMAP.md` ou un ADR selon ce qui change. Une décision structurante ou une dépendance lourde passe par un ADR.
4. **Contrôles** : vérifie `df -h /` puis lance
   `promethee-pn sh -c 'pnpm format && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test:coverage && pnpm build'`
   puis `PN_IMAGE=promethee-e2e:local promethee-pn pnpm test:e2e`. Le seuil de couverture de `vitest.config.ts` doit tenir. Si la tranche touche `apps/mobile`, `packages/contracts`, `packages/api-client` ou `packages/i18n`, lance aussi `promethee-pn pnpm --filter @promethee/mobile test:coverage` : `test:coverage` à la racine ne lance pas jest-expo, et un champ de contrat devenu requis casse les données simulées du mobile.
5. **Commit** : Conventional Commit en français, avec l'identité `git -c user.name=afeignon -c user.email=afeignon@augure-ms1.local` et les lignes d'attribution demandées par la session. Fusionne en fast-forward dans `main`, puis supprime la branche.
6. **Avant le push** : lance `/code-review`, `/security-review` puis `/simplify` sur `origin/main..main`. Corrige les remarques retenues avec leurs tests, relance l'étape 4, puis relis à nouveau les commits correctifs. Note les remarques écartées et leur motif.
7. **Push et déploiement** : seulement avec l'accord explicite d'Aurélien. Ensuite, attends la CI, déploie avec `gh workflow run ci.yaml --ref main -f deploy_to_vps=true` et vérifie `/srv/promethee/.release` et l'état des conteneurs en lecture seule.
8. **Compte rendu** : ce qui a été livré, les contrôles et leurs résultats, les remarques écartées, et ce qui reste à vérifier à la main.
