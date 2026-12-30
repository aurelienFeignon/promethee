# Parcours Mon coffre secret à code

**Statut : non publié.** Relu par `pedagogy-reviewer` et `safety-reviewer` (deux tours chacun) et vérifié par `fact-checker` ; publication autorisée par Aurélien le 30/12/2026 une fois les revues passées. Slug `secret-code-box`, 14 leçons et 14 quiz dans `quizzes/`. Aucun matériel n’a encore été acheté ni essayé, et le programme n’a tourné ni dans le simulateur ni sur une carte (voir « À vérifier en séance réelle »). La publication reste la décision d’Aurélien.

Quatorze leçons de 15 à 20 minutes, soit 4 h 35 au total, hors impressions. L’enfant fabrique un coffre à secrets qui s’ouvre avec un code entré sur la micro:bit V2 : boutons A et B, puis deux gestes s’il le veut. Un micro-servo, alimenté par la carte Kitronik Simple Servo Control Board et ses 3 piles AA, pousse un pêne qui libère le couvercle. L’enfant passe par un prototype en carton, programme son code dans MakeCode, puis dessine dans FreeCAD son pêne et sa façade. L’adulte dessine et imprime la boîte, le couvercle, la gâche et le capot. C’est un jouet de programmation, pas un coffre-fort : l’adulte l’ouvre toujours sans le code, sans piles et sans rien casser.

## Public

- Âge du profil apprenant visé : 10 ans, d’après les décisions d’Aurélien. Cette valeur est à confirmer avec le champ `age` de `GET /api/v1/me` pour le compte visé, avant publication.
- `audience` : `{ "minAge": 11 }`, sans `maxAge`. **Cette audience ne contient pas l’âge du profil** : à 10 ans, l’enfant voit ce parcours annoncé « Dès 11 ans ». L’option la plus prudente a été retenue. Kitronik indique 8 ans et plus pour la carte. Ce parcours vise 11 ans et plus, à cause du moteur qui pince et de la boîte qui se ferme sur un objet. Voir la décision 8.
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Chaque terme est défini à sa première apparition : loquet, pêne, gâche, tunnel, trajet du pêne (la course), servo, palonnier, pignons, ergot, carte servo, voyant, extension, variable, texte, saisie, concaténation, état, jeu, fente (la lumière), façade, fenêtre cotée.

## Prérequis conseillés, sans blocage

Le modèle de contenu n’a pas de champ de prérequis : ils sont écrits dans le résumé du parcours et rappelés dans les leçons.

| Prérequis                                                                        | Leçon ou parcours                                   | Sert à                 |
| -------------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------- |
| MakeCode, envoi à la carte, piles, « si … sinon »                                | `microbit-night-light` jusqu’à `if-dark-then-light` | Leçons 3 à 8, 13 et 14 |
| Logo tactile (« sur le logo appuyé »)                                            | `microbit-instrument` › `one-note-per-button`       | Leçon 6                |
| Esquisse contrainte, protrusion, cavité, cote par coordonnées, congé, export STL | `freecad` jusqu’à `plan-plate`                      | Leçons 9 et 11         |
| Pied à coulisse, éprouvette, jeu                                                 | `custom-object` jusqu’à `measure-test-piece`        | Leçons 1, 9, 10 et 12  |
| Adulte opérateur, enfant copilote, fiche d’urgence                               | `my-first-print`                                    | Leçons 1, 9 et 11      |

Les extensions et les variables ne s’apprennent que dans `microbit-robot` (`robot-extension`, `stop-button`), un parcours pour 11 ans et plus. Ici, elles comptent donc comme des nouveautés : l’extension à la leçon 4, les variables à la leçon 5.

## Plan

