# Prométhée

Atelier pédagogique privé et auto-hébergé. Les phases 0 et 1 couvrent la chaîne web/API/SQLite et l’accès privé. La phase active et les limites sont dans `ROADMAP.md`.

- Communiquer et documenter en français. Noms et code en anglais. Inspecter Git avant les modifications et préserver les travaux en cours.
- Suivre `convention.md` pour le développement, `design.md` pour l’UI et `docs/adr/0001-phase-0.md` pour les décisions structurantes. Consulter les sections liées au changement. Signaler tout conflit structurant entre références.
- Suivre `README.md` pour l’exploitation et la configuration. Utiliser les générateurs officiels lorsque pertinents et les maquettes Stitch en lecture seule.
- Préparer avec `pnpm install --frozen-lockfile`, `pnpm db:generate`, `pnpm db:migrate` et `pnpm dev`. Vérifier avec `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build` et `pnpm test:e2e`.
- Livrer chaque développement avec ses tests : Vitest pour la logique, l’API et les composants, Playwright pour le parcours touché. La couverture ne doit pas descendre sous le seuil configuré dans `vitest.config.ts`.
- Avant chaque push, lancer `/code-review`, `/security-review` puis `/simplify` sur les commits à pousser. Corriger les problèmes retenus, repasser les contrôles et signaler dans le compte rendu les remarques écartées et leur motif.
- Agents du projet dans `.claude/agents/` : `content-author` rédige le contenu, `pedagogy-reviewer` le relit avant publication, `stitch-designer` aligne un écran sur sa maquette Stitch, `safety-reviewer` relit la sécurité d’un contenu pratique, `fact-checker` vérifie les sources et les valeurs chiffrées et `illustrator` dessine les schémas SVG des étapes. La skill `/livrer` décrit le workflow de livraison.
- Reprendre en lisant `ROADMAP.md`, le statut Git et les contrôles pertinents. Les opérations destructives, publications et mises en production nécessitent une autorisation.
