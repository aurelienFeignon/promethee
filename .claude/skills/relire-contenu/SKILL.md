---
name: relire-contenu
description: Fait relire un parcours Prométhée (brouillon ou modification de content/) par deux relecteurs indépendants en parallèle — pedagogy-reviewer et safety-reviewer —, fait vérifier les faits non sourcés par fact-checker, puis fait appliquer les corrections par l'auteur. À utiliser après chaque rédaction ou correction de contenu, avant tout commit de content/.
---

Les sous-agents de rédaction n'ont pas l'outil Agent : c'est la session principale qui orchestre les relectures.

1. **Périmètre** : le parcours ENTIER (course.json FR/EN et README), pas seulement le diff. Les erreurs d'ordre (relance après incident, précondition oubliée, durée qui dépasse) apparaissent à l'échelle du parcours.
2. **Relire en parallèle**, dans un seul message :
   - `pedagogy-reviewer` : exactitude, âge, durée RÉELLE (mots à lire ou recopier, activités), progression, une nouveauté par leçon, liberté de l'enfant, parité FR/EN, validation `courseSourceSchema` via `promethee-pn`.
   - `safety-reviewer` : trois types de risque, ordre des consignes, rôles, conduite d'arrêt, fiche d'urgence, vocabulaire, vie privée.
3. **Vérifier** : toute conduite d'urgence, valeur ou fait signalé « non sourcé » par un relecteur passe par `fact-checker` ; tant qu'il n'a pas confirmé, le README le marque « à confirmer ».
4. **Corriger** : les relecteurs sont en lecture seule ; la session principale écrit elle-même la liste fusionnée — bloquants, à corriger, suggestions retenues, avec les textes FR/EN proposés — dans `corrections-vN.md` à côté du brouillon, puis la renvoie à l'agent auteur (SendMessage, il garde son contexte). Quand les relecteurs divergent, retenir la consigne la plus prudente. Ne jamais accepter un assouplissement. Si sécurité et durée s'opposent, porter les conduites détaillées dans une étape « Pour l'adulte, avant la séance », garder une étape Sécurité courte de l'enfant avant le geste, et découper les leçons plutôt que couper une consigne.
   4 bis. **Contre-relire** la version corrigée par une relecture ciblée : chaque point appliqué en FR et en EN, rien d'assoupli ni de perdu, listes de leçons citées à jour après un découpage.
5. **Revalider** : JSON, parité FR/EN, `content-sources.test.ts` via `promethee-pn` (exclure `.pnpm-store/` et `.claude/` de Vitest).
6. **Tracer** : verdicts et remarques écartées (avec motif) dans `~/.cache/promethee-autonome/rapport.md`. La publication reste une décision d'Aurélien.