| Module                                         | Leçon                                                               |  Durée | Nouveauté                                                                | Tension                                | Objectif observable (« Résultat attendu. »)                                                                                                                        | Choix de l’enfant                                            | Mots (tout / enfant) |
| ---------------------------------------------- | ------------------------------------------------------------------- | -----: | ------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | -------------------: |
| `imagine-my-box` Imaginer mon coffre           | 1. `meet-the-secret-box` Découvrir mon coffre et signer son contrat | 20 min | Le contrat du coffre et l’ouverture de secours                           | Aucune : piles dans l’emballage        | Pièces nommées et mesurées dans le carnet ; contrat imprimé, signé par l’adulte et l’enfant                                                                        | Nom du coffre, idée de contenu                               |           1819 / 729 |
|                                                | 2. `cardboard-prototype` Mon coffre en carton                       | 20 min | Le loquet : pêne, tunnel, gâche                                          | Aucune : servo rangé                   | Pêne en carton qui tient le couvercle ; course d’environ 9 mm et dessin notés ; couvercle libéré sans les attaches                                                 | Côté du pêne, face de la carte (avant de construire)         |            817 / 622 |
| `move-the-bolt` Faire bouger le pêne           | 3. `power-the-servo-board` Brancher la carte servo                  | 20 min | La carte servo, seule source de 3 piles AA                               | Piles (et USB, micro:bit seule)        | Icône affichée sur piles, sans câble ; tout s’éteint sur OFF                                                                                                       | Icône ou dessin, place de rangement                          |           1067 / 826 |
|                                                | 4. `move-the-servo` Faire tourner le servo                          | 20 min | L’extension ; un angle, une pause de 700 ms, « stop servo »              | Piles (et USB, micro:bit seule)        | Le palonnier va d’un angle à l’autre et s’arrête ; trou choisi et angle ouvert (60 ou 120) notés                                                                   | Le trou de l’ergot (à environ 9 mm de l’axe), l’angle ouvert |            948 / 847 |
| `program-my-code` Programmer mon code          | 5. `my-code-as-text` Mon code secret en texte                       | 20 min | Les variables et le texte : « concaténation », un point qui avance       | USB seulement, micro:bit seule         | À chaque appui, le point avance d’une case, sans montrer la lettre                                                                                                 | **Le code** (4 ou 5 appuis A ou B)                           |            723 / 619 |
|                                                | 6. `check-my-code` Le logo vérifie mon code                         | 15 min | La comparaison de textes, « si … sinon »                                 | USB seulement, micro:bit seule         | Coche pour le bon code ; croix pendant 1 s sinon, puis l’icône                                                                                                     | —                                                            |            482 / 398 |
|                                                | 7. `open-with-my-code` Mon code ouvre le pêne                       | 20 min | L’état (`ferme`, `erreur`, `ouvert`), le redémarrage fermé, et A+B       | Piles (et USB, micro:bit seule)        | Servo posé sur la table : code → angle ouvert, A+B → angle fermé, faux code → croix 1 s sans mouvement                                                             | —                                                            |            985 / 900 |
|                                                | 8. `bolt-in-the-prototype` Mon code ouvre le prototype              | 20 min | L’ergot qui relie le servo au pêne                                       | Piles (et USB, micro:bit seule)        | Couvercle fermé, A+B pousse le pêne et le couvercle tient ; faux code : rien ne bloque ; bon code : ouverture                                                      | Angles finaux                                                |            834 / 673 |
| `draw-and-build` Dessiner et monter mon coffre | 9. `draw-the-bolt` Dessiner mon pêne                                | 20 min | Le jeu d’une pièce qui coulisse (0,3 mm par côté)                        | Aucune (imprimante : adulte)           | `pene.stl` : 35 × 6 × 4 mm, fente de 2,4 × 4 mm ; prédiction notée ; impression lancée par l’adulte                                                                | Prédiction, couleur                                          |           1185 / 710 |
|                                                | 10. `measure-my-front` Mesurer ma façade                            | 20 min | Une fenêtre calculée d’après ses propres mesures                         | Aucune : carte sans piles, sur papier  | Plaque, fenêtre (+ 1 mm de jeu, 3 mm de bord) et encoches de l’interrupteur et du voyant notées                                                                    | **La décoration** (couleur, congé ; motifs en autocollants)  |            739 / 578 |
|                                                | 11. `draw-my-front` Dessiner ma façade                              | 20 min | Reporter ses calculs dans FreeCAD                                        | Aucune (imprimante : adulte)           | `facade.stl` : plaque de 3 mm, fenêtre, deux encoches, deux trous ; ronds dorés couverts ; interrupteur et voyant hors de la plaque                                | —                                                            |            738 / 604 |
|                                                | 12. `assemble-and-rescue` Monter mon coffre et essayer le secours   | 20 min | L’ouverture de secours, essayée avant tout rangement                     | Aucune : piles retirées toute la leçon | Secours en moins d’une minute par les 2 vis ; servo, ergot, capot, gâche, façade et étiquette en place ; interrupteur manœuvrable du bout du doigt, voyant visible | Place du coffre                                              |           1053 / 622 |
| `finish-my-box` Finir mon coffre               | 13. `close-my-box` Je ferme mon coffre                              | 20 min | L’essai du coffre fini                                                   | Piles                                  | **Pêne qui tient seul, servo arrêté, couvercle tiré franchement** ; secours refait en configuration finale ; contenu validé par l’adulte                           | Contenu du coffre                                            |            900 / 802 |
|                                                | 14. `my-gestures` Mes gestes (défi si tu veux)                      | 20 min | Les gestes comme symboles (« incliner à gauche », « incliner à droite ») | Piles (et USB, micro:bit seule)        | 16 et 256 codes comptés ; code avec ou sans gestes qui ouvre le coffre                                                                                             | Code avec ou sans gestes                                     |            889 / 810 |

Chaque leçon a une étape « Sécurité : … » avant le geste concerné, au moins une étape « À toi de choisir » et une dernière consigne « Résultat attendu. », suivie d’un « Raconte » facultatif. Les étapes « Pour l’adulte, avant la séance » ne comptent pas dans la durée : il y en a deux dans la leçon 1, et une dans les leçons 2, 3, 8, 9, 10 et 12.

Les mots sont comptés sur le texte français, blocs de code compris. Le premier nombre compte tout, titres et notes adultes compris. Le second exclut les étapes et les paragraphes « Pour l’adulte ». Dans les leçons sous tension, le second nombre comprend le bloc de sécurité commun (servo bloqué, doigt pris, USB, mains, conduite d’arrêt), d’environ 300 mots, que l’enfant relit à chaque séance.

Entre les leçons 2 et 9, l’adulte dessine la boîte aux cotes mesurées, la dépose dans la Bibliothèque, puis imprime l’éprouvette, le couvercle et la boîte en temps masqué. Comptez environ 4 h à 5 h 30 d’impression au total : c’est une estimation, à remplacer par la durée du trancheur.

Plusieurs leçons restent denses (4, 5, 7, 11 et 12, estimées entre 22 et 28 minutes par lecture) : leur durée réelle est à mesurer en séance (point 17). La leçon 7 a grossi avec le redémarrage fermé et le découpage du bloc du logo en quatre gestes.

La leçon 14 est un défi : son objectif dit « défi si tu veux ». Le schéma n’a pas de leçon facultative, c’est donc une vraie leçon, sous tension, avec son cadre de sécurité complet. Le coffre est fini à la leçon 13 et marche avec A et B.

## Programme de référence

Voici la version FR de la leçon 7, en JavaScript MakeCode. L’enfant l’écrit en blocs. Dans les leçons, l’emboîtement des blocs est noté par des points `·`, avec la phrase « Les points montrent seulement qu’un bloc est rangé dans un autre : ils ne se tapent jamais ».

La version EN traduit les identifiants et les textes : `entry`, `state`, `"closed"`, `"error"`, `"open"`, et les gestes `L` et `R` au lieu de `G` et `D`. Les comparaisons de textes utilisent le bloc « "" = "" » de Logique (`logic_compare_strings`). À chaque allumage, le programme repart de « au démarrage » avec `etat = "ferme"` : il faut entrer le code avant A+B (leçons 7, 8 et 13).

