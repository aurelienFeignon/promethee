# Parcours drone, partie 1 : comprendre et simuler

Parcours **publié le 28 décembre 2026** sur GO d’Aurélien, dans `content/drone-understand-and-simulate/`. **Version 2 du 28 décembre 2026**, versée dans le dépôt le même jour ; les notes de travail (`verification.md`, version 1) restent hors dépôt dans `~/.cache/promethee-autonome/drafts/drone-understand-and-simulate/`. Les essais réels listés plus bas restent à faire avec l’enfant. Cette version applique la liste fusionnée des relectures `pedagogy-reviewer` et `safety-reviewer` (verdict commun : « publiable après corrections ») et les corrections de `verification.md` (`fact-checker`). Quand les relecteurs divergeaient, la consigne la plus prudente a été retenue. Elle intègre aussi les retouches de la contre-relecture (réflexe d’arrêt « tu les gardes en bas », conduite de chauffe de la manette pour l’enfant et pour l’adulte, ciseaux posés fermés). Les longueurs sont acceptées, sans découpage. La version 1 a été rédigée d’après le §1 de `propositions-parcours.md` (modules 1 à 3), corrigé par `propositions-parcours-verification.md`. Aurélien a validé le parcours le 28/12. Slug `drone-understand-and-simulate`.

Dix leçons de 15 à 20 minutes. L’enfant fabrique des hélicoptères en papier pour comprendre la portance et le sens de rotation des hélices, puis joue les quatre commandes avec son corps. Il pilote ensuite un drone dans la démo gratuite de FPV Freerider, avec une manette Xbox filaire ou une radio USB : il décolle, se pose, apprend le réflexe d’arrêt et vole un parcours qu’il a dessiné. Il apprend enfin les règles de l’air de la famille et pourquoi on ne vole pas encore pour de vrai. **Ce parcours ne touche aucune batterie, n’utilise aucun appareil à batterie lithium et ne fait voler aucun drone réel.** Pas de LiPo, pas de caméra (décisions d’Aurélien). La partie 2, avec un vrai drone, n’existe pas : elle attend la décision sur la LiPo et le statut du kit.

## À faire avant les modules 1 et 2 : deux essais réels

1. **La démo FPV Freerider**, avec la manette Xbox filaire sans piles ou la radio : téléchargement sans compte, présence dans la démo du mode stabilisé (Self-Leveling) et de la vue à vue (LOS), menu Calibrate Controller, comportement du drone quand le manche des gaz revient au milieu (environ la moitié des gaz), absence d’armement à faire en mode stabilisé, nom de l’option « Throttle Zero at Center », ordinateur assez puissant (configuration minimale non publiée : le développeur conseille d’essayer la démo).
2. **Le gabarit de 18 × 5 cm** : l’hélicoptère tourne et touche le sol après la boule de papier, et les deux changements proposés (deuxième trombone, pales de 5 cm) donnent un résultat visible.

Le parcours est publié, mais l’enfant ne commence pas les modules 1 et 2 avant ces deux essais.

## Public

- Âge du profil apprenant visé : **10 ans**, d’après `decisions-aurelien.md` (décision 5) et la commande. À vérifier avec la valeur `age` de `GET /api/v1/me`.
- `audience` : `{ "minAge": 10 }`, sans `maxAge`. Aucune leçon ne demande de geste de plus de 10 ans. `design.md` affiche alors « Dès 10 ans » (vérification, §7).
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Termes définis à leur première apparition : portance, gabarit, pale, gaz, tangage, roulis, lacet, simulateur, manche, calibrage, mode stabilisé, vue à vue, réflexe, vie privée, liste de vérifications avant vol.

## Prérequis

Aucun. Le module 2 suppose un ordinateur prêt et une manette ou une radio (voir « Matériel »), réglés par l’adulte avant la séance. Ce parcours ne renvoie à aucun autre parcours, et la partie 2 n’existe pas encore.

