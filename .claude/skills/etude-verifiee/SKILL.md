---
name: etude-verifiee
description: Mène une étude Prométhée fiable — recherche par un ou plusieurs agents, vérification indépendante des sources par fact-checker, puis synthèse avec décisions pour Aurélien. À utiliser pour toute question produit, pédagogique, juridique ou de sécurité qui demande des recherches avant décision.
---

1. **Cadrer** : question, public, contraintes déjà décidées (mémoire `product-pedagogy-decisions`, `ROADMAP.md`, ADR), livrable attendu dans `~/.cache/promethee-autonome/<sujet>.md`. Les agents d'étude ne modifient jamais le dépôt et n'utilisent jamais Docker.
2. **Rechercher** : un agent par angle indépendant, lancés en parallèle ; chacun cite ses sources et marque ce qui vient de sa mémoire.
3. **Vérifier** : pour chaque étude qui cite droit, normes, santé ou sécurité, lancer l'agent `fact-checker`. Ses corrections priment.
4. **Synthétiser** : un agent fusionne études et vérifications : vision, recommandation, MVP, contradictions résolues, ce qui est tranché (réversible et plus prudent) et ce qui revient à Aurélien.
5. **Décisions** : chaque décision pour Aurélien a contexte, options A/B/C, conséquences, recommandation et action dès la réponse, avec une ligne « 1A 2B… » recommandée.
6. **Tracer** : consigner l'étude dans `~/.cache/promethee-autonome/rapport.md` et les leçons apprises dans `~/.cache/promethee-autonome/journal/retours.md`.