```ts
let code = 'ABBA' // choisi par l’enfant, 4 ou 5 symboles
let saisie = ''
let etat = 'ferme'
basic.showIcon(IconNames.Heart) // l’icône ou le dessin de l’enfant ; aucun ordre au servo

input.onButtonPressed(Button.A, function () {
  if (etat == 'ferme') {
    basic.clearScreen()
    led.plot(saisie.length, 2)
    saisie = saisie + 'A'
  }
})
// Button.B : identique avec "B" ; leçon 14 : onGesture(TiltLeft) "G" et onGesture(TiltRight) "D"

input.onLogoEvent(TouchButtonEvent.Pressed, function () {
  if (etat == 'ferme') {
    if (saisie == code) {
      etat = 'ouvert'
      saisie = ''
      basic.showIcon(IconNames.Yes)
      kitronik_simple_servo.setServoAngle(
        kitronik_simple_servo.ServoChoice.servo1,
        60,
      ) // angle ouvert
      basic.pause(700)
      kitronik_simple_servo.servoStop(kitronik_simple_servo.ServoChoice.servo1)
    } else {
      etat = 'erreur'
      saisie = ''
      basic.showIcon(IconNames.No)
      basic.pause(1000)
      etat = 'ferme'
      basic.showIcon(IconNames.Heart)
    }
  }
})

input.onButtonPressed(Button.AB, function () {
  if (etat == 'ouvert') {
    kitronik_simple_servo.setServoAngle(
      kitronik_simple_servo.ServoChoice.servo1,
      120,
    ) // angle fermé
    basic.pause(700)
    kitronik_simple_servo.servoStop(kitronik_simple_servo.ServoChoice.servo1)
    etat = 'ferme'
    basic.showIcon(IconNames.Heart)
  }
})
```

Écarts avec le programme de l’étude, pour garder une nouveauté par leçon :

- Il n’y a plus de `Math.min`. Un seul point s’allume, en x = longueur de la saisie avant l’appui : il avance d’une case par appui. Cinq cases tiennent sur la ligne (x de 0 à 4), et le code a 4 ou 5 symboles. Le « si saisie = "" » et le « − 1 » disparaissent.
- Il n’y a plus de test `saisie != ""` sur le logo. Toucher le logo sans saisie montre la croix 1 s, sans autre effet. Le bloc « et » n’apparaît donc jamais.
- L’icône « fermé » est celle que l’enfant a choisie ou dessinée à la leçon 3 (l’étude prévoyait un carré). « effacer l’écran » à chaque appui efface l’icône et le point précédent.
- Les blocs servo de la leçon 4 (A et B) sont supprimés à la leçon 5, car MakeCode n’accepte qu’un gestionnaire par bouton.

Libellés vérifiés le 30/12/2026 dans les traductions françaises approuvées de MakeCode (`core-strings.json` et `strings.json`) :

- « concaténation », et « longeur de » : c’est une coquille de MakeCode, signalée à l’enfant comme pouvant être corrigée ;
- « incliner à gauche », « incliner à droite », « secouer », « lorsque » + geste ;
- « sur le logo » + « appuyé » ;
- « allumer x … y … », « effacer l’écran », « montrer l’icône » (« oui », « non ») et « montrer LEDs » ;
- « pause (ms) », « définir … à … », « Créer une variable... », « lorsque le bouton … est pressé », « A + B » ;
- les catégories Base, Entrée, LED, Maths, Texte, Logique, Variables et Extensions.

Le bloc « "" = "" » de Logique figure dans `pxt/webapp/src/blocksSnippets.ts` (`logic_compare_strings`), juste après « 0 = 0 ».

Blocs Kitronik relus dans `main.ts` de l’extension `pxt-kitronik-simple-servo` (v0.0.7) :

- la catégorie « Servo » ;
- les blocs « set servo %servoSelection angle to %degrees degrees » et « stop servo %servoSelection » ;
- le servo 1 sur P8 ;
- aucune impulsion au chargement de l’extension ;
- seule la locale `nl` existe.

Une autre extension, `pxt-kitronik-servo-lite`, pilote une autre carte (Servo:Lite) : les leçons disent de ne pas la prendre.

## Matériel et coût

| Article                                                                                                             | Prix relevé                                                                                                   | Remarque                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kitronik Simple Servo Control Board, réf. 5673                                                                      | 11,63 € TTC (9,69 € HT) chez DigiKey France, « Actif », 15 en stock, le 30/12/2026 ; 9,84 £ TTC chez Kitronik | Boîtier de 3 piles AA sous la carte, interrupteur sur le bord gauche, voyant en haut, 3 prises servo (servo 1 = P8), 6 pastilles en bas. L’ancien prix Gotronic n’est plus valable |
| Variante : pack Kitronik 5673 + servo 180°                                                                          | 11,60 £ HT chez Kitronik                                                                                      | Port et douane depuis le Royaume-Uni non vérifiés                                                                                                                                  |
| Micro-servo 180° à pignons plastique, SG90 ou FS90                                                                  | environ 5 € (Kitronik 2565 : 3,40 £ HT ; Feetech FT90B : 4,95 € TTC chez Gotronic, page non relue)            | Cotes et trous du palonnier à mesurer à réception                                                                                                                                  |
| 3 piles AA alcalines neuves de la même sorte et de la même marque, plus 3 de rechange                               | 3 à 5 € (non relevé)                                                                                          | Seule source d’énergie                                                                                                                                                             |
| 2 vis M3 et 2 écrous (gâche), vis de la façade selon le berceau                                                     | quelques euros (non relevé)                                                                                   | Décision 5                                                                                                                                                                         |
| PLA                                                                                                                 | environ 100 g pour l’ensemble (estimation)                                                                    | Boîte, couvercle, gâche, capot, éprouvette, pêne, façade                                                                                                                           |
| Carton, 2 attaches parisiennes, ciseaux à bouts ronds, ruban adhésif ou pâte adhésive, bols fermés, petit tournevis | existants                                                                                                     | Prototype et montage                                                                                                                                                               |