## Plan

Mots lus par l’enfant : texte français des étapes, paragraphes et étapes « Pour l’adulte » exclus, titres non comptés.

| Module                                 | Leçon                                                       |  Durée | Mots enfant | Seule nouveauté                     | Objectif observable                                                                                         | Choix de l’enfant                                                   |
| -------------------------------------- | ----------------------------------------------------------- | -----: | ----------: | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `how-it-flies` Comment ça vole         | `paper-helicopter` Fabriquer un hélicoptère en papier       | 20 min |         591 | La portance                         | Hélicoptère de 18 × 5 cm qui tourne en tombant et touche le sol après une boule de papier                   | Un changement (deuxième trombone ou pales de 5 cm) et sa prédiction |
|                                        | `two-directions` Deux sens de rotation                      | 15 min |         462 | Le sens de rotation                 | Deux hélicoptères qui tournent en sens opposés ; dessin d’un drone avec deux flèches par sens, en diagonale | Forme du drone, hélices dans le sens horaire                        |
|                                        | `four-commands` Monter, avancer, tourner                    | 15 min |         457 | Les quatre commandes                | Nommer gaz, tangage, roulis, lacet ; suite de quatre commandes jouée par l’adulte                           | La suite de commandes                                               |
| `the-simulator` Le simulateur          | `take-off-and-land` Décoller et se poser dans le simulateur | 20 min |         536 | Le simulateur                       | Décollage et atterrissage sans retournement, près d’un repère                                               | Le repère d’atterrissage                                            |
|                                        | `the-stop-reflex` Le réflexe d’arrêt                        | 15 min |         489 | Le réflexe d’arrêt                  | Trois fois de suite, gaz tout en bas au signal « Stop ! »                                                   | Le moment où l’enfant dit « Stop ! » à l’adulte qui pilote          |
|                                        | `my-course` Mon parcours                                    | 20 min |         384 | Diriger (tangage, roulis, lacet)    | Parcours dessiné puis volé, trois atterrissages doux                                                        | Le parcours, puis sa variante                                       |
| `rules-of-the-air` Les règles de l’air | `fly-in-sight` Voler à vue, de jour, loin des gens          | 15 min |         435 | Les trois règles du vol             | Six cartes triées (deux « oui », quatre « non ») avec la règle en cause                                     | Deux cartes inventées                                               |
|                                        | `where-to-fly` Où a-t-on le droit de voler ?                | 15 min |         339 | Les zones interdites                | Nommer deux zones interdites ; réponse de la carte pour un lieu choisi                                      | Le lieu cherché sur la carte                                        |
|                                        | `privacy` Personne n’est filmé sans son accord              | 15 min |         344 | La vie privée                       | Règle écrite avec ses mots ; un bon geste pour trois situations                                             | La formulation de la règle                                          |
|                                        | `why-not-yet` Pourquoi on ne vole pas encore pour de vrai   | 20 min |         425 | La liste de vérifications avant vol | Deux raisons données ; liste d’au moins cinq lignes, dont l’adulte et le signal « Stop ! »                  | Mots, ordre et une ligne personnelle                                |

**Total : 170 minutes**, soit 2 h 50. L’étape « Pour l’adulte, avant la séance » de `take-off-and-land` ne compte pas dans la durée. L’écran ne sert que dans le module 2 (15 minutes de simulateur au plus par leçon, l’adulte regarde l’heure) et dans `where-to-fly` (carte consultée par l’adulte).

**Longueur.** Malgré le déplacement de la phrase « Ce parcours ne fait voler aucun vrai drone… » dans la note pour l’adulte, `paper-helicopter` (591 mots) et `take-off-and-land` (536) dépassent 500 mots. Ce sont les consignes de sécurité ajoutées par la relecture qui les allongent : elles ont été gardées, la prudence l’emportant. Le découpage en deux leçons est une piste pour `pedagogy-reviewer`.

