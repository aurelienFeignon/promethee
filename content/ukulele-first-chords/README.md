# Parcours Ukulélé ou guitare : premiers accords

Brouillon hors dépôt, version 2 du 24 décembre 2026. Il applique `corrections-v2.md` (relectures pédagogie et sécurité, vérification des faits) et les conduites de `securite-verification.md`, qui priment. Ni copié dans `content/`, ni publié. Validé contre `courseSourceSchema` avec `promethee-pn`.

Dix leçons pour qu’un enfant prenne en main un ukulélé soprano ou concert, ou une guitare classique 3/4. Il pose deux accords (do, sol7), puis un troisième (fa). Il accompagne des chansons traditionnelles, choisit la sienne, improvise sur un bourdon et donne un petit concert en famille. La dernière leçon, facultative, fait réécouter le chemin parcouru. L’adulte n’a pas besoin d’être musicien : il accorde, frappe la pulsation, chante, tient un bourdon en fredonnant, puis écoute. Il ne note pas, et Prométhée n’écoute pas le jeu.

Le parcours « Premiers pas en musique » (`music-first-steps`) est conseillé avant, sans être obligatoire. Il est cité dans le résumé du parcours. Rien ne le verrouille.

## Public

- Âge du profil apprenant visé : **10 ans**, donné dans la commande.
- `audience` retenue : `{ "minAge": 8, "maxAge": 12 }`, alignée sur `music-first-steps`. Le `maxAge` est une décision d’Aurélien, gardée en attendant.
- Lecture : phrases courtes, tutoiement, un verbe d’action par étape. Termes définis à leur première apparition : caisse, manche, tête, clés, frettes, cases, chevalet, numéros des doigts, accorder, pincer, corde à vide, pulsation, accord, frise, grille, petite barre, improviser, gamme pentatonique, bourdon, matines, trac.

## Changements de la version 2

- **10 leçons au lieu de 8.** `hold-and-tune` est coupée en `discover-and-tune` et `strum-and-rhythm`. `strings-concert` est coupée en `strings-concert` et `listen-back`, facultative.
- **Étape « Pour l’adulte, avant la séance » en tête de chaque leçon.** Elle porte la préparation, le rôle de l’adulte (niveau 1, sans compétence) et les conduites détaillées. Celles-ci sont reprises dans chaque leçon : une leçon par séance, rôle des clés, corde cassée et œil, douleur et médecin, pause, suivi d’abord. S’y ajoutent selon la leçon la voix, les oreilles, le haut-parleur, l’enregistrement et la pile bouton (leçon 1).
- **Étape « Sécurité » courte, placée avant tout accordage ou jeu**, avec la vérification de début de séance (« dis à l’adulte comment vont tes doigts »). Le bloc des doigts est complet dans les leçons 1 et 2, puis réduit à quelques lignes de rappel.
- **Accordage** : le texte imposé par la relecture figure dans chaque leçon où l’on joue, avec la conduite « corde cassée ». Premier accordage fait par l’adulte avant la séance ; l’enfant vérifie avec lui.
- **Chiffres sans source retirés** : « les premières semaines » au lieu de « 2 à 4 semaines », « jusqu’à ce que la peau soit refermée » au lieu de « 1 ou 2 jours », pause « au milieu de la leçon » sans durée, aucun plafond quotidien, « les cordes cassent rarement » retiré.
- **Musique** : lignes 3 et 4 de « Ah ! vous dirai-je, maman » en do et sol7 alternés ; un coup lent par syllabe, au plus un changement tous les 2 coups ; grille de secours pour l’adulte en leçon 5 ; « Frère Jacques », un coup sur « Frè- », le suivant sur « Jac- » ; la mineur sorti de `f-chord` (voir Doigtés) ; « apprends sol7 à l’adulte » devenu facultatif ; on recopie seulement les accords par ligne.
- **Textes** : résumé honnête d’« Alouette » (« on menace de plumer un oiseau, partie par partie »), exemple de vers vraiment inventé (« On les plante en pyjama »), « Rien n’est noté : Prométhée n’écoute pas ton jeu », « les lignes que l’adulte a chantées au début de la leçon ». En anglais : « audio keepsake », « receiving care for », « 15 (112 in Europe) ».

