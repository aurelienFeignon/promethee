# Parcours Mon instrument micro:bit

Parcours **publié le 28 décembre 2026** sur GO d’Aurélien, dans `content/microbit-instrument/`. **Version 3 du 28 décembre 2026**, versée dans le dépôt le même jour, puis **révision du 29 décembre 2026** : dix schémas SVG ajoutés aux étapes, sans changer le texte (section « Schémas ») ; les notes de travail (`relecture-securite.md`, `verification.md`) restent hors dépôt dans `~/.cache/promethee-autonome/drafts/microbit-instrument/`. Les essais réels listés plus bas restent à faire avec l’enfant. Cette version applique la contre-relecture de la v2 : bloquants B1 (vérification des pinces refaite avant de rebrancher les piles) et B2 (lumière dans l’instrument), corrections C1 à C5, et coupes de longueur. La v2 appliquait la liste fusionnée des trois relectures du 28/12 : pédagogie, sécurité (`relecture-securite.md`) et faits (`verification.md`). Verdict commun : publiable après corrections. La v1 avait été rédigée après le GO d’Aurélien du 28/12 (« Ok pour les parcours proposés »). Cadre : `propositions-parcours.md` §2.3, corrigé par `propositions-parcours-verification.md` (la vérification prime), `pedagogie-principes.md`, `pedagogie-securite.md` et `musique-etude.md`. Slug `microbit-instrument`.

Onze leçons de 15 à 20 minutes, 205 minutes en tout. L’enfant fait de sa carte micro:bit V2 un instrument : une note, des boutons, une mélodie traditionnelle, des touches en aluminium puis en fruits, un thérémine de lumière, une boîte à rythmes, une improvisation pentatonique en famille, puis un instrument inventé en carton, dessiné, programmé et joué en duo avec l’adulte. C’est le pont entre l’atelier maker et les parcours musique : il reprend « ta, ti-ti, chut », la pentatonique sur bourdon et le concert familial de `music-first-steps`.

## Public

- Âge du profil apprenant visé : **10 ans**, donné par le cadre (§2.3 « Âge : 10 ans », commande « 10 ans et plus, avec un adulte »). À vérifier avec la valeur `age` de `GET /api/v1/me`. Aucune date de naissance n’est demandée ni écrite.
- `audience` : `{ "minAge": 10 }`, sans `maxAge`, comme la veilleuse.
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Termes définis à leur première apparition : haut-parleur, note, aigu et grave, volume, événement, mélodie, temps, broche, pince crocodile, circuit, court-circuit, thérémine, fréquence et hertz, tempo et bpm, improviser, gamme pentatonique, bourdon, duo, trac.

## Prérequis

- **« micro:bit : ma veilleuse »** (obligatoire, cité dans le résumé et dans l’étape adulte de la leçon 1) : MakeCode sans compte, envoi par WebUSB ou fichier .hex, piles AAA, conduite « pile chaude », règles de la carte, fiche d’urgence.
- **« Premiers pas en musique »** (conseillé, sans blocage) : pulsation, « ta, ti-ti, chut », degrés, voix légère, concert familial.
- Pas de prérequis d’impression : l’instrument est en carton.

## Plan

Mots lus par l’enfant : texte français des étapes, titres compris, sans les paragraphes « Pour l’adulte » ni l’étape adulte d’avant séance. Comptés par script. Cible des relectures : environ 500 mots pour 15 min, environ 600 pour 20 min.