### Gabarit des leçons

« Objectif » (avec une note « Pour l’adulte »), une étape « Sécurité : … », l’activité, « À toi de choisir », puis « Vérifier le résultat ». Cette dernière consigne commence par « Résultat attendu. » / « Expected result. » et finit par une question « Raconte à l’adulte, si tu veux » non notée. `take-off-and-land` commence par « Pour l’adulte, avant la séance : le simulateur », qui s’ouvre sur « Pour l’adulte. Lisez cette étape seul, avant la séance : elle ne compte pas dans la durée de la leçon. »

## Matériel et coût

| Matériel                                                                                                      | Coût indicatif                | Remarque                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Feuilles A4 ordinaires, règle, crayon, crayon de couleur, ciseaux à bouts ronds, trombones                    | déjà à la maison              | Trombones rangés après la séance (petits frères et sœurs)                                                                                              |
| Ordinateur Windows ou macOS                                                                                   | existant                      | Linux : démo « experimental ». Configuration minimale non publiée : l’essai la vérifiera                                                               |
| FPV Freerider, version d’essai                                                                                | 0 €                           | Un seul décor, quad « deliberately sluggish ». Version complète à 5,99 $ minimum, inutile ici                                                          |
| Manette Xbox déjà au foyer, **branchée par câble USB, sans piles ni batterie rechargeable dans son logement** | 0 €                           | Le câble (USB-C, ou micro-USB pour les anciennes manettes) n’est pas toujours fourni. Vérifier qu’elle répond sans piles                               |
| Ou radio de simulateur USB BetaFPV LiteRadio 2 SIM, **version mode 2** (facultative)                          | 20 à 30 €, livraison comprise | 17,99 $ chez le fabricant, hors port. Alimentée par le câble USB, sans batterie, FPV Freerider listé par le fabricant. Linux non cité par le fabricant |
| Manette PlayStation                                                                                           | **exclue**                    | Batterie lithium intégrée (DualSense et DualShock) qui se recharge pendant qu’on joue branché, dans les mains de l’enfant                              |

**Coût total : 0 € avec une manette Xbox déjà au foyer, 20 à 30 € avec la radio.**

## Sécurité

La consigne la plus prudente l’emporte. Chaque leçon a une étape « Sécurité : … ». Les mots « sûr », « sans danger » et « safe » sont absents, comme les espaces insécables.