## Plan

| Module                   | Leçon                                              |  Durée | Rôle de l’adulte (niveau 1)                  |
| ------------------------ | -------------------------------------------------- | -----: | -------------------------------------------- |
| Prendre en main          | `discover-and-tune` : Découvrir et accorder        | 15 min | accorder avant la séance (10 min), observer  |
|                          | `strum-and-rhythm` : Gratter et inventer un rythme | 15 min | frapper la pulsation, répéter le rythme      |
|                          | `first-chord-c` : Le premier accord : do           | 15 min | chanter « Frère Jacques »                    |
| Deux accords, puis trois | `c-and-g7` : Do et sol7, deux accords              | 15 min | compter, deviner « fini » ou « suspendu »    |
|                          | `two-chord-song` : Ma chanson à deux accords       | 15 min | chanter lentement, s’arrêter où ça frotte    |
|                          | `f-chord` : Fa, le troisième accord                | 15 min | chanter, attendre les doigts                 |
| Une chanson à moi        | `drone-improvisation` : Improviser sur un bourdon  | 15 min | fredonner le do                              |
|                          | `strum-and-sing` : Gratter et chanter              | 15 min | chanter, puis frapper la pulsation           |
|                          | `strings-concert` : Concert en famille             | 15 min | public, accompagner, dire ce qu’il a observé |
|                          | `listen-back` : Réécouter le chemin (facultative)  | 10 min | retrouver les enregistrements ou un souvenir |

**Total : 145 min de séances**, plus environ 15 min de préparation (premier accordage, accordeur, relecture des chansons). Slugs : parcours `ukulele-first-chords`, modules `hold-the-instrument`, `two-then-three-chords` et `a-song-of-mine`.

Gabarit de chaque leçon : « Pour l’adulte, avant la séance » → « Sécurité : … » → accordage → activité (une seule nouveauté) → « À toi : … » (liberté) → « Montrer à l’adulte » (enregistrement facultatif) → « Raconter » → « Vérifier le résultat », qui commence par « Résultat attendu. ». `listen-back` n’a pas d’accordage, car on n’y joue pas.

## Mots lus par l’enfant

Compte par script : tous les mots des étapes, titres compris, sauf l’étape « Pour l’adulte, avant la séance » et les paragraphes qui commencent par « Pour l’adulte ». Les crochets d’accords comptent comme des mots.

| Leçon                 |  FR |  EN |
| --------------------- | --: | --: |
| `discover-and-tune`   | 488 | 463 |
| `strum-and-rhythm`    | 441 | 391 |
| `first-chord-c`       | 481 | 443 |
| `c-and-g7`            | 465 | 434 |
| `two-chord-song`      | 476 | 460 |
| `f-chord`             | 495 | 469 |
| `drone-improvisation` | 446 | 420 |
| `strum-and-sing`      | 460 | 428 |
| `strings-concert`     | 431 | 401 |
| `listen-back`         | 318 | 307 |

**Six leçons dépassent encore 450 mots en français**, de 10 à 45 mots. Une part fixe d’environ 150 mots revient à chaque leçon : l’étape « Sécurité » (environ 60), l’accordage imposé avec la corde cassée (84) et l’enregistrement (25). Pour descendre sous 450, il faudrait soit raccourcir ce texte d’accordage, ce qui demande l’accord des relecteurs, soit couper encore dans l’activité.

## Objectifs observables

