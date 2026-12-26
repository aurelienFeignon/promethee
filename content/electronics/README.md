# Parcours Électronique

Quatre activités sur papier ou en simulation : les règles de sécurité électrique, puis la boucle, la polarité d’une LED et le courant dans une résistance en série. [Exemple LED et résistance dans la documentation Arduino](https://docs.arduino.cc/built-in-examples/basics/Blink)

Les quatre leçons peuvent être faites sur papier. La simulation est proposée pour confronter les prédictions à une observation. Le parcours vise les enfants de 11 ans et plus (`audience.minAge` = 11), comme l’outil « Vérifier mon schéma » (`circuitMinAge`).

## Plan

| Module            | Leçon                                                    |  Durée |
| ----------------- | -------------------------------------------------------- | -----: |
| Premiers circuits | `electrical-safety` — Les règles de sécurité électrique  | 15 min |
|                   | `closed-circuit` — Reconnaître un circuit fermé          | 15 min |
|                   | `led-polarity` — Orienter une LED en simulation          | 20 min |
|                   | `estimate-led-current` — Estimer le courant dans une LED | 20 min |

Environ 1 h 10 de séances.

Objectifs observables :

1. `electrical-safety` : trier sept propositions de piles et d’alimentations en « Oui à l’atelier » et « Non » (seules la 1 et la 6 sont acceptées) ; classer six situations en « bon geste » ou « stop » avec la règle qui va avec ; dire sans aide la conduite si une pile chauffe (« ne touche plus rien et appelle l’adulte »).
2. `closed-circuit` : dire dans quel dessin l’ampoule peut s’allumer et où la boucle ouverte se coupe.
3. `led-polarity` : orienter l’anode vers le positif et expliquer le rôle de la résistance.
4. `estimate-led-current` : calculer environ 9 mA avec 330 Ω et 4,4 mA avec 680 Ω.

## Sécurité électrique (décision A23 du 26/12/2026)

La leçon `electrical-safety` est la première du module `first-circuits`. Elle est prévue comme leçon exigée avant l’outil « Vérifier mon schéma », avec `led-polarity` et `run-on-batteries` (`microbit-night-light`) : le lien dans `circuitLessons` (`packages/contracts/src/circuit.ts`) relève du code, pas de ce fichier.

Elle a une étape « Sécurité… » et sa dernière consigne commence par « Résultat attendu. ». Les règles, vérifiées par l’agent `fact-checker` :

- seulement des piles AA ou AAA, alcalines ou zinc, toutes neuves et de la même marque ; jamais de mélange de piles neuves et usagées ni de types ; pas de pile au lithium ni de pile rechargeable (règle de l’atelier) ;
- micro:bit : seulement le boîtier 2 × AAA et le câble USB fournis, jamais de chargeur ni de batterie externe ;
- jamais de métal entre les deux bouts d’une pile, pas de pile en vrac dans une poche : un court-circuit la fait chauffer fort ;
- on n’ouvre, n’écrase, ne perce et ne recharge jamais une pile ; jamais près du feu ;
- pile chaude, odeur, fumée ou pile qui coule : « ne touche plus rien et appelle l’adulte. Ce n’est jamais ta faute. », même conduite que `run-on-batteries` ;
- liquide d’une pile sur la peau ou dans l’œil : rincer à l’eau au moins 15 minutes ; pour l’œil, l’adulte appelle le 15 ;
- piles bouton rangées loin des petits enfants, même usées ; pile avalée ou doute : le 15 immédiatement ;
- jamais de prise murale ni de secteur ; on ne touche pas un circuit branché ; la carte n’est jamais laissée branchée sans surveillance ;
- matériel : résistances 1/4 W, valeur que suppose l’outil « Vérifier mon schéma » (rappelée aussi dans `led-polarity` et `estimate-led-current`) ; la broche 3V de la micro:bit fournit au plus 100 mA.

L’activité est courte et concrète : un tri de propositions écrites et des situations à classer, sans vraie pile bouton sur la table. Pas de compte à rebours, de score ni de comparaison : une réponse différente renvoie à la règle, « ce n’est pas grave ».

## Publication

L’insertion de `electrical-safety` **en tête** de `first-circuits` n’est possible ni avec `--extend` (qui n’ajoute qu’en fin de module) ni avec `--revise-from` (qui garde la liste et l’ordre des leçons). Si le parcours est déjà publié, la décision de publication revient à Aurélien : soit une nouvelle publication sur une base où le parcours n’existe pas, soit placer la leçon en fin de module et la publier avec `--extend`. L’ajout de « résistances 1/4 W » dans `led-polarity` et `estimate-led-current` est une révision de texte (`--revise-from`), à publier séparément de l’ajout de leçon.

## Sources

- [Fondation micro:bit, consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance) : piles zinc ou alcalines seulement, jamais rechargeables ; ne pas mélanger types ni piles neuves et usagées ; pas de chargeur portable ni de port de charge USB, seulement le boîtier à piles et le câble USB fournis ; 100 mA au plus par la broche 3V ; ne pas laisser la carte branchée sans surveillance.
- [Energizer, Alkaline Handbook (PDF)](https://data.energizer.com/pdfs/alkaline_appman.pdf) : court-circuit et échauffement, rangement des piles, ne pas ouvrir, écraser ni brûler.
- Fiche de données de sécurité Duracell (2025) : contact du liquide avec la peau ou les yeux, rinçage d’au moins 15 minutes.
- sante.gouv.fr, page sur les piles bouton du 16/12/2024 (adresse exacte à reporter depuis le relevé de l’agent `fact-checker`), et [HAS, pile bouton](https://has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton) : rangement hors de portée, appel immédiat du 15 en cas d’ingestion ou de doute.
- Règle de l’atelier (décision du 26/12/2026) : pas de pile au lithium ni de pile rechargeable ; résistances 1/4 W.