- **Ciseaux et papier** (`paper-helicopter`, `two-directions`, `fly-in-sight`) : ciseaux à bouts ronds, coupe assis, feuille posée, doigts loin de la lame, ciseaux posés fermés ; ne pas faire glisser le doigt sur le bord d’une feuille. En cas de coupure : « pose les ciseaux fermés et montre ta main à l’adulte. Ce n’est jamais ta faute. » L’adulte reste à côté pendant le découpage. Fiche d’urgence et numéros 15, 18 et 112 à portée (`paper-helicopter`).
- **Hauteur** : l’hélicoptère se lâche debout par terre, le bras levé. Jamais sur une chaise, une table ou l’escalier, ni penché à une fenêtre, un balcon ou une rampe. Un hélicoptère coincé en hauteur ou tombé dans l’escalier est récupéré par l’adulte. La fiche JPL propose « Climb a few stairs or stand on a step stool » : ce parcours ne le reprend pas.
- **Petites pièces** : trombones rangés dans leur boîte après la séance.
- **Pièce dégagée** (`four-commands`) : chaises poussées (une chaise lourde par l’adulte), sol rangé, loin de l’escalier, des portes vitrées et des coins de table, sans animal ni enfant plus petit au milieu, pas de chaussettes qui glissent, un petit pas à la fois, regard en arrière avant de reculer, « Stop ! » au bord de l’espace, un quart de tour au plus, arrêt de la séance si le tournis ne passe pas.
- **Vraies hélices** (`two-directions`, `why-not-yet`) : « rigide et tourne très vite : elle peut couper un doigt ou blesser un œil ». Un vrai drone, même éteint, ne se touche pas : on appelle l’adulte. Aucune hélice réelle dans le parcours.
- **Batterie** (`why-not-yet`) : aucune n’est manipulée. Enfant : « tu n’y touches pas et tu appelles l’adulte » ; chaude, gonflée, odeur ou fumée : « ne touche plus rien, éloigne-toi et appelle l’adulte ». Adulte : tout le monde sort, porte fermée sans la verrouiller, 18 ou 112, ne pas tenter d’éteindre (vérification des propositions, point 14). Charge et rangement d’une batterie : geste de l’adulte, seul et hors séance.
- **Manette ou radio** (`take-off-and-land`) : si elles ou leur câble chauffent, sentent bizarre ou fument, la même conduite d’arrêt. Le câble ne traverse pas le passage.
- **Écran** (module 2 et `where-to-fly`) : longueur de bras, pièce éclairée, 15 minutes de simulateur au plus (l’adulte regarde l’heure), regard au loin ensuite, pas d’écran dans l’heure avant le coucher (même phrase que `microbit-night-light`, ajoutée aussi à `where-to-fly`). Mal de tête, mal au cœur ou tournis : on lâche la manette, on le dit, on s’arrête pour aujourd’hui, « Ce n’est jamais ta faute ».
- **Épilepsie** : la note adulte de `take-off-and-land` cite les trois leçons au simulateur (« Décoller et se poser dans le simulateur », « Le réflexe d’arrêt », « Mon parcours »). Elle demande l’avis du médecin en cas d’épilepsie, surtout photosensible, de l’enfant ou d’une personne présente, ou de malaise antérieur devant un jeu vidéo. Elle demande aussi de jouer dans une pièce éclairée et d’arrêter en cas de malaise, de vision trouble, de mouvements inhabituels ou de mal au cœur. Rien n’est enregistré.
- **Réflexe d’arrêt** : signal « Stop ! » dit à voix haute, jamais un minuteur ni un compte à rebours. Sur une manette, le manche lâché donne la moitié des gaz, pas l’arrêt : l’enfant garde le manche en bas, et l’adulte n’active pas « Throttle Zero at Center », qui changerait le geste. Sur un vrai drone, la coupure suit la notice et s’apprendra avec l’adulte.

## Vie privée, comptes et absence de notation

- **Pas de compte, ni pour l’enfant ni sur un service de jeu.** La démo FPV Freerider se télécharge sur itch.io. La page ne demande pas de compte, et la documentation d’itch.io dit qu’un compte n’est pas nécessaire, même pour un achat. On garde « vérifiez-le ». **FPV.SkyDive est retiré** : il exige un compte Steam, affiche des modes en ligne et des DLC payants, demande une carte graphique dédiée et ne cite pas de vue à vue.
- Pendant la séance, aucune fenêtre de connexion, de discussion ou de paiement : l’enfant ne clique pas et appelle l’adulte.
- **Carte** : sur cartes.gouv.fr, c’est l’adulte qui tape le lieu. Il refuse la demande de position du navigateur et ne crée aucun compte. L’enfant ne tape pas l’adresse de sa maison sur Internet.
- **Photo** : seulement le carnet, sans visage, prénom, adresse ni nom d’école ou de lieu, prise par l’adulte et publiée nulle part.
- **Répondre à un inconnu** (`privacy`) : on pose le drone et l’adulte répond avec l’enfant, sans donner nom ni adresse.
- Pas de points, de série, de compte à rebours ni de comparaison. « Le nombre d’essais n’a pas d’importance » (`take-off-and-land`, `the-stop-reflex`).

## Règles de l’air retenues

Le texte reste général : trois règles et leur raison, pas un cours de droit.