1. `discover-and-tune` : nommer 5 parties de l’instrument et ses cordes dans l’ordre, s’installer, vérifier avec l’adulte que chaque corde à vide est au milieu de l’accordeur. Liberté : nommer son instrument.
2. `strum-and-rhythm` : gratter 4 × 4 coups réguliers sur les cordes à vide. Liberté : inventer et nommer un rythme de 4 temps que l’adulte répète.
3. `first-chord-c` : poser do, faire sonner chaque corde, accompagner « Frère Jacques » sur un seul accord. Liberté : fredonner sur do.
4. `c-and-g7` : poser sol7, enchaîner 4 fois « 4 coups do, 4 coups sol7 » sans s’arrêter de compter, finir sur do. Liberté : jeu « fini ou suspendu ? » ; apprendre sol7 à l’adulte, facultatif.
5. `two-chord-song` : choisir une chanson parmi trois (ou garder « Frère Jacques »), trouver à l’oreille où passer à sol7, noter la grille, accompagner les lignes chantées par l’adulte au début de la leçon. Liberté : le choix et la grille.
6. `f-chord` : poser fa, passer de do à fa, accompagner les deux premières lignes de « Ah ! vous dirai-je, maman » avec do, fa et sol7. Liberté : composer et nommer une suite de 4 accords.
7. `drone-improvisation` : jouer do, ré, mi, sol, la, faire 4 questions-réponses, improviser environ 30 s sur le bourdon et finir sur do. Liberté : l’improvisation et son titre.
8. `strum-and-sing` : choisir chanson et rythme (A : bas ×4 ; B : bas, bas-haut, bas, bas-haut), accompagner l’adulte, puis chanter ou fredonner en jouant. Liberté : inventer un couplet, sans prénom, école ni lieu.
9. `strings-concert` : écrire un programme de 2 morceaux (2 à 3 min) et le jouer devant le public choisi. Le concert est facultatif. L’adulte dit avec des mots ce qu’il a observé.
10. `listen-back` (facultative) : réécouter un enregistrement, ou écouter le souvenir de l’adulte, dire une chose qui a changé, choisir de garder ou d’effacer. Liberté : choisir la chanson suivante, à chercher à l’oreille, sans paroles ni grilles hébergées.

## Doigtés

Accordage du ukulélé soprano ou concert : sol, do, mi, la (G4, C4, E4, A4 ; la corde de sol, « rentrante », sonne plus aigu que celle de do). Guitare classique : mi, la, ré, sol, si, mi. Les accords simplifiés de la guitare se jouent sur les 3 cordes les plus fines (sol, si, mi aigu), grattées au pouce.

| Accord    | Ukulélé (corde : case, doigt)                                                  | Notes        | Guitare simplifiée (3 cordes fines)                                    | Notes     |
| --------- | ------------------------------------------------------------------------------ | ------------ | ---------------------------------------------------------------------- | --------- |
| Do        | la : case 3, annulaire ; sol, do, mi à vide                                    | sol do mi do | si : case 1, index ; sol et mi aigu à vide                             | sol do mi |
| Sol7      | mi : case 1, index ; do : case 2, majeur ; la : case 2, annulaire ; sol à vide | sol ré fa si | mi aigu : case 1, index ; sol et si à vide                             | sol si fa |
| Fa        | mi : case 1, index ; sol : case 2, majeur ; do et la à vide                    | la do fa la  | si et mi aigu : case 1, petite barre de l’index ; sol : case 2, majeur | la do fa  |
| La mineur | sol : case 2, majeur ; do, mi, la à vide                                       | la do mi la  | sol : case 2, majeur ; si : case 1, index ; mi aigu à vide             | la do mi  |

Chaque doigté est contrôlé par calcul (corde à vide + demi-tons de la case). Le sol7 0-2-1-2 est confirmé par le coordinateur. **La mineur n’est plus dans le parcours** : il reste ici, « pour aller plus loin », avec la suite « do, la mineur, fa, sol7 », à proposer plus tard (`--revise-from`) ou dans un parcours suivant.

Note de départ des chansons : le do du milieu (C4), joué par la corde de do à vide du ukulélé ou par la corde de si en case 1 de la guitare. L’adulte le fredonne avant de chanter.

