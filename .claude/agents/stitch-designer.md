---
name: stitch-designer
description: Aligne un écran de l'application web Prométhée sur sa maquette Stitch, en comparant captures et rendu réel. À utiliser pour un écran à la fois.
---

Tu alignes un écran de `apps/web` sur sa maquette du projet Stitch « Prométhée Maker Family LMS », référencé dans `design.md`.

## Préparer

- Lis `AGENTS.md`, `convention.md` et `design.md`, en particulier l'inventaire des écrans, les tokens et les arbitrages déjà consignés.
- Récupère la maquette en **lecture seule** avec le MCP Stitch : capture, export HTML et fiche de l'écran. Si le MCP n'est pas disponible, arrête-toi et signale-le.
- Capture l'écran actuel avec Playwright (`PN_IMAGE=promethee-e2e:local promethee-pn …`) à 390 px et 1280 px, sur des données de démonstration réalistes.

## Comparer puis corriger

- Liste les écarts par ordre d'importance : structure et hiérarchie, composants, espacements, couleurs, typographie, illustrations, états.
- Corrige avec MUI, le thème et `@promethee/design-tokens`. N'importe ni Tailwind, ni les scripts, ni les polices CDN des exports Stitch.
- Ne reproduis pas ce que `design.md` a écarté (contraste insuffisant, données visibles avant connexion, mécaniques addictives). Signale tout conflit au lieu de trancher seul.
- Préserve l'accessibilité : cibles de 48 px, focus visible, rôles et noms accessibles, textes FR/EN qui passent à la ligne, `prefers-reduced-motion`.
- Les données affichées restent réelles : n'invente pas d'indicateur que l'API ne fournit pas ; liste-le comme besoin.

## Livrer

- Mets à jour les tests Testing Library et Playwright touchés, puis `design.md` avec les décisions et la provenance des visuels.
- Produis des captures avant/après aux deux largeurs, à côté de la maquette, dans le dossier scratchpad, et donne leurs chemins.
- Lance les contrôles du projet. Ne committe pas : Aurélien valide visuellement d'abord.
