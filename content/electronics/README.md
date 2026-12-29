# Parcours Électronique

Quatre activités sur papier ou en simulation : la boucle, la polarité d’une LED, le courant dans une résistance en série, puis les règles de sécurité électrique à connaître avant un vrai montage. [Exemple LED et résistance dans la documentation Arduino](https://docs.arduino.cc/built-in-examples/basics/Blink)

Les quatre leçons peuvent être faites sur papier. La simulation est proposée pour confronter les prédictions à une observation. Le parcours vise les enfants de 11 ans et plus (`audience.minAge` = 11), comme l’outil « Vérifier mon schéma » (`circuitMinAge`).

## Plan

| Module            | Leçon                                                    |  Durée |
| ----------------- | -------------------------------------------------------- | -----: |
| Premiers circuits | `closed-circuit` — Reconnaître un circuit fermé          | 15 min |
|                   | `led-polarity` — Orienter une LED en simulation          | 20 min |
|                   | `estimate-led-current` — Estimer le courant dans une LED | 20 min |
|                   | `electrical-safety` — Les règles de sécurité électrique  | 20 min |

Environ 1 h 15 de séances.

Objectifs observables :

1. `closed-circuit` : dire dans quel dessin l’ampoule peut s’allumer et où la boucle ouverte se coupe.
2. `led-polarity` : orienter l’anode vers le positif et expliquer le rôle de la résistance.
3. `estimate-led-current` : calculer environ 9 mA avec 330 Ω et 4,4 mA avec 680 Ω.
4. `electrical-safety` : trier sept propositions de piles et d’alimentations en « Oui à l’atelier » et « Non » en écrivant leur numéro (seules la 1 et la 6 sont acceptées) ; classer six situations en « bon geste » ou « stop » avec la règle en deux ou trois mots ; dire sans aide la conduite si une pile chauffe (« tu ne touches plus rien, tu t’éloignes et tu appelles l’adulte »).

## Sécurité électrique (décision A23 du 26/12/2026)

La leçon `electrical-safety` est la **dernière** du module `first-circuits` : les trois autres leçons se font sur papier ou en simulation, et c’est l’outil « Vérifier mon schéma » qui l’exige, avec `led-polarity` et `run-on-batteries` (`microbit-night-light`). Le lien dans `circuitLessons` (`packages/contracts/src/circuit.ts`) relève du code, pas de ce fichier.

Elle a une étape « Sécurité : les règles de l’électricité » et sa dernière consigne commence par « Résultat attendu. ». Les règles, vérifiées par l’agent `fact-checker` puis relues par `pedagogy-reviewer` et `safety-reviewer` :

- seulement des piles AA ou AAA alcalines, toutes neuves et de la même marque ; jamais de mélange de piles neuves et usagées ni de types ; pour nos montages, jamais de pile au lithium (« Lithium » ou « Li ») ni de pile rechargeable (« Rechargeable » ou « NiMH ») : règle de l’atelier, plus stricte que la Fondation micro:bit, qui accepte aussi les piles zinc ;
- micro:bit : seulement le boîtier 2 × AAA et le câble USB fournis, jamais de chargeur ni de batterie externe ;
- jamais de métal entre les deux bouts d’une pile, pas de pile en vrac dans une poche : un court-circuit la fait chauffer fort et peut brûler ;
- on n’ouvre, n’écrase, ne perce et ne recharge jamais une pile ; jamais près du feu ;
- avant de toucher un fil ou une pièce du montage, on débranche les piles ou le câble ; la carte micro:bit n’est jamais laissée branchée sans surveillance ; jamais de prise murale ni de secteur ;
- pile ou fil qui chauffe, sent bizarre ou fume, ou pile qui a coulé : « ne touche plus rien, éloigne-toi et appelle l’adulte », « On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. », conduite identique dans les étapes Sécurité de `microbit-night-light`, dont `run-on-batteries` ;
- note adulte : débrancher en pinçant le connecteur ou interrupteur sur OFF, sans toucher la pile à mains nues ni tirer sur les fils ; surface dure loin des tissus, refroidissement, rien de réutilisé ; fumée qui continue ou flamme : on sort, le 18 ; pile qui a coulé : gants de ménage, sachet fermé pour la collecte, mains lavées ;
- liquide d’une pile sur la peau ou dans l’œil : rincer à l’eau au moins 15 minutes ; pour l’œil, l’adulte appelle le centre antipoison ou le 15 ;
- piles bouton rangées loin des petits enfants, même usées ; pile avalée ou doute : le 15 immédiatement, rien à boire ni à manger, ne pas faire vomir ;
- note adulte sur le matériel : résistances 1/4 W, l’outil « Vérifier mon schéma » prévenant bien avant cette limite (rappel aussi, en note « Pour l’adulte », dans `led-polarity` et `estimate-led-current`) ; la broche 3V de la micro:bit ne fournit qu’un faible courant (environ 90 mA sur une V1) : rester bien en dessous.

L’activité est courte et concrète : un tri de propositions écrites et des situations à classer, sans vraie pile bouton sur la table. Le corrigé justifie chaque choix. Pas de compte à rebours, de score ni de comparaison : une réponse différente renvoie à la règle, « ce n’est pas grave ».

## Publication

- 30/11/2026 (`52e6313`) : parcours au catalogue avec `closed-circuit`, `led-polarity` et `estimate-led-current`.
- 26/12/2026 (décisions du 26/12, `a056223`) : `electrical-safety` ajoutée en fin de `first-circuits`, avec les résistances 1/4 W dans `led-polarity` et `estimate-led-current`.
- 27/12/2026 : quiz de `led-polarity` et `electrical-safety` publiés (`ROADMAP.md`, `00da101`).
- 28/12/2026 (`3edf168`) : quiz de `closed-circuit` et `estimate-led-current` ajoutés, publiés (les quatre quiz sont en base le 29/12).

La version en production est le `course.json` de `17f7106`.

## Schémas et révision du 29/12

Huit schémas SVG dans `figures/` (variantes `-en`), déclarés par le champ `figure` des étapes, en symboles CEI 60617 nommés en toutes lettres : la boucle et son trajet, l’interrupteur fermé puis ouvert (`closed-circuit`, étapes 1 et 2) ; le symbole de la LED, les deux sens, puis la boucle dans le sens passant où l’enfant dessine lui-même la flèche du courant (`led-polarity`, étapes 1 à 3) ; 5 V − 2 V = 3 V et l’ampèremètre qui prend la place d’un bout de fil (`estimate-led-current`, étapes 1 et 3) ; une clé et une pile dans la même poche, barrées d’un cercle rouge (`electrical-safety`, étape 1). Aucune interface de simulateur n’est reprise.

La même révision change des textes d’étapes, sans toucher aux titres, à l’ordre ni au nombre d’étapes : `closed-circuit` étape 3 (suivre la boucle au crayon de la borne + à la borne −), `led-polarity` étape 2 (anode reliée à la borne + par la résistance, deux dessins sur papier), `estimate-led-current` étape 3 (couper un fil et brancher l’ampèremètre entre les deux bouts), `electrical-safety` étape 1 (« la pile chauffe fort et peut brûler ») et étape 4 (broche 3V : environ 90 mA sur une V1). Les quiz `closed-circuit` (questions 1 et 3) et `electrical-safety` (question 2) suivent ces phrases.

Procédure, sur décision d’Aurélien et après relecture :

1. `git show 17f7106:content/electronics/course.json > data/electronics-avant.json` ;
2. `pnpm content:publish content/electronics/course.json --revise-from data/electronics-avant.json` ;
3. `pnpm content:publish-quiz electronics content/electronics/quizzes/closed-circuit.json --revise`, puis la même commande pour `electrical-safety.json`.

Les téléphones doivent avoir l’APK qui affiche les schémas.

## Quiz

Décision d’Aurélien : chaque leçon qui ouvre un outil de l’atelier reçoit un quiz de 3 questions à 3 choix. L’outil s’ouvre quand l’enfant a les 3 bonnes réponses dans la même tentative. Les réessais sont illimités, sans score ni compte à rebours, et l’explication s’affiche pour chaque réponse fausse.

Les fichiers sont dans `quizzes/<leçon>.json` (`module`, `lesson`, `questions` : `correct`, puis `fr` et `en` avec `prompt`, `choices` a/b/c et `explanation`). Limites : 300 caractères pour l’énoncé et chaque choix, 1 200 pour l’explication. Ils ne modifient pas `course.json` : aucune extension ni révision du parcours n’est nécessaire pour eux. Les quatre quiz (`closed-circuit`, `led-polarity`, `estimate-led-current`, `electrical-safety`) se publient avec `pnpm content:publish-quiz electronics content/electronics/quizzes/<leçon>.json`, avec `--revise` pour remplacer un quiz publié (README racine, « Publier un parcours »). Sur `closed-circuit` et `estimate-led-current`, qui n’ouvrent pas d’outil, le quiz vérifie la compréhension sans rien bloquer.

Règles suivies : les questions ne portent que sur le texte publié de la leçon, d’abord les règles de sécurité et les rôles (qui fait quoi, conduite d’arrêt), puis une notion technique. Une seule bonne réponse, des distracteurs plausibles mais contredits par la leçon, pas de piège de formulation. La bonne réponse change de position. L’explication cite la règle mot pour mot, dit pourquoi les autres choix ne conviennent pas, nomme l’étape à relire et finit par « Ce n’est pas grave ». Le texte anglais suit le texte anglais publié de la leçon.

| Leçon                  | Question                                                                    | Bonne réponse |
| ---------------------- | --------------------------------------------------------------------------- | :-----------: |
| `closed-circuit`       | Dessin où l’ampoule peut s’allumer (boucle fermée)                          |       c       |
|                        | Interrupteur ouvert : un petit espace entre les contacts                    |       a       |
|                        | Crayon qui n’arrive pas à la borne − : le fil qui revient de l’ampoule      |       b       |
| `led-polarity`         | Sens de la LED qui s’allume (anode vers le positif)                         |       c       |
|                        | Rôle de la résistance de 330 Ω (limiter le courant)                         |       b       |
|                        | Vrai montage seulement après `electrical-safety`, avec l’adulte             |       a       |
| `electrical-safety`    | Une pile chauffe (« ne touche plus rien, éloigne-toi et appelle l’adulte ») |       b       |
|                        | Piles et clés dans une poche : bon geste ou stop ? (court-circuit)          |       a       |
|                        | Tri des piles « Oui à l’atelier » (ni neuve avec usée, ni deux marques)     |       c       |
| `estimate-led-current` | Tension à utiliser pour le calcul (3 V aux bornes de la résistance)         |       b       |
|                        | 0,009 A en milliampères (environ 9 mA)                                      |       c       |
|                        | 680 Ω à la place de 330 Ω : le courant baisse                               |       a       |

Les questions sont écrites pour un enfant de 10 ou 11 ans : la commande indique 11 ans pour ce parcours (`audience.minAge` = 11).

## Sources

- [Fondation micro:bit, consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance) : piles zinc ou alcalines seulement, jamais rechargeables ; ne pas mélanger types ni piles neuves et usagées ; pas de chargeur portable ni de port de charge USB, seulement le boîtier à piles et le câble USB fournis ; ne pas laisser la carte branchée sans surveillance.
- [micro:bit, alimentation de la carte (tech.microbit.org)](https://tech.microbit.org/hardware/powersupply/) : courant disponible sur la broche 3V, environ 90 mA sur une V1 et 190 mA sur une V2.
- [Santé Canada, sécurité des piles](https://www.canada.ca/fr/sante-canada/services/securite-jouets/securite-piles.html) : un court-circuit fait surchauffer la pile et peut causer des brûlures.
- [Energizer, Alkaline Handbook (PDF)](https://data.energizer.com/pdfs/alkaline_appman.pdf) : court-circuit et échauffement, rangement des piles, ne pas ouvrir, écraser ni brûler.
- [Fiche de données de sécurité Duracell, piles alcalines (2025, PDF)](https://instax.com/support/pdf/mini12/2025_PSDS_Duracell_Alkaline_Battery.pdf) : contact du liquide avec la peau ou les yeux, rinçage d’au moins 15 minutes.
- [sante.gouv.fr, piles bouton : prévention des risques d’ingestion par les jeunes enfants (16/12/2024)](https://sante.gouv.fr/piles-bouton-prevention-des-risques-dingestion-par-les-jeunes-enfants) et [HAS, pile bouton](https://has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton) : rangement hors de portée, appel immédiat du 15 en cas d’ingestion ou de doute.
- Règles de l’atelier (décision du 26/12/2026) : piles alcalines seulement, pas de pile au lithium ni de pile rechargeable ; résistances 1/4 W.