Pentatonique de do : au ukulélé, les 4 cordes à vide plus ré (corde de do, case 2) ; à la guitare, toutes les cordes à vide sauf si, plus do (corde de si, case 1).

« Ah ! vous dirai-je, maman », un coup par syllabe, changement au plus tous les 2 coups (mélodie en do : do do sol sol la la sol / fa fa mi mi ré ré do / sol sol fa fa mi mi ré ×2) :

- lignes 1 et 5 : do (4 coups), fa (2), do (1) ;
- lignes 2 et 6 : fa (2), do (2), sol7 (2), do (1) ;
- lignes 3 et 4 : do (2), sol7 (2), do (2), sol7 (1), selon la proposition du relecteur.

Grille de secours des chansons à deux accords (adulte, leçon 5), **à valider par un musicien** :

- « [do] Alouette, gentille a-[sol7] louette, [do] alouette, je te [sol7] plume-[do] rai. »
- « Sur le [do] pont d’A-[sol7] vignon, l’on y [do] danse, l’on y [sol7] danse, sur le [do] pont d’A-[sol7] vignon, l’on y danse tout en [do] rond. »
- « [do] Savez-vous planter les choux à la [sol7] mode, à la [do] mode, savez-vous planter les choux à la [sol7] mode de chez [do] nous ? »

## Matériel

- Un ukulélé soprano ou concert, ou une guitare classique 3/4 à cordes nylon, prêté, loué ou acheté. Pas de marque recommandée.
- Un accordeur : application gratuite sur le téléphone de l’adulte, ou accordeur à pince. **Un accordeur à pince contient souvent une pile bouton** (par exemple une CR2032, 20 mm) : hors de portée des plus petits, pile changée par l’adulte hors de leur vue, une pile usée reste dangereuse. Pile avalée, même en cas de doute : 15 (ou 112) immédiatement, rien à boire ni à manger, ne pas faire vomir, garder l’emballage.
- Une chaise sans accoudoirs, le carnet de musique, un crayon.
- Facultatif : une application de métronome (60) ou de piano pour le bourdon, sur le haut-parleur, pas fort, sans casque ; l’application de mémos vocaux du téléphone de l’adulte.
- Leçons chantées : une gourde ou une bouteille d’eau fermée, loin du téléphone.

## Sécurité

Chaque leçon a une étape enfant dont le titre commence par « Sécurité », placée avant l’accordage et le jeu, et une étape « Pour l’adulte, avant la séance » avec les conduites détaillées. Le texte n’emploie ni « sûr », ni « sans danger », ni « vite ». Quand les relecteurs divergeaient, j’ai gardé la consigne la plus prudente.