| Module                   | Leçon                                                         |  Durée | Mots | Nouveauté (une seule)                        | Objectif observable                                                                     | Liberté                                   |
| ------------------------ | ------------------------------------------------------------- | -----: | ---: | -------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------- |
| Faire sonner la carte    | `make-a-sound` : Faire sonner la carte                        | 20 min |  705 | Le son : volume réglé dans le code, une note | Sur piles, la carte joue la note choisie au volume 60 réglé en haut de « au démarrage » | **La note**                               |
|                          | `one-note-per-button` : Une note par bouton                   | 15 min |  543 | L’événement                                  | A, B et le logo jouent chacun une note différente, au relâchement                       | **Les trois notes**                       |
|                          | `my-first-melody` : Ma première mélodie                       | 20 min |  634 | La suite de notes et leurs durées en temps   | A joue les 11 notes de « Au clair de la lune », B une phrase inventée qui finit sur do  | **Une phrase inventée**                   |
| D’autres façons de jouer | `touch-keys` : Des touches en aluminium                       | 20 min |  776 | La broche tactile et le circuit par le corps | Deux carrés d’aluminium reliés à 1 et 2 jouent leur note, GND tenu                      | **Les notes**                             |
|                          | `fruit-keyboard` : Un clavier de fruits                       | 20 min |  622 | Un fruit comme touche                        | Deux fruits (ou un fruit et un carré) remplacent les touches en aluminium               | **Fruits ou aluminium, notes**            |
|                          | `light-theremin` : Le thérémine de lumière                    | 20 min |  710 | Une mesure qui calcule la hauteur            | `200 + lumière × n` : la note descend sous la main, monte dans la lumière               | **Grave, moyen ou aigu** (× 2, × 3, × 4)  |
|                          | `beat-box` : La boîte à rythmes                               | 15 min |  535 | Le tempo                                     | A joue un rythme de 4 temps au tempo choisi (60 à 120 bpm)                              | **Tempo et rythme**                       |
| Mon instrument           | `pentatonic-jam` : Improviser en famille                      | 20 min |  661 | La gamme pentatonique et le jeu à deux       | 5 touches do-ré-mi-sol-la ; 4 questions-réponses ; environ 1 min d’improvisation        | **L’improvisation**, qui tient le bourdon |
|                          | `design-my-instrument` : Dessiner et fabriquer mon instrument | 15 min |  258 | Le plan, sans carte                          | Nom sans prénom, plan, 3 carrés collés près d’un bord avec leur languette               | **Forme, nom, décor, rôle des touches**   |
|                          | `program-my-instrument` : Programmer mon instrument           | 20 min |  650 | Programmer d’après son plan                  | Chaque touche du plan fait ce qui a été choisi                                          | **Ce que fait chaque touche**             |
|                          | `duet-concert` : Mon concert en duo                           | 20 min |  735 | Jouer à deux sur la même pulsation           | Au moins un morceau en duo devant le public choisi, ou reporté                          | **Morceau, ordre, public**                |

**Total : 205 min** (3 × 15 + 8 × 20). L’étape « Pour l’adulte, avant la séance : le matériel, le son et la fiche d’urgence » de `make-a-sound` ne compte pas dans la durée. Modules : `make-it-sound` (3 leçons), `new-ways-to-play` (4), `my-instrument` (4).

**Dépassement de longueur accepté par la contre-relecture, à chronométrer à l’essai.** Les coupes de la v3 sont faites : rappel court des oreilles, rappel court des pinces, voix de l’adulte passée en note pour l’adulte, `touch-keys` resserrée, `touch-keys` et `fruit-keyboard` passées à 20 min. Malgré elles, cinq leçons restent au-dessus de la cible : `touch-keys` (776 mots pour 20 min), `duet-concert` (735), `light-theremin` (710), `make-a-sound` (705) et `pentatonic-jam` (661). La vérification à deux avant les piles reste mot pour mot partout, sans raccourci.

### Gabarit

« Objectif » (avec une note « Pour l’adulte »), « Sécurité : … », l’activité, « À toi de choisir », « Pause pour les oreilles » (sauf `design-my-instrument`, sans son), « Garder la preuve » ou « Ranger », puis « Vérifier le résultat ». Cette dernière consigne commence par « Résultat attendu. » / « Expected result. » et finit par une question « Raconte à l’adulte, si tu veux » non notée.

## Programmes de référence

Noms de projet sans prénom (FR / EN) : `premier-son` / `first-sound`, `notes`, `melodie` / `melody`, `clavier-fruits` / `fruit-keyboard` (créé dans `touch-keys`, rouvert dans `fruit-keyboard`), `theremine` / `theremin`, `rythmes` / `rhythms`, `pentatonique` / `pentatonic`, puis le nom de l’instrument choisi par l’enfant.

Libellés des blocs : traduction française approuvée de MakeCode, lue par `verification.md` sur l’API publique de traduction. Ils restent **à confirmer à l’écran**, et le texte le dit à l’enfant (« vérifie sur ton écran »).