Déjà dans l’atelier : micro:bit V2 et câble USB (veilleuse), pied à coulisse (`custom-object`), Centauri Carbon 2, ordinateur avec Chrome ou Edge, imprimante pour le contrat. Remplaçant si la 5673 manque : Kitronik 5693 (21,50 € TTC chez Gotronic, 15,65 £ HT chez Kitronik, 11 ans et plus), voir la décision 1.

Total : environ 17 € d’électronique, plus le port DigiKey et les piles, soit environ 20 à 25 €. C’est une estimation : le seuil de port gratuit n’est pas vérifié.

## Rôles

| Geste                                      | Enfant                                                                                    | Adulte                                                                                                                                                                                     |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Contrat                                    | Le lit, le colle dans son carnet, le signe                                                | L’imprime avant la séance, le signe                                                                                                                                                        |
| Prototype en carton                        | Mesure, découpe aux ciseaux à bouts ronds, assemble au ruban adhésif                      | Cutter s’il le faut, perçage et pose des attaches par-dessous ; pas de colle chaude                                                                                                        |
| Boîte, couvercle, gâche, capot, éprouvette | Copilote du tranchage ; ne visse pas la gâche (l’adulte la visse avant la leçon 12)       | Dessine aux cotes mesurées (interrupteur accessible, voyant visible, dessous de la carte fermé), dépose les STL, lance et retire les impressions sous 45 °C / 40 °C, ébavure avec lunettes |
| Pêne et façade                             | Mesure, calcule et dessine seul dans FreeCAD, tranche en copilote                         | Donne la position de la fente et des trous, vérifie les cotes et les encoches, lance, retire la pièce                                                                                      |
| Piles, micro:bit, prise du servo           | Les pose interrupteur sur OFF                                                             | À côté la première fois ; vérifie avant le premier ON ; change les 3 piles ensemble                                                                                                        |
| Programmation                              | Seul, micro:bit sortie de la carte servo                                                  | À portée de voix ; ne laisse pas la micro:bit branchée en USB sans surveillance ; regarde le premier mouvement du servo                                                                    |
| Ergot                                      | —                                                                                         | Le coupe (pince, lunettes), agrandit le trou du palonnier s’il le faut (palonnier retiré, étau, lunettes), l’enfonce                                                                       |
| Ouverture de secours                       | La connaît, l’essaie avec l’adulte (leçons 2, 12 et 13) ; ne met jamais rien dans le trou | Garde le tournevis ; étiquette sous la boîte, sans le code ; seul à utiliser le trou, OFF et piles retirées                                                                                |
| Contenu du coffre                          | Propose, relit le contrat                                                                 | Valide d’après le contrat                                                                                                                                                                  |
| Incident                                   | Conduite d’arrêt                                                                          | Note adulte de la leçon 1, fiche d’urgence, liste de reprise                                                                                                                               |

## Sécurité

- **Conduite d’arrêt**, mot pour mot comme `circuitStopConduct` (FR et EN), dans les huit leçons sous tension : `power-the-servo-board`, `move-the-servo`, `my-code-as-text`, `check-my-code`, `open-with-my-code`, `bolt-in-the-prototype`, `close-my-box` et `my-gestures`. Les leçons 5 et 6 (micro:bit seule en USB) la portent dans leur étape « Sécurité : la carte branchée ».
- **Liste exacte des leçons sans tension, pour `conductExcept`** : `meet-the-secret-box`, `cardboard-prototype`, `draw-the-bolt`, `measure-my-front`, `draw-my-front` et `assemble-and-rescue`. Elles gardent leur étape « Sécurité » et leur « Résultat attendu. », et ne contiennent pas la conduite. Ligne à ajouter au bloc « workshop courses safety frame » de `content-sources.test.ts` au moment du versement : `folder: 'secret-code-box'`, `firstLesson: 'meet-the-secret-box'`, `maxMinutes: 20`, `minAge: 11`, `conductExcept` avec ces six slugs.
- **Reprise après incident** : chaque étape « Sécurité » sous tension se termine par la liste de reprise de la leçon 1. La règle 3 de l’imprimante (leçon 9) dit quand relancer après une fumée, une odeur ou une flamme.
- **Une seule source** : les 3 piles AA alcalines de la carte servo. Le servo ne se branche jamais sur la broche 3V de la micro:bit, qui ne donne pas assez de courant (environ 190 mA sur la V2). Jamais de chargeur, de batterie, de pile 9 V, de pile bouton, de piles rechargeables ni de prise de courant.
- **Trois gestes** résument les règles d’alimentation, sans en retirer aucune : OFF pour toute manipulation, micro:bit seule pour l’USB, OFF quand on a fini.
- **Interrupteur et voyant**, le geste d’arrêt :
  - sur la 5673, l’interrupteur sort du bord gauche (entre 41,5 et 50,5 mm du bas) et le voyant est en haut ;
  - une plaque pleine de 66 × 76 mm les couvrirait, donc la façade porte une encoche à gauche pour l’interrupteur et une encoche ou un trou en haut pour le voyant, avec 1 mm de jeu ;
  - le berceau de la boîte laisse l’interrupteur accessible du bout du doigt, loin du couvercle et du palonnier ;
  - la leçon 12 vérifie, façade vissée, que l’interrupteur se manœuvre sans rien dévisser et que le voyant se voit ; sinon, pas de piles.
- **Petits ronds dorés** (six pastilles en bas de la 5673, dorées sur les deux faces) :
  - la consigne est « ni pince, ni fil, ni trombone » ;
  - la façade couvre le dessus et le berceau ferme le dessous et le bas de la carte ;
  - le texte dit « Un fil qui relie 3V et GND fait un court-circuit : la carte et les piles peuvent chauffer ». Il ne dit rien du régulateur, dont le comportement n’est pas documenté.