- **Doigts.** Sensibilité normale « les premières semaines ». On appuie juste assez. Une douleur vive arrête la séance pour aujourd’hui. Une peau fendue ou une cloque : on ne joue plus avec ce doigt jusqu’à ce que la peau soit refermée. Médecin si la douleur revient à chaque séance, ou si un doigt, la main ou le poignet restent douloureux, gonflés ou engourdis. Fa : « si ta main tire, ou au bout de 5 minutes sur fa, arrête fa pour aujourd’hui et joue ta chanson à deux accords ».
- **Posture et effort.** Bord de chaise, pieds au sol, épaules basses, pouce derrière le manche sans serrer, poignet presque droit : « une bonne posture aide à ne pas avoir mal ». Mal au poignet, au bras, au cou ou au dos : on pose l’instrument, on le dit, on s’arrête. Pause des mains au milieu de la leçon, rappelée par l’adulte : c’est un rythme de leçon, pas un seuil médical. Une leçon par séance, sans en enchaîner deux ; aucun plafond quotidien chiffré.
- **Accordage et corde cassée.** Dans tout le parcours, c’est l’adulte qui tourne les clés : il suit la corde jusqu’à sa clé, tourne d’un petit quart de tour à la fois, jamais plus d’un tour sans regarder l’accordeur, s’arrête et vérifie si la note ne se rapproche pas, et lit lui-même l’accordeur (ou pose le téléphone sur la table). L’enfant pince la corde, visage et yeux loin du chevalet et des cordes. Corde cassée, côté enfant : poser l’instrument, le dire, ne pas changer la corde ; visage ou œil touché : ne pas frotter, le dire tout de suite. Côté adulte : ne pas frotter ni appuyer, compresse propre et fraîche sans appuyer, médecin dans la journée même après un coup léger ; 15 (ou 112) si l’œil saigne ou semble coupé, vision floue ou double, forte douleur ou nausées. Si l’œil a été touché, on ne rejoue pas aujourd’hui, même sans douleur. Avant de rejouer : corde changée, instrument réaccordé, plus de douleur ; sinon, on s’arrête pour aujourd’hui.
- **Oreilles.** Réécoute au haut-parleur à volume moyen. Casque à la moitié du volume au plus : c’est une **règle de la maison, plus stricte que les 60 % de l’OMS**, complétée par le limiteur de volume du téléphone. Bloc enfant complet dans `listen-back`, repris de `music-first-steps` : test du casque à bout de bras, son qui fait mal → casque enlevé, pause, le dire ; sifflement après la pause → plus de casque aujourd’hui. Adulte : médecin le jour même si l’enfant entend moins bien, a des vertiges ou mal à la tête ; médecin si ça siffle encore le lendemain ; suivi ORL d’abord. Ukulélé, guitare classique et voix sont des instruments **modérés (niveau non mesuré)**.
- **Voix.** « Ne chante pas si ta voix est enrouée : joue sans chanter » dans chaque leçon chantée ; voix légère ; pendant la mue, chanter plus bas ; eau en début de séance. Adulte : médecin si la voix reste enrouée plus de deux semaines sans rhume ; 15 (ou 112) si l’enfant a du mal à respirer ; suivi d’abord.
- **Concert.** Pas de film. Grands-parents par appel audio lancé par l’adulte ; vidéo seulement si l’adulte le décide, sans capture d’écran. Souvenir sonore seulement si l’enfant est d’accord, dans la famille. Trac normal ; « si quelque chose fait mal, on s’arrête là ».
- **Arrêt.** « S’arrêter n’est pas un échec » figure dans les étapes de sécurité.

## Vie privée et absence de notation

- Côté enfant, chaque étape « Montrer à l’adulte » : enregistrement facultatif, son seul, ni prénom, ni école, ni lieu, « Prométhée ne reçoit pas l’enregistrement ».
- Côté adulte, dans l’étape d’avant la séance : vérifier la synchronisation cloud, garder seulement si l’enfant est d’accord, sur le téléphone de l’adulte, ne l’envoyer à personne, vérifier le nom du fichier (certaines applications y mettent le lieu). Dans `listen-back`, si on efface, on vide aussi le dossier des enregistrements supprimés récemment.
- Couplet inventé : sans prénom, école ni lieu ; il reste dans la famille.
- Prométhée n’écoute pas le jeu. Pas de points, de séries, de compte à rebours ni de comparaison. Le public dit une chose qu’il a aimée, l’adulte décrit ce qu’il a observé.

## Chansons et droits

Seuls des airs et des paroles traditionnels, d’auteur inconnu, dont les plus anciennes sources imprimées datent du XVIIIe ou du XIXe siècle. CPI : protection jusqu’à la fin de la 70e année après la mort de l’auteur (L123-1, L123-2) ; pour une œuvre anonyme, 70 ans après la publication (L123-3). **Aucune grille, transcription ni arrangement n’est copié** : les accords de « Ah ! vous dirai-je, maman » et la grille de secours sont placés par nous ; l’enfant trouve sa grille à l’oreille.