```
tous                 au démarrage : régler le volume à 60
make-a-sound         au démarrage : jouer tonalité <note> pour 1 temps jusqu’à la fin
one-note-per-button  lorsque le bouton A / B est pressé, sur le logo appuyé : jouer tonalité … pour 1/2 temps jusqu’à la fin
my-first-melody      lorsque le bouton A est pressé :
                       C 1, C 1, C 1, D 1 | E 2, D 2 | C 1, E 1, D 1, D 1 | C 4   (11 notes, Middle C)
                     lorsque le bouton B est pressé : phrase inventée, 4 à 8 notes, finie sur C
touch-keys,          lorsque la broche P1 / P2 est activée : jouer tonalité … pour 1/2 temps jusqu’à la fin
fruit-keyboard       (pinces : 1 et 2 sur les touches, GND sur le carré tenu ; P0 et 3V jamais utilisés)
light-theremin       toujours : jouer tonalité (200 + niveau d’intensité lumineuse × n) pour 1/4 temps jusqu’à la fin
                     n = 2 → 710 Hz au plus, n = 3 → 965 Hz, n = 4 → 1 220 Hz ; 200 Hz dans le noir
beat-box             au démarrage : régler le tempo à (bpm) 80, choix de l’enfant de 60 à 120
                     lorsque le bouton A est pressé : Low C 1, High C 1/2, High C 1/2, repos pendant 1 temps, Low C 1
pentatonic-jam       A = Middle C, B = D, logo = E, P1 = G, P2 = A (1/2 temps chacun)
```

Le sélecteur de notes affiche les noms anglais (« Middle C », « Low C », « High C », lettres). La table do = C, ré = D, mi = E, sol = G, la = A est donnée dans `make-a-sound` et rappelée entre parenthèses ensuite.

L’événement d’une broche, d’un bouton ou du logo « appuyé » part **au relâchement**, et seulement si le doigt reste moins d’une seconde environ (`verification.md` §2.3). Les leçons le disent (`one-note-per-button`, `touch-keys`, `fruit-keyboard`, `pentatonic-jam`).

Le rythme de `beat-box` (« ta ti-ti chut ta ») est le motif 3 de `music-first-steps`. Si le do grave s’entend mal sur le petit haut-parleur, l’enfant prend le do du milieu pour « ta ».

L’anneau **P0 n’est jamais utilisé** : sur V2, le son sort à la fois sur le haut-parleur et sur P0, et le volume s’applique aux deux (Fondation). Les touches sont donc sur P1 et P2, comme dans les projets officiels « Guitar 1 - touch tunes » et « Banana keyboard ».

Aucun programme ne fait clignoter l’écran. Le thérémine garde l’écran éteint : les LED mesurent la lumière.

## Matériel et coût

| Matériel                                                      | Coût indicatif                            | Remarque                                                                    |
| ------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| micro:bit V2, câble USB, boîtier 2 × AAA                      | déjà acquis (veilleuse)                   | La V1 n’a pas de haut-parleur                                               |
| 2 piles AAA alcalines de rechange                             | quelques euros                            | Alcalines ou zinc, jamais rechargeables (Fondation)                         |
| 3 pinces crocodiles isolées, avec gaine plastique (lot de 10) | **de 2,50 à 4,90 € le lot, plus le port** | Relevé de `verification.md` §2.6 (Vittascience, Audiophonics)               |
| Papier aluminium, carton, colle en bâton, feutres             | déjà à la maison                          | Pas de pistolet à colle                                                     |
| Ciseaux à bouts ronds                                         | déjà à la maison                          | Pas de cutter ; l’adulte coupe le carton épais                              |
| Deux fruits entiers et une assiette                           | déjà à la maison                          | Lavés puis bien essuyés ; aluminium seulement en cas d’allergie ou de doute |
| Ordinateur avec Chrome ou Edge, carnet d’atelier, crayon      | existants                                 | Ceux de la veilleuse                                                        |
| Instrument de l’adulte (ukulélé, clavier) ou sa voix          | facultatif                                | Bourdon et duo (`pentatonic-jam`, `duet-concert`)                           |

**Coût total : environ 5 €**, les pinces, si la veilleuse est faite. Aucune LiPo, aucune pile bouton, aucun casque.

## Sécurité

Chaque leçon a une étape « Sécurité : … ». Les mots « sûr », « sans danger », « safe » et « vite » sont absents (vérifié par script), ainsi que les espaces insécables. L’adulte est à côté pour poser les pinces et vérifie avec l’enfant avant chaque branchement des piles.