- **USB** : interrupteur sur OFF et micro:bit sortie de la carte servo avant tout branchement du câble (décision 6). C’est présenté comme une règle de prudence de l’atelier, car Kitronik ne documente pas ce cas. La Fondation micro:bit demande de ne pas laisser la carte branchée sans surveillance : la consigne est dans les notes adultes des leçons 1, 3, 4, 5, 6, 7, 8 et 14.
- **Servo** :
  - jamais tourné à la main, même hors tension, car les pignons peuvent casser ;
  - « stop servo » 700 ms après chaque mouvement ; aucun ordre au démarrage ;
  - doigts hors du coffre quand l’interrupteur est sur ON ;
  - couvercle tenu par le dessus, et jamais poussé contre le pêne sorti ;
  - consignes « servo qui grogne » (ne pas le toucher, on s’arrête, ce n’est jamais ta faute) et « doigt pris ».
- **Un servo arrêté ne retient rien** : c’est la forme du pêne, du tunnel et de la gâche qui tient le couvercle. La note adulte de la leçon 9 demande que l’effort du couvercle porte en travers du pêne. La leçon 13 fait tirer franchement le couvercle avant tout rangement.
- **Programme qui n’enferme jamais** : une erreur montre une croix 1 s, sans compteur ni attente. Allumer, éteindre ou changer les piles ne donne jamais d’ordre au servo. Un tressaillement à l’allumage reste possible, d’où les doigts éloignés.
- **Ouverture de secours** :
  - la gâche est tenue par 2 vis M3 et des écrous captifs, et l’adulte la dévisse sans entraîner le servo ;
  - le trou de tige (clé six pans de 2,5 mm) est un dernier recours : geste de l’adulte, OFF et piles retirées, jamais essayé pour voir, servo remplacé ensuite s’il grogne ;
  - après une vraie ouverture de secours, on ne force jamais le servo : piles neuves et code, ou capot dévissé et ergot sorti ;
  - le secours est essayé sur le carton (leçon 2), sans piles (leçon 12), puis en configuration finale (leçon 13), avant tout rangement.
- **Contrat du coffre** (leçon 1) : ni médicament, ni animal, ni piles en vrac, pile bouton, aimant, objet coupant ou pointu, allumettes, briquet, produit ménager, ni nourriture, ni vrai code. Jamais de programme qui empêche l’adulte d’ouvrir. Le contenu est validé par l’adulte. La phrase sur les secrets qui inquiètent (décision 10) est relue au moment de ranger.
- **Piles** :
  - jamais neuves et usées ensemble ;
  - même sorte et même marque, comme le demande Duracell ;
  - OFF hors usage, et piles retirées si le coffre dort plusieurs jours (décision 9) ;
  - reprise gratuite en magasin, même sans achat, ou à la déchèterie.
- **Impression** :
  - PLA, adulte opérateur, porte fermée ;
  - buse sous 45 °C et plateau sous 40 °C avant de toucher ;
  - pas la nuit ni sans adulte à la maison ; pendant les 20 premières minutes d’une impression, pas le nez devant la machine ; aération ;
  - avis médical si l’enfant est asthmatique ;
  - c’est l’adulte qui retire et ébavure la pièce.
- **Outils** :
  - ciseaux à bouts ronds et ruban adhésif pour l’enfant ;
  - cutter, colle chaude, pince coupante, grattoir et perçage du palonnier pour l’adulte, avec lunettes ;
  - pied à coulisse tenu par la règle ;
  - petites pièces dans un bol fermé, comptées en fin de séance.
- **Incidents** (note adulte de la leçon 1) :
  - chauffe : interrupteur sur OFF, refroidissement, puis piles retirées une fois le coffre froid ;
  - servo qui grogne ;
  - pile qui a coulé : vêtements touchés retirés, rinçage d’au moins 15 minutes, et pour un œil, appel pendant le rinçage ;
  - pile avalée : appel au 15 ;
  - doigt pincé ;
  - renvoi à la fiche d’urgence des parcours imprimante, sans la recopier, puis liste de reprise.
- **Écran** : pause après 15 minutes, dans toutes les leçons sur ordinateur, y compris la leçon 3.
- **Imprimante** : les leçons 9 et 11 donnent chacune le cadre complet de l’imprimante (règles 1 à 3, 18, condition de relance, 20 premières minutes, fiche d’urgence), plus l’avis médical si asthme dans leur note adulte.
- **Rebranchement du servo** (leçons 13 et 14) : si l’adulte a débranché la prise pour sortir la carte, il la rebranche interrupteur sur OFF, fil marron côté G, fil orange côté S, et vérifie avant le ON.
- **Essai final** (leçon 13) : après le secours, la gâche revissée, on refait A+B et la traction franche avant de ranger quoi que ce soit.

## Décisions à confirmer

Les dix décisions ont été prises par défaut, en choisissant l’option la plus prudente et la plus réversible. Ligne appliquée : **1A 2A 3A 4A 5A 6A 7A 8B 9A 10A**.