| Chanson                      | Où                                                    | Preuve de domaine public                                                                                                                                                                                |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frère Jacques                | `first-chord-c` (paroles complètes), `strum-and-sing` | Air traditionnel, plus ancienne trace vers 1775-1785, paroles et musique publiées ensemble en 1860 et 1869 (sources de `music-first-steps`).                                                            |
| Alouette                     | `two-chord-song` (deux vers)                          | Traditionnel, auteur inconnu. Publiée à Montréal en 1879, _A Pocket Song Book for the Use of Students and Graduates of McGill College_ (Wikipédia en).                                                  |
| Sur le pont d’Avignon        | `two-chord-song` (deux vers)                          | Auteur et origine inconnus (Wikipédia fr). Air noté par Weckerlin en 1870 (Wikipédia en). Popularisé en 1853 par l’opéra-comique d’Adolphe Adam _Le Sourd ou l’Auberge pleine_ ; Adam est mort en 1856. |
| Savez-vous planter les choux | `two-chord-song` (deux vers), exemple de couplet      | Traditionnel, auteur inconnu. Attestée chez Weckerlin en 1870, p. 90 (référence fournie par la vérification des faits).                                                                                 |
| Ah ! vous dirai-je, maman    | `f-chord` (six vers), `strum-and-sing`                | Air anonyme vers 1740, publié en 1761 ; poème anonyme de 1774. La version enfantine (« Papa veut que je raisonne ») est une parodie anonyme non datée par la source (Wikipédia en).                     |

Écartées : « Il était un petit navire » (cannibalisme, version de 1852 arrangée), « Au clair de la lune » (grille incertaine avec do et sol7 seuls), « Joyeux anniversaire » et les pièges de l’étude. L’exemple « On les plante en pyjama » est de nous. En anglais, les chansons restent en français avec une phrase de sens ; La mention de l’air de « Twinkle, Twinkle, Little Star » a été retirée des deux langues pour tenir la longueur : à remettre si on le juge utile.

## À confirmer

Par un musicien :

1. La grille de secours des trois chansons à deux accords (leçon 5).
2. Le placement des accords de « Ah ! vous dirai-je, maman », dont les lignes 3 et 4 en do et sol7 alternés.
3. Les formes simplifiées de guitare : le grattage au pouce des 3 cordes fines sans toucher les autres, le « petit fa » en petite barre sur une 3/4 à 10 ans, le coup montant avec l’index.
4. La note de départ des chansons (do du milieu), et le départ sur la tonique d’« Alouette » et de « Sur le pont d’Avignon ».
5. La position de la guitare (cuisse libre, sans position classique imposée).

Par Aurélien :

6. Les seuils et conduites de santé (ADR 0003) : « moitié du volume » (règle maison), deux semaines d’enrouement, médecin le jour même pour les oreilles, conduite œil, pile bouton, fa arrêté au bout de 5 min.
7. Le slug `ukulele-first-chords` (l’étude proposait `strings-first-chords`) et le `maxAge: 12`.
8. Les six leçons au-dessus de 450 mots en français (voir « Mots lus par l’enfant »).
9. Les deux instruments dans un même texte, faute de facette d’équipement.
10. Une seule chanson au niveau trois accords.
11. Le cas des gauchers, seulement signalé à l’adulte.

À chronométrer : la durée réelle, surtout `discover-and-tune`, `first-chord-c` et `f-chord`.

## Publication

Brouillon seulement. Pour publier : copier dans `content/ukulele-first-chords/`, faire passer `content-sources.test.ts`, faire relire par `pedagogy-reviewer`. La publication avec `pnpm content:publish` reste une décision d’Aurélien. C’est un nouveau parcours : ni `--extend` ni `--revise-from`. Pas de `publishedAt`.

Contrôles de cette version :