- **Oreilles** (règle de la maison) :
  - volume bas **réglé dans le code avant le premier son** : « régler le volume à » 60, en haut de « au démarrage », dans chaque programme. L’échelle de 0 à 255 est confirmée. Le volume par défaut est incertain : la Fondation dit 127, le code CODAL laisse penser au maximum (255). **Il reste à mesurer, et la règle du bloc à 60 est gardée.** La valeur 60 est un choix de l’atelier ;
  - « Pas de casque ni d’écouteurs sur les broches de la carte : c’est une règle de la maison. La carte le permettrait, mais rien dans la carte ne limite le son dans un casque. » (la Fondation permet un casque sur P0 et GND) ;
  - « Pendant qu’elle joue, la carte ne va jamais contre ton oreille. » (`make-a-sound`, `light-theremin`) ;
  - le simulateur joue par l’ordinateur : l’adulte en baisse le son ;
  - une « Pause pour les oreilles » d’une minute par leçon avec son ;
  - sifflement : pause et le dire ; s’il continue après la pause, « plus de son fort aujourd’hui, ni celui de la carte » ; l’adulte consulte si le sifflement persiste.
- **Thérémine** : jouer au plus **deux minutes d’affilée**, puis débrancher les piles. La règle est reprise dans `program-my-instrument` si l’instrument utilise la lumière (B2), avec « la carte ne se pose jamais sur une lampe ni contre l’ampoule », aussi dans `duet-concert`. C’est un **choix de l’atelier, non sourcé**, signalé dans la note adulte de la leçon. Le simulateur est aussi arrêté.
- **Carte** : coupe A de la veilleuse dans chaque leçon avec la carte.
- **Conduite « pile chaude » mot pour mot**, dans chaque étape Sécurité où la carte sert : « ne touche plus rien, éloigne-toi et appelle l’adulte » / « stop touching anything, move away and call the adult ». Dans les leçons à pinces, la condition devient « Si la carte, les piles, une pince ou leur fil deviennent chauds… ».
- **Conduite de l’adulte** (étape avant séance de `make-a-sound`) :
  - pile avalée → 15 ; fuite ;
  - chauffe : débrancher, surface dure, ne rien réutiliser, laisser refroidir ;
  - peau rincée 15 minutes à l’eau tiède ; œil rincé 15 minutes, paupières ouvertes, puis avis médical (centre antipoison ou 15) ;
  - ligne « Flammes » de la fiche d’urgence ; après un incident, la séance s’arrête ;
  - fiche d’urgence vérifiée, affichée et à jour, sinon préparée comme le demande la leçon « Découvrir la carte » / « Discover the board » de la veilleuse (titre vérifié dans `content/microbit-night-light/course.json`).

  Le titre de l’étape contient « fiche d’urgence » / « emergency sheet », comme l’exige le test du cadre de sécurité.

- **Pinces crocodiles** (`touch-keys`, `fruit-keyboard`, `pentatonic-jam`, `program-my-instrument`, `duet-concert`) :
  - seulement sur les grands anneaux 1, 2 et GND : « Dans ce parcours, on n’en utilise que trois » ;
  - **la pince GND, voisine de l’anneau 3V, est vérifiée avec l’adulte avant de brancher les piles** : « La pince GND ne touche jamais l’anneau 3V, juste à côté : ces deux anneaux reliés, c’est un court-circuit, et les piles ou les fils peuvent chauffer. » ;
  - vérification à deux avant chaque branchement des piles : un anneau par pince, GND loin de 3V, aucune pince contre une autre, aluminium loin de la carte ;
  - pince fixée ou déplacée carte débranchée, sans piles ni câble ;
  - **jeu sur piles seulement, câble USB débranché** ; pour changer une note : piles débranchées, programme renvoyé en USB sans toucher les touches, câble débranché, **vérification des pinces refaite avec l’adulte**, puis piles rebranchées (B1 ; procédure complète d’abord dans `fruit-keyboard`, puis dans `program-my-instrument`) ;
  - une pince qui glisse : piles débranchées, pince remise, puis vérification refaite ;
  - pincement : ouvrir la pince en serrant son arrière ;
  - mains lavées après le rangement.
- **Fruits** (`fruit-keyboard`) : entiers, sans couteau, lavés puis bien essuyés, mains sèches ; aucune réaction au toucher, sinon aluminium seulement ; enfant sensible au nickel : il tient l’aluminium, jamais la pince ; fruits lavés avant de les manger.
- **Courant dans le corps** : « Ce courant est minuscule : il vient des deux piles AAA de la carte. » La Fondation parle d’un « very small (safe) amount of electricity » ; le mot n’est pas repris.
- **Lumière, outils, écran, épilepsie, voix** : comme en v1 (phrase de la lampe de la veilleuse, ciseaux à bouts ronds sans cutter, coupe B de la veilleuse et posture dans les leçons à pinces, aucune animation au-delà de 2 changements par seconde, voix légère de l’adulte).
- **Compte** : l’enfant lit lui-même « ne clique ni sur « Se connecter » ni sur « Partager » » dans `make-a-sound` et `program-my-instrument`.