| #   | Sujet                                 | Par défaut                                                                                                                             | Si Aurélien choisit autrement                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Carte servo                           | A : Kitronik 5673, 3 AA                                                                                                                | B (5693, 4 AA) : l’adulte câble le bornier une fois, sens du + vérifié ; la carte coûte environ 21,50 € ; les cotes du berceau, de la façade, de l’interrupteur et du voyant changent ; les leçons 3, 10 et 11 sont à réécrire (bornier, nombre de piles). C (ELECFREAKS Ring:bit V2) : étude à refaire (prises sur P0 à P2, P0 porte le son)           |
| 2   | Où acheter                            | A : DigiKey FR (11,63 € + port), servo ailleurs                                                                                        | B (pack Kitronik) : un seul colis, frais post-Brexit inconnus. C (autre revendeur) : revérifier la référence 5673 et le boîtier 3 AA                                                                                                                                                                                                                    |
| 3   | La boîte                              | A : fichiers fixes dessinés par l’adulte, déposés dans la Bibliothèque                                                                 | B (modèle sous licence vérifiée, par exemple safe-box-game, CC BY-SA 4.0) : moins de dessin, mais il faut l’adapter à la 5673 (interrupteur, voyant, dessous fermé) et respecter la licence ; la note adulte de la leçon 9 change. C (`box-with-lid` tel quel) : couvercle à emboîter à percer, pièces collées, pêne mal tenu ; leçons 9 et 12 à revoir |
| 4   | Ouverture de secours                  | A : gâche vissée, trou de tige en dernier recours                                                                                      | B (gâche seule) : une voie de moins ; retirer les mentions du trou (leçons 1 et 12). C (trou seul, fente allongée) : le servo devient une pièce d’usure, la fente du pêne change (leçon 9), l’essai de la leçon 12 entraîne le servo                                                                                                                    |
| 5   | Fixation de la gâche                  | A : vis M3 et écrous captifs                                                                                                           | B (vis autotaraudeuses) : le filet s’use à chaque essai. C (inserts à chaud) : geste chaud de l’adulte au fer à souder, pièce définitive ; il faut ajouter une consigne de sécurité adulte                                                                                                                                                              |
| 6   | Programmer avec la 5673               | A : micro:bit sortie de la carte servo pour chaque envoi                                                                               | B (micro:bit enfichée, OFF, USB) : moins de manipulations, mais seulement après l’essai au multimètre (point 4 ci-dessous) ; les étapes d’envoi des leçons 4, 7, 8 et 14 sont à simplifier. C (USB et ON) : refusé, car cela fait deux sources                                                                                                          |
| 7   | Le code                               | A : 4 ou 5 appuis A/B, gestes en défi à la leçon 14, secousse en défi libre                                                            | B (A et B seulement) : la leçon 14 se limite au comptage des codes, ou disparaît. C (secousse avec anti-rebond) : une nouveauté de plus à la leçon 14                                                                                                                                                                                                   |
| 8   | `minAge`                              | B : 11. **À 10 ans, ce parcours s’affiche « Dès 11 ans » ; Aurélien peut choisir 10.** Avis de la relecture sécurité : ne pas baisser. | A (10) : `audience.minAge` et la ligne du test passent à 10. La note adulte de la leçon 1 dit alors « Ce parcours vise 10 ans et plus, avec vous à côté à chaque premier allumage… »                                                                                                                                                                    |
| 9   | Piles hors séance                     | A : OFF au quotidien, piles retirées si le coffre dort plusieurs jours                                                                 | B (toujours retirées) : on sort la carte et on pose les piles à chaque ouverture (leçons 3 et 13). C (OFF seulement, comme le permet Kitronik) : risque de fuite plus élevé                                                                                                                                                                             |
| 10  | Phrase sur les secrets qui inquiètent | A : « Un secret de jeu se garde. Un secret qui fait peur ou qui fait mal se dit toujours à un adulte de confiance. »                   | B (pas de phrase) : l’interdit « cacher à l’adulte » perd son pourquoi ; le quiz de la leçon 1 perd une question. C (phrase d’Aurélien) : remplacer la phrase dans les leçons 1 (deux fois) et 13, et dans le quiz                                                                                                                                      |

Points de rédaction à trancher en plus :

1. **Fente du pêne** : l’étude donne 2,4 × 8 mm, qui ne tient pas dans un pêne de 6 mm de large. Le brouillon prend 2,4 mm le long du pêne sur 4 mm en travers, coin à X = 4 mm et Y = 1 mm, soit 1 mm de matière de chaque côté. Avec l’ergot à 9 mm de l’axe et ± 30°, l’ergot se décale d’environ 1,2 mm en travers ; 1,75 + 1,2 = 2,95 mm, ce qui reste sous 4 mm. À confirmer sur l’éprouvette, ou à remplacer par la position que donne l’adulte.
2. **Façade et berceau** : les leçons 13 et 14 sortent la carte servo de son berceau « par le haut », façade vissée, pour poser les piles ou brancher l’USB. À vérifier sur la boîte dessinée. Sinon, il faut dévisser la façade à chaque fois, et les deux étapes sont à réécrire.
3. **Gestes en anglais** : G et D en français, L et R en anglais, comme les identifiants traduits d’`outfit-generator`.

## À vérifier en séance réelle