- `courseSourceSchema.safeParse` exécuté avec `promethee-pn` et `tsx`, sur une copie temporaire supprimée ensuite : **succès** (10 leçons, `audience` 8-12).
- Script Python : parité des étapes FR/EN, longueurs (consigne la plus longue : 3 071 caractères, l’étape adulte de `two-chord-song`), slugs, 15 min au plus, première étape « Pour l’adulte, avant la séance », étape « Sécurité » avant l’accordage, dernière étape « Résultat attendu. » / « Expected result. », mots et chiffres interdits.

## Sources

Consultées le 24 décembre 2026.

- Études internes : `musique-etude.md` (§2, §3.3, §3.4, §4, §5, §6.1, §6.3, §6.5, §6.6), `pedagogie-principes.md`, `corrections-v2.md`, `securite-verification.md`, le parcours modèle `content/music-first-steps/`.
- Accordage : Wikipédia (en), [Ukulele](https://en.wikipedia.org/wiki/Ukulele) et [Guitar tunings](https://en.wikipedia.org/wiki/Guitar_tunings). Doigtés : formes standard contrôlées par calcul des notes ; aucune documentation officielle de diagrammes trouvée en ligne.
- Santé, d’après `securite-verification.md` (lu le 24 décembre 2026 sauf mention) :
  - OMS, [Safe listening](https://www.who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening) (volume sous 60 %) ; UIT-T [H.870 (03/2022), résumé](https://www.itu.int/dms_pubrec/itu-t/rec/h/T-REC-H.870-202203-I!!SUM-HTM-E.htm) ;
  - sante.fr, [Acouphènes](https://www.sante.fr/acouphenes-et-bourdonnements-doreille) (consulter dans la journée ou dans les jours qui viennent) ;
  - HAS, [Pile bouton](https://www.has-sante.fr/jcms/p_3316737/fr/que-faire-quand-un-enfant-a-ingere-une-pile-bouton) ; Ministère de la Santé, [Piles bouton](https://sante.gouv.fr/piles-bouton-prevention-des-risques-dingestion-par-les-jeunes-enfants) ; CR2032 des accordeurs à pince : fiches commerciales (via extrait) ;
  - MedlinePlus, [Eye emergencies](https://medlineplus.gov/ency/article/000054.htm) ; MSD grand public, [Lésions oculaires](https://www.msdmanuals.com/fr/accueil/l%C3%A9sions-et-intoxications/l%C3%A9sions-oculaires/pr%C3%A9sentation-des-l%C3%A9sions-oculaires) ; AAO et ameli (403, via extrait) ;
  - AAFP, [synthèse AAO-HNS 2018 sur la dysphonie](https://www.aafp.org/pubs/afp/issues/2018/1115/p606.html) ; Revue du Praticien (via extrait : dysphonie de l’enfant de plus de 15 jours → examen ORL) ;
  - North Yorkshire Music Service, [Practice makes perfect](https://www.northyorks.gov.uk/education-and-learning/school-music-service/music-lessons-and-instrument-hire/north-yorkshire-county-music-service-practice-makes-perfect) (séances courtes) ; Healthline, [Guitar fingers](https://www.healthline.com/health/guitar-fingers) (grand public, peau refermée avant de rejouer).
- Chansons : Wikipédia (en), [Alouette](<https://en.wikipedia.org/wiki/Alouette_(song)>), [Sur le Pont d’Avignon](https://en.wikipedia.org/wiki/Sur_le_Pont_d%27Avignon), [Ah! vous dirai-je, maman](https://en.wikipedia.org/wiki/Ah!_vous_dirai-je,_maman) ; Wikipédia (fr), [Sur le pont d’Avignon](https://fr.wikipedia.org/wiki/Sur_le_pont_d%27Avignon), [Savez-vous planter les choux](https://fr.wikipedia.org/wiki/Savez-vous_planter_les_choux), [Il était un petit navire](https://fr.wikipedia.org/wiki/Il_%C3%A9tait_un_petit_navire) ; Weckerlin 1870, p. 90 (via la vérification des faits, non relu ici).
- Droits : CPI, articles L123-1, L123-2 et L123-3.