## Vie privée et absence de notation

- MakeCode sans compte ; noms de projet et d’instrument **sans prénom**.
- **Micro** : la carte en a un ; sa LED se voit à l’avant, en forme de petit micro (Fondation). Ce parcours ne s’en sert pas ; l’enfant le signale s’il la voit allumée.
- Concert : le public ne filme pas et l’adulte demande de ranger les téléphones ; souvenir sonore seulement avec l’accord de l’enfant, sur le téléphone de l’adulte, sans prénom, école ni lieu ; « Prométhée ne reçoit pas l’enregistrement » et vérification de la synchronisation cloud.
- Personne ne note : pas de points, de série, de compte à rebours ni de comparaison. Le compte « 1, 2, 3, 4 » est un départ musical dit à voix haute.

## Mélodies et droits

| Air                                                | Où                                | Statut                                                                                                                                         |
| -------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Au clair de la lune (première phrase)              | `my-first-melody`, `duet-concert` | **Domaine public confirmé** (`verification.md` §2.7) : XVIIIe siècle, auteur inconnu ; attribution à Lully non établie, et il est mort en 1687 |
| « Une chanson traditionnelle que vous connaissez » | `duet-concert`                    | Au choix de la famille ; le README de `music-first-steps` liste des titres vérifiés                                                            |

Les notes et les durées (1 1 1 1 2 2 1 1 1 1 4) sont **confirmées** par une partition de référence (Commons, LilyPond). Transcription faite par l’atelier. Aucune mélodie intégrée de MakeCode n’est utilisée.

## Points confirmés par la vérification des faits

- Volume de 0 à 255 ; il s’applique au haut-parleur et à P0.
- Lumière de 0 à 255, **première lecture à 0** : le thérémine commence grave, et le texte le dit.
- Calcul de la note avec un bloc de Maths dans « jouer tonalité » (projet officiel « Light Sensor Tone control »). Calculs 200, 710, 965 et 1 220 Hz justes. Do du milieu à 262 Hz.
- Clavier de fruits : projet officiel MakeCode « Banana keyboard » (banane sur P1, orange tenue sur GND).
- Haut-parleur au dos ; micro et LED au dos, LED visible à l’avant en forme de micro ; logo tactile capacitif, broches résistives par défaut.
- Pinces crocodiles : de 2,50 à 4,90 € le lot de 10, plus le port.

## Contrôles faits

- **Validation Zod** le 28 décembre 2026, v3, avec `promethee-pn` et `tsx`, sur une copie temporaire dans `/repo/.claude/tmp-microbit-instrument/`, supprimée ensuite. Le script valide `courseSourceSchema` et `quizSourceSchema`, importés depuis `packages/contracts/src/`. Il vérifie aussi : anglais partout, durées de 15 à 20 min, étape « Sécurité… », « Résultat attendu. » / « Expected result. », « fiche d’urgence » / « emergency sheet » dans un titre d’étape de la leçon 1, un quiz par leçon, noms de fichiers, modules et leçons. Résultat de la v3 : `OK: microbit-instrument, audience {"minAge":10}, 11 lessons, 205 min, 11 quizzes`.
- Script Python, en plus :
  - parité FR/EN des étapes et des nombres ;
  - conduite « pile chaude » mot pour mot dans chaque leçon qui utilise la carte, en FR et en EN ;
  - mots interdits et espaces insécables : aucun ;
  - longueurs : la consigne la plus longue fait 3 323 caractères (avant-séance) ;
  - citations des quiz retrouvées mot pour mot dans la leçon, y compris les citations secondaires (« La leçon dit aussi », « La leçon ajoute ») ;
  - titres d’étape cités : ils existent.
- **Schémas**, le 29 décembre 2026 : `pnpm content:check-figures content/microbit-instrument/course.json` (schéma JSON, parité FR/EN, validation de chaque SVG), `prettier --check`, et Vitest sur `content-sources.test.ts` et `quiz-citations.test.ts`. Chaque SVG est rendu dans Chromium à 360 et 720 px, en FR et en EN, et chaque capture est regardée.

## À confirmer