1. **Le pêne tient-il seul, servo arrêté, quand on tire franchement le couvercle ?** (leçons 8 et 13). Sinon, revoir la forme du pêne, du tunnel et de la gâche avant tout rangement : le servo ne retient rien.
2. **L’interrupteur ON/OFF et le voyant, façade vissée et carte dans son berceau** : interrupteur manœuvrable du bout du doigt sans rien dévisser, sans approcher la main du couvercle ni du palonnier, et voyant visible (leçons 10 à 12). Une encoche à 1 mm de jeu dégage l’interrupteur, mais peut-être pas un bout de doigt : sa taille est à mesurer sur la 5673 reçue. Vérifier aussi le sens ON de la glissière.
3. **Le trou du palonnier** : le filament de 1,75 mm entre-t-il dans le trou choisi ? Sinon, l’adulte agrandit le trou à 1,8 mm, palonnier retiré et tenu dans un étau, avec des lunettes (leçons 8 et 12).
4. **Essai au multimètre par l’adulte**, interrupteur sur OFF, USB branché, micro:bit enfichée : mesurer la tension sur la prise servo V et sur la pastille 3V, et noter si le voyant s’allume (décision 6B).
5. La tension sur la prise servo de la 5673, au multimètre, piles neuves, mesurée par l’adulte.
6. La position des six pastilles, la façade qui couvre le dessus et le berceau qui ferme le dessous.
7. Le servo tressaille-t-il à la mise sous tension, palonnier libre, ou quand on enfiche la carte ?
8. A+B sur la carte réelle : ni A ni B ne doivent partir, et il faut relâcher en moins de 1,5 s.
9. Le bloc « "" = "" » dans le simulateur, et les libellés français à l’écran (« concaténation », « longeur de », « incliner à gauche »).
10. Les noms exacts des blocs et de l’extension à l’écran : `pxt-kitronik-simple-servo` (et non `servo-lite`), catégorie Servo, `set servo 1 angle to`, `stop servo 1`.
11. Le programme de référence, dans le simulateur puis sur la carte : point qui avance d’une case, appui long ignoré, croix d’une seconde, appuis ignorés pendant la croix, et A+B sans effet après un allumage tant que le code n’est pas entré.
12. Le sens de « incliner à gauche » une fois la carte montée en façade, et l’inclinaison nécessaire quand on penche toute la boîte (environ 53° d’après CODAL).
13. Les deux angles du servo (60 et 120 au départ), le trou du palonnier à environ 9 mm de l’axe et la course du pêne (environ 9 mm) sur le prototype.
14. Les cotes du servo acheté et de son berceau, et le jeu du pêne dans le tunnel sur l’éprouvette.
15. La tenue des vis M3 et des écrous captifs après plusieurs ouvertures de secours.
16. La sortie de la carte servo par le haut, façade vissée, sans tirer sur le câble du servo (leçons 13 et 14).
17. La durée réelle de chaque leçon, surtout les leçons 4, 5, 7, 11 et 12, plus denses, ainsi que les durées d’impression lues au trancheur.
18. Les attaches parisiennes posées par-dessous : peut-on les refermer et les retirer couvercle fermé (leçon 2) ?
19. La licence de Thingiverse 3210023 et de tout modèle retenu en 3B, lue à la main.
20. Le port DigiKey, ou le port et la douane depuis Kitronik.
21. Ce que le `.hex` permet de relire du code dans MakeCode (leçon 14 : « le code se lit dans ton programme »).

## Contrôles faits

- `course.json` est validé par `courseSourceSchema`, et les quatorze quiz par `quizSourceSchema` de `@promethee/contracts`. Les règles du bloc « workshop courses safety frame » et les citations mot pour mot de `quiz-citations.test.ts` ont été rejouées sur ce brouillon, hors de `content/` :
  - âge et première leçon ;
  - fiche d’urgence dans un titre de la leçon 1 ;
  - 20 minutes au plus ;
  - étape « Sécurité » ;
  - « Résultat attendu. » ;
  - conduite d’arrêt dans les huit leçons sous tension, et absente des six autres ;
  - un quiz par leçon, avec son module.
- Aucune occurrence de « 50 °C », de « sûr » ni de « sans danger ».
- Aucun mauvais choix de quiz ne décrit un geste à risque (vérifié question par question après la contre-relecture).
- Aucun schéma de circuit (`circuit`) ni figure : texte seulement. Les schémas de la gâche en carton (en priorité : son pliage reste ambigu sans figure) et du pêne avec sa fente sont à demander à `illustrator` après l’essai réel.

## Sources

**Kitronik**