| Dans la leçon                                                                                                                                                        | Ce que disent les textes                                                                                                                                                                                                                                                                                         | Source                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| « Le pilote voit toujours son drone avec ses yeux, sans jumelles ni écran »                                                                                          | « Le drone doit être visible à l’œil nu et rester dans le champ de vision du télépilote ». La loi tolère le vol en immersion (FPV) avec une seconde personne : « sans écran » est une règle de la famille, cohérente avec l’absence de caméra                                                                    | Service-public F35675 ; FAQ DGAC                                       |
| « Dehors, la loi interdit le vol de nuit, même avec une lumière sur le drone »                                                                                       | « L’utilisation de drones est interdite la nuit, même lorsqu’ils sont équipés de dispositifs lumineux » (exceptions de clubs et dérogations préfectorales non citées)                                                                                                                                            | Service-public ; ministère (30/11/2026)                                |
| Jamais au-dessus des gens : « C’est une règle de la notice que reçoit chaque pilote avec son drone »                                                                 | Première règle de la notice obligatoire : « Ne pas survoler des personnes ». La FAQ DGAC recommande d’éviter le survol, même en A1. Service-public le dit « toléré » pour un C0, jamais au-dessus des rassemblements. **La leçon ne le présente plus comme plus strict que la loi**                              | Service-public ; FAQ DGAC                                              |
| Interdit près des aéroports et aérodromes, au-dessus des centrales nucléaires et sites militaires, au-dessus des rues et parcs des villes et villages                | Proximité des aérodromes ; sites sensibles (centrales nucléaires, terrains militaires, monuments historiques, prisons, réserves naturelles, parcs nationaux) ; espace public en agglomération, village compris                                                                                                   | Service-public ; FAQ DGAC                                              |
| Carte consultée par l’adulte sur cartes.gouv.fr, qui ne montre pas les interdictions temporaires                                                                     | Couche IGN « Restrictions UAS catégorie Ouverte et Aéromodélisme » (`TRANSPORTS.DRONES.RESTRICTIONS`), édition de juin 2026, consultable sans compte. L’ancienne adresse Géoportail y redirige. Elle « ne couvre pas les interdictions temporaires » et le contour des agglomérations est « purement indicatif » | `verification.md` §1.8 ; FAQ DGAC                                      |
| Dans une maison, les règles européennes ne s’appliquent pas, celles de la maison oui                                                                                 | « La réglementation européenne s’applique partout, sauf en intérieur »                                                                                                                                                                                                                                           | FAQ DGAC (juillet 2026)                                                |
| Filmer quelqu’un chez lui sans accord est interdit, montrer l’image aussi                                                                                            | Art. 226-1 et 226-2 du Code pénal (captation, puis diffusion), cités par Service-public : 1 an et 45 000 €. La CNIL (page de 2016, sans article cité) demande d’informer les personnes et de ne pas diffuser sans accord                                                                                         | Service-public ; CNIL                                                  |
| 14 ans pour piloter seul dehors « dans la plupart des cas » ; avant, le plus souvent avec une personne d’au moins 16 ans « qui surveille et qui connaît les règles » | Arrêté du 3/12/2020, art. 1er ; règlement 2019/947, art. 9 §2 c et art. 8 : le superviseur a au moins 16 ans **et la formation requise pour le drone utilisé**. La note adulte de `why-not-yet` le précise. « Dans la plupart des cas » couvre le C0 jouet et le drone construit soi-même de moins de 250 g      | Arrêté (copie OPPBTP) ; 2019/947 (legislation.gov.uk) ; Service-public |

Écartés volontairement : la hauteur de 120 m, l’enregistrement AlphaTango et la formation A1/A3. Ils ne concernent pas un enfant qui ne vole pas. D’après la presse, le portail AlphaTango est fermé depuis le 18/12/2026 après une cyberattaque, sans confirmation officielle. La « formation Fox AlphaTango » n’est citée nulle part : ce n’est pas la formation A1/A3. Le kit Air:bit n’est pas nommé, car son statut pour voler dehors est incertain.