1. **Âge** : `age` = 10 dans `GET /api/v1/me`.
2. **Libellés à l’écran** :
   - « régler le volume à » ;
   - « jouer tonalité … pour 1 temps jusqu’à la fin » ;
   - « lorsque la broche P1 est activée » ;
   - « sur le logo appuyé » ;
   - « repos pendant 1 temps » ;
   - « régler le tempo à (bpm) » ;
   - noms des notes : Middle C, Low C, High C ;
   - bouton d’arrêt du simulateur ;
   - « Mes projets ».

   La consigne de la relecture écrivait « pendant 1 temps ». J’ai suivi `verification.md`, qui lit « pour 1 temps » dans la traduction approuvée.

3. **Volume réel** sans bloc et au volume 60 : à mesurer à l’oreille.
4. **Fruits** qui tiennent une pince ; distance « une main » entre les carrés ; P1 et P2 fiables pendant qu’un son joue (exact en pratique, non documenté).
5. **Thérémine dans l’instrument** (C2) : le texte dit « il peut couvrir les autres touches » ; mélange réel du son continu et des notes des touches à écouter sur la carte.
6. **« Petite pièce noire »** pour le haut-parleur : observation, non sourcée.
7. **Simulateur** muet selon le navigateur (« might not work in the simulator on every browser ») : le texte propose de cliquer une fois sur le simulateur, sinon d’écouter sur la carte.
8. **Accord avec un ukulélé ou un clavier**, à l’oreille.
9. **Conduites reprises de la veilleuse** (chauffe, pile avalée → 15) : mêmes points ouverts que dans `content/microbit-night-light/README.md`.
10. **Durées réelles**, surtout pour les cinq leçons au-dessus de la cible.

## Doutes à trancher

- **Casque** : règle de la maison gardée. Si elle change, il faudra une révision avec `--revise-from`.
- **« Appuyé » ou « touché » pour le logo** : « appuyé » (au relâchement) a été retenu, par cohérence avec les boutons et les broches. « Touché » répondrait dès le contact, ce qui est plus naturel pour un instrument.
- **Longueur** : dépassement accepté par la contre-relecture ; piste pour plus tard, une fiche « Avant de brancher les piles » affichée à côté de la carte.
- **Remplacer ou non « micro:bit : capteurs et jeux »** de la carte des contenus.
- **Relectures** : celles du texte sont faites le 28/12 (v2, puis contre-relecture appliquée en v3). Celles des schémas sont faites le 29/12 par `safety-reviewer`, `pedagogy-reviewer` et `fact-checker`, et leurs corrections sont appliquées (casque remplacé par une scène permise, circuit par le corps, languettes de garde, conduite d’arrêt complète). Une contre-relecture des schémas reste à faire avant la publication.

## Schémas

Révision du 29 décembre 2026, corrigée le même jour après les relectures de sécurité, de pédagogie et des faits. Dix schémas SVG dans `figures/` (variantes `-en`), déclarés par le champ `figure` de onze étapes. Ils sont génériques, sans marque ni logo, et aucun ne copie MakeCode ni un de ses blocs : le logiciel n’apparaît que par des concepts (échelle du volume, calcul de la note). Aucun ne donne une note, un tempo ou un choix que l’enfant doit trouver. « oui » est écrit en vert et « interdit » en rouge, en gras, comme dans les autres parcours ; tout autre texte est en encre ou en cyan.