- [Fiche technique de la 5673, v1.0](https://resources.kitronik.co.uk/pdf/5673-kitronik-create-simple-servo-control-board-datasheet.pdf), p. 1, 2 et 4 :
  - 3 piles AA, et un servo alimenté par les piles ;
  - sortie 3 V « upto 0.75A max » ;
  - l’interrupteur sur le bord gauche et le voyant en haut ;
  - six pastilles en bas, qui servent en sortie seulement ;
  - 60 × 70 mm et 29 mm d’épaisseur ;
  - le bloc « stop servo ».
- [Photo officielle, vue de dessus](https://kitronik.co.uk/wp-content/uploads/2024/02/5673_additional-2-kitronik-create-simple-servo-control-board-microbit.jpg) et [vue de dessous](https://kitronik.co.uk/wp-content/uploads/2024/02/5673_additional-1-kitronik-create-simple-servo-control-board-microbit.jpg) (pastilles dorées sur les deux faces).
- [Page produit 5673](https://kitronik.co.uk/products/5673-kitronik-simple-servo-control-board-for-bbc-micro-bit) (« In stock », 8+, prix, pack avec servo) ; [guide de démarrage](https://kitronik.co.uk/blogs/resources/simple-servo-control-board-for-micro-bit-getting-started-guide) (prises G/V/S, fils marron, rouge et orange, piles laissées si OFF).
- [Extension pxt-kitronik-simple-servo, `main.ts`](https://github.com/KitronikLtd/pxt-kitronik-simple-servo/blob/master/main.ts) (catégorie « Servo », blocs, P8, P15, P16, `servoStop`, aucune impulsion au chargement) ; [`pxt.json`](https://github.com/KitronikLtd/pxt-kitronik-simple-servo/blob/master/pxt.json) (nom exact) ; [`pxt-kitronik-servo-lite/pxt.json`](https://github.com/KitronikLtd/pxt-kitronik-servo-lite/blob/master/pxt.json) (autre carte, à ne pas prendre).
- [Page produit 5693](https://kitronik.co.uk/products/5693-compact-robotics-board-for-bbc-micro-bit) (3 à 10,8 V, 11 ans et plus).

**micro:bit et MakeCode**

- [Safety detail de la Fondation micro:bit](https://microbit.org/get-started/user-guide/electrical-product-guidance/) et [page Safety](https://microbit.org/safety-advice) :
  - hors de portée des moins de 8 ans ;
  - pas branchée sans surveillance ;
  - piles zinc ou alcalines, sans mélange.
- [Alimentation de la micro:bit](https://tech.microbit.org/hardware/powersupply/) (190 et 270 mA, broche 3V reliée au circuit) ; [support : servo et micro:bit](https://support.microbit.org/support/solutions/articles/19000101864-using-a-servo-with-the-micro-bit) ; [cotes de la V2 pour les accessoiristes](https://support.microbit.org/support/solutions/articles/19000119053-guidance-on-using-the-latest-micro-bit-revision-for-accessory-makers).
- Pages de référence MakeCode :
  - [on button pressed](https://makecode.microbit.org/reference/input/on-button-pressed) : appui relâché en moins d’une seconde, A+B relâché en moins de 1,5 s ;
  - [on logo event](https://makecode.microbit.org/reference/input/on-logo-event) : V2 seulement ;
  - [on gesture](https://makecode.microbit.org/reference/input/on-gesture) ;
  - [servo à pinces](https://makecode.microbit.org/device/servo), page contredite par le support ;
  - [extension servos](https://github.com/microsoft/pxt-microbit/blob/master/libs/servo/targetoverrides.ts) : P0 à P2 seulement ;
  - [icônes](https://github.com/microsoft/pxt-microbit/blob/master/libs/core/icons.ts).
- [`pxt/webapp/src/blocksSnippets.ts`](https://github.com/microsoft/pxt/blob/master/webapp/src/blocksSnippets.ts) (bloc `logic_compare_strings`, « "" = "" »).
- Traductions françaises approuvées de MakeCode, lues le 30/12/2026 : `https://makecode.microbit.org/api/translations?lang=fr&filename=microbit%2Fcore-strings.json&approved=true` et `…filename=strings.json…`.
- [CODAL, MultiButton.cpp](https://github.com/lancaster-university/codal-core/blob/master/source/drivers/MultiButton.cpp) (A+B ne déclenche ni A ni B) ; [CODAL, Accelerometer.cpp](https://github.com/lancaster-university/codal-core/blob/master/source/driver-models/Accelerometer.cpp) (inclinaison reconnue au-delà de 800 mg, environ 53°).

**Servo**

- [Fiche SG90 Luxorparts](https://www.kjell.com/globalassets/mediaassets/701916_87897_datasheet_en.pdf) (4,8 à 6 V, < 600 mA, 1,8 kg·cm, 22,8 × 12,4 mm) ; [Rapid 37-1330](https://static.rapidonline.com/pdf/37-1330t.pdf) ; [Protosupplies](https://protosupplies.com/product/servo-motor-micro-sg90/) (360 mA bloqué, pignons) ; [Motorobit](https://www.motorobit.com/tower-pro-sg90-rc-mini-servo-motor-en) (pignons qui cassent quand on tourne l’axe à la main).
- [Pololu, blog 16](https://www.pololu.com/blog/16/electrical-characteristics-of-servos-and-introduction-to-the-servo-control-interface) (blocage à éviter) ; [Pololu, blog 17](https://www.pololu.com/blog/17/servo-control-interface-in-detail) : sans impulsion, le servo ne tient plus sa position ; des utilisateurs signalent un tressaillement à l’allumage.

**Piles**

- [Duracell, Battery Use, Care & Disposal](https://www.duracell.com/technology/battery-care-use-and-disposal) (ne mélanger ni piles neuves et usées, ni marques, ni types) ; PSDS Duracell alcaline du 1/1/2025 (vêtements retirés pendant le rinçage, avis médical immédiat pour l’œil ; copie lue chez un tiers, pas sur duracell.com).
- [Energizer, AIS/SDS 1225-Alk](https://data.energizer.com/wp-content/uploads/2026/12/alkaline-12-26-Energizer.pdf) (§ 4 : rinçage de 15 minutes à l’eau tiède, savon ; § 7 : court-circuit et échauffement) ; [Energizer, Design and Safety Considerations](https://data.energizer.com/pdfs/design_and_safety_overview2.pdf) (changer toutes les piles ensemble).
- [INRS, produit chimique dans l’œil](https://www.inrs.fr/actualites/affiches-produit-chimique-peau-oeil.html) (rinçage immédiat d’au moins 15 minutes, consultation).
- [ecologie.gouv.fr, piles et batteries](https://www.ecologie.gouv.fr/je-veux-savoir-faire-mes-piles-et-batteries) ; [entreprises.gouv.fr, reprise des piles](https://www.entreprises.gouv.fr/fr/echanges-commerciaux-et-reglementation/libre-circulation-des-produits/piles-et-accumulateurs) ; [justice.fr, reprise obligatoire](https://www.justice.fr/fiche/reprise-obligatoire-certains-produits-usages-distributeurs).

**Prix**

- [DigiKey France, Kitronik 5673](https://www.digikey.fr/fr/products/detail/kitronik-ltd/5673/16692201) (30/12/2026) ; page Kitronik 5673 ci-dessus.

**Mécanique et licences**

- [safe-box-game](https://github.com/mgesteiro/safe-box-game) (FreeCAD, CC BY-SA 4.0, secours par vis) ; [rubenwardy, coffre à servo](https://blog.rubenwardy.com/2023/03/16/lockbox/) (le servo ne porte pas l’effort ; celui du couvercle passe par le guide du pêne) ; [CC BY-NC 4.0, acte juridique](https://creativecommons.org/licenses/by-nc/4.0/legalcode.fr).

**Dans le dépôt**

- `packages/contracts/src/circuit.ts` (`circuitStopConduct`, une seule source), `packages/contracts/src/curriculum.ts`, `quiz.ts` et `exercise.ts`, `apps/api/src/modules/curriculum/content-sources.test.ts`, `apps/api/src/modules/curriculum/quiz-citations.test.ts`, `apps/mobile/src/learning/presentation.ts` (étiquette « Dès … ans »).
- `content/microbit-robot/` (`meet-the-robot`, `power-the-robot`, `robot-extension`, `stop-button` : incidents, piles, extension, variables), `content/microbit-night-light/` (`send-to-the-board`, `if-dark-then-light`, `print-the-case`), `content/microbit-instrument/` (`one-note-per-button`), `content/freecad/` (libellés FreeCAD, `finish-edges`), `content/custom-object/` (`read-a-calliper`, `start-test-piece`, `measure-test-piece`), `content/my-first-print/` (fiche d’urgence, adulte opérateur, 20 premières minutes d’une impression), `content/outfit-generator/` (modèle de forme), `content/stl-templates/box-with-lid.json`.