## Mécanique du drone

Hélices de même sens en diagonale, tangage par accélération des hélices d’un côté, lacet par une paire diagonale qui accélère pendant que l’autre ralentit : confirmé par le laboratoire virtuel de génie aéronautique de PolyU, et par Bitcraze pour le lacet (couples de traînée). Aucune documentation de fabricant ne le détaille moteur par moteur.

## Hélicoptère en papier

Les cotes du parcours sont **un choix de l’atelier, inspiré du JPL, à tester avant la séance** : bande de 18 × 5 cm, pales de 8 × 2,5 cm, traits et entailles de 1,5 cm à 10 cm du haut, corps de 2 cm, bas replié sur 1,5 cm et trombone. Le gabarit JPL ne donne aucune cote. Mesuré sur son PDF, il fait environ 7 × 23 cm, avec des pales d’environ 8,5 cm, un corps d’environ 2,5 cm et un panneau replié pour lester, sans trombone. Imprimé, il peut servir de plan B. Le choix « papier plus épais » a été retiré : la leçon ne demande que des feuilles ordinaires.

## Contrôles faits

- **Validation Zod** du 28 décembre 2026 (version 2), avec `promethee-pn` et `tsx`. Schémas : `courseSourceSchema` (`packages/contracts/src/curriculum.ts`) et `quizSourceSchema` (`packages/contracts/src/quiz.ts`), appliqués sur une copie temporaire dans `.claude/tmp-drone-p1/`, supprimée ensuite. Les modules et les leçons des quiz correspondent à `course.json`.
- **Script Python** :
  - JSON valide ;
  - une étape « Sécurité… » et « Safety… » par leçon ;
  - dernière consigne qui commence par « Résultat attendu. » / « Expected result. » ;
  - une étape « À toi de choisir » par leçon ;
  - durées de 15 à 20 minutes ;
  - même nombre d’étapes et mêmes nombres dans chaque étape FR/EN ;
  - aucun « sûr », « sans danger », « safe » ni espace insécable ;
  - dans les quiz, chaque citation entre guillemets se retrouve mot pour mot dans la leçon, et chaque explication finit par « Ce n’est pas grave : relis l’étape « … ». » avec un titre d’étape existant ;
  - bonnes réponses réparties 10 a, 10 b, 10 c.

## Reste à confirmer

En plus des deux essais bloquants ci-dessus :

1. **Âge** : `age` = 10 dans `GET /api/v1/me`.
2. **Manette Xbox** : elle répond, branchée, sans piles ni batterie dans son logement.
3. **Pièce éclairée** et **malaise devant l’écran** (mal au cœur, tournis) : prudence de l’atelier, sans source.
4. **Conduite en cas de crise d’épilepsie** : elle n’est pas écrite. La note adulte dit seulement d’arrêter la séance. Il faut décider si l’on renvoie à la fiche d’urgence et à une source médicale.
5. **cartes.gouv.fr** : nom exact de la couche à l’écran ; lisibilité de la légende pour un enfant de 10 ans. La consultation sans compte est constatée par `fact-checker`, mais on garde « vérifiez qu’elle s’ouvre sans compte ».
6. **LiteRadio 2 SIM sous Linux** : non citée par le fabricant.
7. **Durées réelles**, surtout `paper-helicopter` et `take-off-and-land`.

Confirmés depuis la version 1 et retirés de cette liste :

- téléchargement sans compte (indirectement) ;
- existence du menu Calibrate Controller ;
- gaz à la moitié quand le manche est au milieu ;
- LiteRadio sans batterie et compatible avec Freerider ;
- mode 2, « le réglage par défaut de la plupart des radios » ;
- mécanique du drone ;
- couche cartographique.

## Doutes à trancher