Les grands anneaux sont dessinés vus de devant, de gauche à droite 0, 1, 2, 3V et GND, avec les fines languettes dans l’ordre du tableau « Pins and signals » de la [fiche du connecteur](https://tech.microbit.org/hardware/edge-connector/), dont les « Notes » précisent que les anneaux 3V et GND ont une languette de garde de chaque côté : 1 languette, anneau 0, 4, anneau 1, 5, anneau 2, 5, anneau 3V, 4, anneau GND, 1, soit 20 languettes et 5 anneaux. Le dessin n’est pas à l’échelle. Aucun schéma ne situe précisément le connecteur des piles sur la carte (le fil du circuit par le corps la rejoint de façon schématique) ; la prise USB est en haut au milieu (`meet-the-board` de la veilleuse).

- `make-a-sound` étape 3 (Sécurité) : une scène permise. L’enfant et l’adulte, sans visage, assis à la table ; la carte posée à plat, reliée à ses piles, rien sur ses broches ; le casque rangé à part dans une boîte fermée, sans fil vers la carte. Légende : « Pendant qu’elle joue, la carte ne va jamais contre ton oreille. » et « Pas de casque ni d’écouteurs sur les broches de la carte : c’est une règle de la maison. » Aucun casque n’est dessiné sur la carte, même barré. Étape 5 : l’échelle du volume de 0, aucun son, à 255, le plus fort, avec 60 marqué, « avant le premier son ».
- `touch-keys` étape 2 (Sécurité) : une pince par anneau, sur 1, 2 et GND, 0 pour le son et 3V pas utilisé ; vu de près, la pince GND, droite sur son anneau, dont la mâchoire glisse sur l’anneau 3V, barrée, puis la phrase du court-circuit et la conduite d’arrêt entière, mot pour mot. Étape 3 : le circuit fermé par le corps, la carte reliée à « 2 piles AAA », le câble USB à part, débranché ; un doigt appuie sur la touche reliée à 1, l’autre main tient le carré relié à GND ; une seule boucle pointillée passe par le fil, la main, les bras, le corps, puis la carte ; les phrases de l’étape sur le circuit, le courant minuscule et le jeu sur piles seulement. Étape 6 : les trois pinces, les carrés loin de la carte (cote), les quatre points de la vérification à deux et la phrase « Si une pince glisse… ». Étape 9 : piles débranchées, l’anneau entre les mâchoires ouvertes, deux doigts serrent l’arrière de la pince, puis on l’enlève vers la droite, loin de l’anneau.
- `fruit-keyboard` étape 2 (Sécurité) : deux fruits entiers sur l’assiette, loin de la carte ; un fruit coupé au couteau, barré ; pas de jus sur la carte, mains et fruits secs. Étape 6 : l’ordre pour changer une note, de « débranche les piles » à « rebranche les piles », avec la vérification des pinces refaite avec l’adulte (les 4 points, l’adulte et toi). Le même schéma sert à `program-my-instrument` étape 5, dont la procédure est mot pour mot la même.
- `light-theremin` étape 4 : la droite de 200 Hz, dans le noir, à 1 220 Hz, en pleine lumière, pour « la note : 200 + niveau d’intensité lumineuse × 4 », avec la lumière de la pièce ou d’une fenêtre fermée (étape Sécurité).
- `design-my-instrument` étape 4 : un exemple de carton vu de dessus, trois carrés près d’un bord, « au moins une main de distance entre les carrés », et la languette qui dépasse, celle que la pince mord.

Aucun texte d’étape ne change : seuls les champs `figure` s’ajoutent, sans toucher aux titres, à l’ordre ni au nombre d’étapes. Aucune phrase citée par un quiz ne change : aucun quiz n’est à republier. Procédure, sur décision d’Aurélien et après relecture :

1. `git show 17f7106:content/microbit-instrument/course.json > data/microbit-instrument-avant.json` ;
2. `pnpm content:publish content/microbit-instrument/course.json --revise-from data/microbit-instrument-avant.json`.

Les téléphones doivent avoir l’APK qui affiche les schémas.

## Publication

Publié le 28 décembre 2026 sur GO d’Aurélien, avec un quiz par leçon : `pnpm content:publish content/microbit-instrument/course.json`, puis `pnpm content:publish-quiz microbit-instrument content/microbit-instrument/quizzes/<leçon>.json`. Toute correction passe désormais par `--revise-from` (ou `--extend` pour ajouter des leçons), après `/relire-contenu` et le GO d’Aurélien.

Il dépend de `microbit-night-light`. Les vérifications à l’écran et le chronométrage restent à faire à la première séance.

## Quiz

Un quiz par leçon, dans `quizzes/<leçon>.json`. Aucune leçon de ce parcours n’ouvre un outil : les quiz vérifient la compréhension sans rien bloquer (ADR 0006, amendement du 28/12). Ils sont publiés depuis le 28/12, avec le parcours. Une correction de quiz passe par `pnpm content:publish-quiz microbit-instrument content/microbit-instrument/quizzes/<leçon>.json --revise`, après le GO d’Aurélien.

Règles suivies :

- trois questions de trois choix, la bonne réponse change de place ;
- la sécurité et les rôles d’abord, puis une notion ;
- une citation mot pour mot, contrôlée par script ;
- l’explication finit par « Ce n’est pas grave : relis l’étape « … ». » / « That’s OK: read the “…” step again. » ;
- **aucun mauvais choix ne décrit un geste risqué**. En v2, le choix « L’adulte filme pour la famille, sans demander » est remplacé par « On en parle seulement après le concert ».

| Leçon                   | Questions (bonne réponse)                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `make-a-sound`          | Volume dans le code avant le premier son (a) ; pourquoi pas de casque (b) ; aigu à droite (c)                                     |
| `one-note-per-button`   | Oreilles qui sifflent après la pause (c) ; un événement (a) ; toucher le logo (b)                                                 |
| `my-first-melody`       | Piles débranchées avant l’USB (a) ; 2 temps = deux pas (c) ; finir sur do (b)                                                     |
| `touch-keys`            | Anneaux 1, 2 et GND (a) ; vérification à deux avant les piles, GND loin de 3V (b) ; GND ferme le circuit (c)                      |
| `fruit-keyboard`        | Fruits entiers, sans couteau, secs (a) ; débrancher les piles avant de changer une touche (b) ; note au relâchement (c)           |
| `light-theremin`        | Ampoule très chaude (c) ; 200 Hz dans le noir (a) ; arrêter le son en débranchant les piles (b)                                   |
| `beat-box`              | Volume en haut de « au démarrage » (a) ; 60 bpm (b) ; « chut » = repos de 1 temps (c)                                             |
| `pentatonic-jam`        | L’adulte joue sans corriger (b) ; la pentatonique sur le bourdon de do (c) ; improviser (a)                                       |
| `design-my-instrument`  | L’adulte coupe le carton épais (c) ; une main entre les carrés (b) ; la languette (a)                                             |
| `program-my-instrument` | Carte ni scotchée ni collée (a) ; ordre pour changer une note, pinces revérifiées (c) ; le thérémine peut couvrir les touches (b) |
| `duet-concert`          | Pas de film, souvenir sonore avec accord (a) ; départ ensemble sur 4 temps (c) ; le trac est normal (b)                           |

## Sources

Consultées le 28 décembre 2026.

Internes : `propositions-parcours.md` (§2.3), `propositions-parcours-verification.md`, `pedagogie-principes.md`, `pedagogie-securite.md`, `musique-etude.md` (§4.1, §5, §6.6), `decisions-aurelien.md` (27, A23, 28/12), et dans ce dossier `verification.md` et `relecture-securite.md`. Parcours `content/microbit-night-light` et `content/music-first-steps`. Code : `courseSourceSchema`, `quizSourceSchema`, `circuitStopConduct`, `content-sources.test.ts`.

Externes (le détail et les autres liens sont dans `verification.md`) :

- MakeCode, référence :
  - [set volume](https://makecode.microbit.org/reference/music/set-volume) ;
  - [play tone](https://makecode.microbit.org/reference/music/play-tone) ;
  - [music](https://makecode.microbit.org/reference/music) ;
  - [set tempo](https://makecode.microbit.org/reference/music/set-tempo) ;
  - [play](https://makecode.microbit.org/reference/music/play) ;
  - [set audio pin enabled](https://makecode.microbit.org/reference/pins/set-audio-pin-enabled) ;
  - [on pin pressed](https://makecode.microbit.org/reference/input/on-pin-pressed) ;
  - [touch set mode](https://makecode.microbit.org/reference/pins/touch-set-mode) ;
  - [on logo event](https://makecode.microbit.org/reference/input/on-logo-event) ;
  - [light level](https://makecode.microbit.org/reference/input/light-level) ;
  - [Banana keyboard](https://makecode.microbit.org/projects/banana-keyboard/make) ;
  - [Light Sensor Tone control](https://makecode.microbit.org/projects/guitar/lightsensor) ;
  - chaînes de traduction de pxt-microbit (via `verification.md`).
- Fondation micro:bit :
  - [fonctions](https://microbit.org/get-started/features/overview/) et [fonctions en détail](https://microbit.org/get-started/user-guide/features-in-depth/) ;
  - [consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance/) ;
  - [Mute / control the volume](https://support.microbit.org/support/solutions/articles/19000120590-mute-the-micro-bit-control-the-volume) ;
  - projets [Guitar 1 - touch tunes](https://microbit.org/projects/make-it-code-it/guitar-1-touch-tunes/), [Make some noise](https://microbit.org/projects/make-it-code-it/make-some-noise/) et [Jukebox with volume](https://microbit.org/projects/make-it-code-it/jukebox-with-volume/).
- micro:bit, fiche technique : [edge connector](https://tech.microbit.org/hardware/edge-connector/), relue le 29 décembre 2026 pour les schémas (tableau « Pins and signals » et « Notes »).
- Oreilles et droits : mêmes sources que `content/music-first-steps/README.md` ; partition de référence de « Au clair de la lune » sur Commons (via `verification.md`).