- **Longueur** de `paper-helicopter` et `take-off-and-land`, au-dessus de 500 mots lus par l’enfant (voir « Plan »).
- **Liste de vérifications avant vol** : elle préfigure la check-list structurée du §1.5 de l’étude. Faut-il en faire une donnée de l’application dans la partie 2 ?
- **Quiz de `why-not-yet` sur l’âge** : les distracteurs (16 et 18 ans) sont supérieurs à la bonne réponse, pour ne pas présenter un âge plus bas comme acceptable.

## Publication

Publié le 28 décembre 2026 sur GO d’Aurélien, avec un quiz par leçon : `pnpm content:publish content/drone-understand-and-simulate/course.json`, puis `pnpm content:publish-quiz drone-understand-and-simulate content/drone-understand-and-simulate/quizzes/<leçon>.json`. Toute correction passe désormais par `--revise-from` (ou `--extend` pour ajouter des leçons), après `/relire-contenu` et le GO d’Aurélien.

Révisé le 29 décembre 2026 sur GO d’Aurélien : dix schémas d’étapes (`figures/`, variantes `-en`) et quatre phrases corrigées, par `content:publish --revise-from` sur la version de `2551f4a`, puis `content:publish-quiz … my-course.json --revise`. Les téléphones doivent avoir l’APK qui affiche les schémas.

Les deux essais réels ci-dessous restent à faire avant que l’enfant suive les modules 1 et 2.

## Quiz

Un quiz par leçon, dans `quizzes/<leçon>.json`, de 3 questions à 3 choix. Aucune de ces leçons n’ouvre un outil de l’atelier : les quiz vérifient la compréhension, ne bloquent rien et ne donnent ni points ni badges. Les réessais sont illimités, sans score ni compte à rebours.

Règles suivies :

- les questions portent sur le texte de la leçon, d’abord la sécurité ou le rôle de chacun, puis une notion ;
- les citations sont reprises mot pour mot ;
- l’explication dit pourquoi la bonne réponse est juste et pourquoi les autres ne le sont pas, puis finit par « Ce n’est pas grave : relis l’étape « … ». » ;
- aucun mauvais choix ne présente un geste risqué comme acceptable : les distracteurs sont des idées fausses (« elle chauffe beaucoup en tournant », « on ferme la porte »), pas des gestes dangereux.

| Leçon               | Questions (bonne réponse)                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `paper-helicopter`  | Où se tenir (b) ; nom de la portance (a) ; hélicoptère qui ne tourne pas (c)                     |
| `two-directions`    | Pourquoi ne pas toucher une vraie hélice (a) ; pourquoi deux sens (c) ; inverser le sens (b)     |
| `four-commands`     | Préparer la pièce (b) ; le lacet (a) ; les gaz (c)                                               |
| `take-off-and-land` | Une heure avant le coucher (a) ; mode stabilisé (b) ; atterrissage doux (c)                      |
| `the-stop-reflex`   | Au signal « Stop ! » (b) ; manche gardé en bas (a) ; coupure sur un vrai drone (c)               |
| `my-course`         | Avant du drone tourné vers soi (a) ; dessiner puis voler (b) ; choisir trois repères proches (c) |
| `fly-in-sight`      | Drone caché par la maison (b) ; pourquoi pas la nuit (c) ; pourquoi pas au-dessus des gens (a)   |
| `where-to-fly`      | Qui tape le lieu (a) ; zones interdites (c) ; règles dans la maison (b)                          |
| `privacy`           | Définition (c) ; gêne sans caméra (a) ; enfants qui jouent au ballon (b)                         |
| `why-not-yet`       | Batterie sur une table (a) ; 14 ans (c) ; pourquoi le simulateur d’abord (b)                     |

## Sources

Consultées le 28 décembre 2026.

Internes :

- `propositions-parcours.md` (§1) et `propositions-parcours-verification.md` ;
- `verification.md` (ce dossier) ;
- `pedagogie-principes.md`, `pedagogie-securite.md`, `decisions-aurelien.md` (décision 5) ;
- le modèle `content/microbit-night-light/` ;
- `courseSourceSchema`, `quizSourceSchema` et `content-sources.test.ts`.

Externes :

- NASA JPL Education, _Make a Paper Mars Helicopter_ (niveaux 2 à 8, pales pliées en sens opposés, comparaison avec une feuille et une boule, portance) : https://www.jpl.nasa.gov/edu/resources/project/make-a-paper-mars-helicopter-2/ ; fiche élève : https://d2pn8kiwq2w21t.cloudfront.net/documents/paperhelicopter_worksheet.pdf
- PolyU, laboratoire virtuel AAE, rotors d’un multirotor : https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/multirotor-drone/rotors.html ; Bitcraze, mécanique du Crazyflie : https://bitcraze.io/category/crazyflie/cf-mechanic
- FPV Freerider, page officielle (démo d’un décor, Linux « experimental », FPV et LOS, Self-Leveling, Calibrate Controller, manettes Xbox et radios USB) : https://fpv-freerider.itch.io/fpv-freerider ; forum (gaz à ressort, « Throttle Zero at Center ») : https://itch.io/t/2417801/support-for-behaving-like-a-dji-drone ; itch.io, achat sans compte : https://itch.io/docs/buying/already-bought
- BetaFPV, LiteRadio 2 SIM (17,99 $, alimentation USB, Freerider listé) : https://betafpv.com/products/literadio-2-sim-controller
- Xbox Wireless Controller (piles AA, batterie vendue à part, câble non toujours fourni) : https://www.xbox.com/en-US/accessories/controllers/xbox-wireless-controller ; PlayStation, produits à batterie intégrée : https://www.playstation.com/en-us/legal/compliance/battery-embedded-products/
- ArduPilot, mode 2 : https://ardupilot.org/copter/docs/common-radio-control-calibration.html
- Service-public.fr F35675 (vérifiée le 23/09/2025) : https://www.service-public.gouv.fr/particuliers/vosdroits/F35675/0_0?idFicheParent=F34630
- Ministère, catégorie Ouverte (30/11/2026) : https://www.ecologie.gouv.fr/politiques-publiques/exploitation-drones-categorie-ouverte
- DGAC, FAQ Transition européenne UAS (juillet 2026) : https://www.ecologie.gouv.fr/sites/default/files/documents/FAQ_Transition_europeenne_UAS.pdf
- Règlement 2019/947, art. 9 (texte adopté, legislation.gov.uk) : https://www.legislation.gov.uk/eur/2019/947/article/9/2020-01-31
- Arrêté du 3/12/2020, art. 1er (copie OPPBTP) : https://content.preventionbtp.fr/pdf/droit_de_la_prevention/article-1er-de-l-arrete-du-3-decembre-2020-relatif-aux-exigences-applicables-aux-pilotes-a-distance-dans-le-cadre-d-operations-relevant-de-la-categorie-ouverte.pdf
- Carte des restrictions UAS (ancienne adresse Géoportail, redirigée vers cartes.gouv.fr) : https://www.geoportail.gouv.fr/donnees/restrictions-uas-categorie-ouverte-et-aeromodelisme
- CNIL (2016) : https://www.cnil.fr/fr/ou-piloter-son-drone-de-loisir-et-quelles-precautions-en-matiere-de-vie-privee
- INRS, FAQ batteries lithium : https://www.inrs.fr/accueil/metiers/Energie/utilisation-batteries-lithium/utilisation-batteries-lithium-FAQ.html
- Presse, AlphaTango (18/12/2026) : https://phototrend.fr/2026/12/cyberattaque-alphatango-drones/
- Écrans : HCSP, _Effets de l’exposition des enfants et des jeunes aux écrans_ (janvier 2020), repris de `microbit-night-light`.
