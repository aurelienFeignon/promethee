# Parcours Ma micro:bit arrose ma plante

**Statut : non publié.** Brouillon, version 6, après deux relectures (sécurité, pédagogie), deux contre-relectures, deux contre-relectures ciblées, le découpage de `my-thirsty-icon` et sa contre-relecture ciblée. Slug `plant-watering`. Le parcours compte 21 leçons en 5 modules, avec un quiz de 3 questions par leçon dans `quizzes/`. Il n’a ni schéma (`figures/`) ni figure. Rien n’est acheté, essayé ni publié. Il attend la vérification finale, les essais de « À vérifier en séance réelle », puis le GO d’Aurélien.

L’enfant programme une micro:bit qui mesure l’humidité de la terre d’un chlorophytum et lui donne une petite gorgée d’eau quand elle a soif. Une sonde plantée dans le pot donne un nombre, la carte le compare au seuil choisi par l’enfant, et une petite pompe immergée dans un réservoir pousse l’eau dans un tuyau jusqu’au pot. **L’arrosage est automatique en présence** : la carte décide quand arroser, mais elle n’est allumée que quand un adulte est à la maison et éveillé. Elle est sur OFF au coucher, et sans piles avant toute absence.

Le titre de la version 1, « Arroser ma plante tout seul », pouvait se lire « sans adulte » ou « sans surveillance ». Il est devenu « Ma micro:bit arrose ma plante » (EN « My micro:bit waters my plant »).

Le parcours ne demande aucune modification du code de l’application : ni gabarit, ni écran, ni type « pompe » dans `circuit.check`.

## Public

- **Âge du profil apprenant visé : 10 ou 11 ans**, d’après le brief. La valeur exacte est à confirmer par le champ `age` de `GET /api/v1/me` pour le compte visé.
- `audience` vaut `{ "minAge": 11 }`, sans `maxAge`. Kitronik indique « Age 11+ » pour le kit 5699 et la carte 5697, et `circuitMinAge` vaut 11. **Si le profil a 10 ans, on ne publie pas pour lui sans décision explicite d’Aurélien** (décision 1). L’âge n’est pas abaissé.
- Lecture : l’enfant est tutoyé, l’adulte vouvoyé dans les étapes et paragraphes « Pour l’adulte ». Termes définis à leur première apparition : chlorophytum, pastille, sonde, broche, étalonner, seuil, variable, millisecondes, extension, sortie de puissance, pompe immergée, débit, siphon, fonction, chronomètre (« temps d’exécution »).
- Les blocs de l’extension Kitronik restent en anglais, tels qu’ils s’affichent dans MakeCode, avec l’interrupteur du bloc écrit ON/OFF comme dans le tutoriel Kitronik. Les libellés sont suivis de « vérifie sur ton écran ». Les variables et la fonction portent des noms anglais (`threshold`, `waterings`, `lastWatering`, `water`), traduits à leur création. Le projet s’appelle `arrosage`.

## Prérequis conseillés, sans blocage

Le modèle de contenu n’a pas de champ pour les prérequis : ils sont écrits dans le résumé du parcours.

| Prérequis                                                                           | Leçon ou parcours                                                                  | Sert à            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------- |
| MakeCode sans compte, envoi à la carte, « si … sinon », « 0 < 0 », choisir un seuil | `microbit-night-light` jusqu’à `if-dark-then-light` (« S’il fait noir, j’allume ») | Leçons 2 à 7      |
| Ajouter une extension, « chaque … ms »                                              | `microbit-weather-station` jusqu’à `log-my-measures` (« Enregistrer mes mesures ») | Leçons 7 et 8     |
| Rôle de copilote, fiche d’urgence, envoi sans lancer                                | `my-first-print`                                                                   | Leçons 1 et 12    |
| Bouton d’arrêt, variable (utile)                                                    | `microbit-robot` jusqu’à `stop-button` (« Mon bouton d’arrêt »)                    | Leçons 5, 8 et 15 |
| Bloc du logo (utile)                                                                | `microbit-instrument` jusqu’à `one-note-per-button` (« Une note par bouton »)      | Leçon 8           |

La leçon 5 explique tout de même comment créer une variable : la veilleuse et la station météo n’en créent pas.

## Plan

**Méthode de durée** : durée réelle = mots lus par l’enfant / 100 + gestes. Les mots sont comptés sur le texte français, titre et résumé de la leçon compris, titres d’étapes compris, étapes et paragraphes « Pour l’adulte » exclus. Les gestes sont en estimation haute pour un enfant de 10-11 ans ; pour les leçons 15, 16 et 21, ce sont les estimations hautes des contre-relectures ; pour les leçons 13 et 14, issues du découpage de la v3, celles de la contre-relecture ciblée ; pour les leçons 5 et 6, issues du découpage de la v5, l’estimation haute de l’auteur, recoupée par la contre-relecture ciblée. Ils comprennent le « Raconte » facultatif (1 min), pas le quiz. Un envoi complet compte 3 min avec le point 0 (3 min 30 avec 4 nombres), la pose des piles 1 min 30. Le champ `minutes` est l’estimation arrondie aux 5 minutes supérieures, 20 au plus.

| Module                                       |   # | Leçon                                                        | `minutes` | Mots enfant | Gestes (min) | Réel estimé | Nouveauté (une seule)                                                        | Tension                                          | Choix de l’enfant                                                    |
| -------------------------------------------- | --: | ------------------------------------------------------------ | --------: | ----------: | -----------: | ----------: | ---------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| `my-plant` Ma plante                         |   1 | `meet-my-plant` Rencontrer ma plante                         |        20 |         523 |           12 |        17,2 | Ce dont une plante a besoin en eau                                           | Aucune : piles dans l’emballage                  | Nom de la plante, son coin                                           |
|                                              |   2 | `power-the-greenhouse-board` Brancher la carte de la serre   |        20 |         604 |           10 |          16 | Une carte qui alimente la micro:bit, une seule source                        | USB (micro:bit seule), puis piles                | Icône de départ, ou la sienne                                        |
| `read-the-soil` Lire la terre                |   3 | `read-the-soil-probe` Lire la sonde de terre                 |        20 |         684 |           11 |        17,8 | Lire une broche analogique, de 0 à 1023                                      | Piles, et USB micro:bit sortie                   | Nombre seul ou avec jauge                                            |
|                                              |   4 | `dry-or-wet` Terre sèche, terre mouillée                     |        20 |         489 |         10,5 |        15,4 | Étalonner avec deux références et trouver le sens                            | Piles (aucun envoi)                              | Le gobelet par lequel commencer, prédiction                          |
|                                              |   5 | `write-my-threshold` Écrire mon seuil                        |        15 |         386 |          9,5 |        13,4 | Une variable (`threshold`) pour décider avec un seuil, essayée au simulateur | Aucune : carte sans piles, écran seul            | **Le seuil**, les deux icônes                                        |
|                                              |   6 | `my-thirsty-icon` Ma carte décide sur la vraie terre         |        20 |         633 |          9,5 |        15,8 | La carte qui décide sur la vraie terre du pot                                | Piles, et USB micro:bit sortie                   | Prédiction : l’icône, d’après le nombre « terre du pot » et le seuil |
|                                              |   7 | `measure-every-ten-minutes` Mesurer toutes les dix minutes   |        20 |         679 |          9,5 |        16,3 | Mesurer de temps en temps (« chaque … ms »)                                  | Piles, et USB micro:bit sortie                   | **La période** : 10 ou 30 min                                        |
| `the-pump` La pompe et le tuyau              |   8 | `write-the-pump-program` Écrire le programme de la pompe     |        20 |         557 |         11,5 |        17,1 | Une sortie de puissance : ON, pause, OFF ; pompe arrêtée au démarrage        | Aucune : carte sans piles, écran seul            | Logo ou A+B                                                          |
|                                              |   9 | `meet-the-pump` Découvrir la pompe dans un bol               |        20 |         715 |            9 |        16,1 | La pompe immergée, toujours sous l’eau avant ON                              | Piles, et USB micro:bit sortie                   | 1, 2 ou 3 gorgées d’essai                                            |
|                                              |  10 | `one-sip` Mesurer une gorgée                                 |        20 |         634 |          9,5 |        15,8 | Le débit, au verre doseur                                                    | Piles (aucun envoi)                              | **La gorgée** : 500 ou 1000 ms                                       |
|                                              |  11 | `stop-the-siphon` Arrêter le siphon                          |        20 |         470 |         10,5 |        15,2 | Le siphon ; sortie toujours plus haute que l’eau                             | Aucune : carte sans piles, rangée                | Couleur du clip ; côté, à l’opposé de la sonde                       |
|                                              |  12 | `print-my-clip` Imprimer mon clip                            |        20 |         638 |           10 |        16,4 | La seule pièce imprimée, en copilote                                         | Aucune (imprimante : adulte)                     | Prédiction                                                           |
| `water-with-limits` Arroser avec des limites |  13 | `write-the-water-function` Écrire ma fonction water          |        15 |         391 |            9 |        12,9 | Une fonction `water`, seul endroit de la pompe                               | Aucune : carte sans piles, écran seul            | Icône pendant l’arrosage                                             |
|                                              |  14 | `water-when-thirsty` Arroser quand elle a soif               |        20 |         798 |          9,5 |        17,5 | La carte qui décide d’arroser sur une terre sèche, encore sans limite        | Piles, et USB micro:bit sortie                   | Prédiction : l’eau de deux gorgées, en mL                            |
|                                              |  15 | `count-the-sips` Compter les gorgées                         |        20 |         474 |           11 |        15,7 | Un état « arrêtée » : compteur, croix après 3, B met le compte à 3           | Aucune : carte sans piles, écran seul            | Écran quand tout va bien : icône ou rien                             |
|                                              |  16 | `three-sips-then-stop` Trois gorgées, puis stop              |        20 |         782 |            9 |        16,8 | Vérifier une limite en vrai : provoquer la croix exprès                      | Piles, et USB micro:bit sortie                   | Ordre des essais : la croix ou B d’abord                             |
|                                              |  17 | `write-the-wait` Écrire l’attente                            |        15 |         407 |           10 |        14,1 | Le chronomètre : une attente minimale entre deux gorgées                     | Aucune : carte sans piles, écran seul            | **L’attente** : 30 ou 60 min                                         |
|                                              |  18 | `wait-before-watering-again` Attendre avant d’arroser encore |        20 |         717 |          9,5 |        16,7 | Mesurer une attente en vrai, au chronomètre de l’adulte                      | Piles, et USB micro:bit sortie                   | Garder ou changer l’attente                                          |
| `my-installation` Mon installation           |  19 | `prepare-the-tray` Préparer le plateau et les vrais nombres  |        20 |         566 |         13,5 |        19,2 | Le volume du plateau                                                         | Aucune : carte sans piles, écran sans USB        | Côté de la carte                                                     |
|                                              |  20 | `check-before-switching-on` Vérifier avant d’allumer         |        20 |         695 |         12,5 |        19,4 | Le contrôle du jour et les règles de vie, écrites en mots-clés               | Aucune : carte sans piles                        | Ce qu’il observera pendant une semaine                               |
|                                              |  21 | `install-and-watch` Mettre mon arrosage en service           |        20 |         869 |           10 |        18,7 | La mise en service par l’adulte                                              | Piles, et USB micro:bit sortie ; ON par l’adulte | À qui il présentera, plus tard                                       |

Total des champs `minutes` : 6 h 45. Total réel estimé : environ 5 h 44. Les leçons les plus serrées sont `check-before-switching-on` (19,4) et `prepare-the-tray` (19,2), puis `install-and-watch` (18,7).

Aucune leçon sous tension ne tient sous 350 mots enfant : l’étape « Sécurité » complète (environ 350 mots avec la consigne du bouton B) et la liste d’envoi (environ 70 mots) font à elles seules plus de 4 minutes de lecture. Rien n’y a été retiré.

### Découpages

Version 1 (par rapport au plan de 13 leçons de l’étude) :

- la leçon pompe devient `write-the-pump-program` puis `meet-the-pump` ;
- la leçon siphon devient `stop-the-siphon` puis `print-my-clip` ;
- la leçon d’installation devient `prepare-the-tray` puis `install-and-watch`.

Version 2 :

- `three-sips-then-stop` devient `count-the-sips` (à l’écran) puis `three-sips-then-stop` (sous tension) ;
- `wait-before-watering-again` devient `write-the-wait` (à l’écran) puis `wait-before-watering-again` (sous tension) ;
- `install-and-watch` devient `check-before-switching-on` (sans piles) puis `install-and-watch` (sous tension).

**Version 3** :

- `water-when-thirsty` (environ 20,7 min en estimation haute) devient `write-the-water-function` (« Écrire ma fonction water », à l’écran, sans piles, dans `conductExcept`) puis `water-when-thirsty` (envoi, piles, essai). La consigne « B coupe seulement la gorgée en cours » est dans la leçon sous tension. Contre-relecture ciblée faite ; ses corrections sont appliquées en v4.

Aucun autre découpage en v3 ni en v4.

**Version 5** :

- `my-thirsty-icon` (« Mon seuil et mes icônes », 20,2 à 21,2 min en estimation haute) devient `write-my-threshold` (« Écrire mon seuil » : variable `threshold`, « si … sinon », icônes et simulateur, à l’écran, sans piles, dans `conductExcept`) puis `my-thirsty-icon` (« Ma carte décide sur la vraie terre » : envoi avec le seuil au point 0, piles, essai sur le pot, OFF). Contre-relecture ciblée faite ; ses corrections sont appliquées en v6.

Les découpages suivent tous le même modèle : on écrit à l’écran, carte sans piles, puis on essaie sur la carte. Dans chaque leçon où la pompe tourne après la leçon 14, B arrête vraiment l’arrosage (le compte est mis à 3) ; la consigne « B coupe seulement la gorgée en cours » ne vaut qu’à la leçon 14.

Chaque leçon contient une étape « Sécurité : … », au moins une étape « À toi de choisir » ou un choix nommé, et une dernière consigne « Résultat attendu. », suivie d’un « Raconte » facultatif. Aucune leçon ne renvoie à une autre pour une consigne de sécurité.

### Leçons sans conduite d’arrêt (`conductExcept`)

`meet-my-plant`, `write-my-threshold`, `write-the-pump-program`, `stop-the-siphon`, `print-my-clip`, `write-the-water-function`, `count-the-sips`, `write-the-wait`, `prepare-the-tray` et `check-before-switching-on`. Aucune pile n’est dans la carte et le câble USB reste rangé. Les onze autres leçons citent `circuitStopConduct` mot pour mot, en français et en anglais, dans leur étape « Sécurité : la carte sous tension, l’eau à part », suivie de « C’est l’adulte qui éteint », puis de « On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. »

Ligne proposée pour le bloc « workshop courses safety frame » de `apps/api/src/modules/curriculum/content-sources.test.ts` :

```ts
{
  folder: 'plant-watering',
  firstLesson: 'meet-my-plant',
  maxMinutes: 20,
  minAge: 11,
  // No battery in the board and no USB in these lessons: there, no
  // conduct is needed.
  conductExcept: [
    'meet-my-plant',
    'write-my-threshold',
    'write-the-pump-program',
    'stop-the-siphon',
    'print-my-clip',
    'write-the-water-function',
    'count-the-sips',
    'write-the-wait',
    'prepare-the-tray',
    'check-before-switching-on',
  ],
},
```

### Piles et envois

- **Piles retirées entre les séances.** Dans chaque leçon sous tension, l’enfant pose les piles avec l’adulte, interrupteur sur OFF ; à la fin, l’adulte met sur OFF, retire les piles et les range hors de portée des plus petits. À la leçon 21, l’installation reste allumée seulement si un adulte reste à la maison, éveillé ; sinon, OFF et piles retirées.
- **Aucune pile entre les leçons 19 et 21** : la micro:bit installée contient encore le programme d’essai (mesure 10 s, attente 30 s) jusqu’à l’envoi relu de la leçon 21. La note adulte des leçons 19 et 20 le dit.
- **Liste d’envoi numérotée**, la même dans chaque leçon qui envoie (3, 6, 7, 9, 14, 16, 18, 21 ; la leçon 2 envoie avant la première pose dans la carte) : 1. OFF ; 2. micro:bit sortie, portée sèche à l’ordinateur ; 3. USB, Télécharger ; 4. câble débranché en tenant la prise ; 5. micro:bit remise, toujours sur OFF. À la leçon 6, puis à partir de la leçon 14, un point 0 fait montrer à l’adulte les nombres à relire. Les leçons 4 et 10 n’envoient rien.
- **ON sur signal de l’adulte** pendant les essais de pompe (leçons 9, 10, 14, 16, 18) : l’adulte, qui tient le tuyau, dit « vas-y ». En service (leçon 21), c’est l’adulte qui met sur ON.
- **« C’est l’adulte qui éteint »** : en cas d’incident, l’enfant ne cherche pas l’interrupteur.
- **Reprise après incident écrite en entier** dans chaque leçon (décision 10A), sauf à la leçon 12 où s’applique le cadre complet de l’imprimante.

### Entre les leçons

Les préparations « avant la séance » sont toutes dans la première étape adulte de la leçon.

- Avant la leçon 1 : fiche d’urgence affichée et à jour (première étape adulte de la leçon 1, dont le titre la nomme).
- Avant la leçon 2 : ruban « jamais » sur le jack et l’entrée solaire.
- Avant la leçon 3 : l’adulte enfonce la sonde dans le pot (gants, masque, lavage des mains).
- Quelques jours avant la leçon 4 : deux gobelets du même terreau, l’un arrosé et égoutté, l’autre séché à l’air ; posés sur une assiette à 15 cm au moins de la carte. Le gobelet sec est gardé pour les leçons 14, 16 et 18.
- Pendant la leçon 8 : l’adulte visse la pompe sur P13, carte sans piles.
- Leçons 9, 10, 14, 16 et 18 : l’adulte regarde d’abord le plan de travail (aux leçons 14, 16 et 18, avant la séance, carte sans piles) (aucune prise ni appareil branché à portée d’éclaboussure, sinon essai ailleurs dans une bassine) ; bol dans l’évier, carte sur une boîte, plus haute que le bol et à 15 cm au moins ; aux leçons 10, 14, 16 et 18, le tuyau est tenu par l’adulte dans le verre doseur, vidé dans l’évier entre deux essais.
- Avant les leçons 14, 16 et 18 : la sonde est plantée dans le gobelet sec, puis pincée sur la carte pendant l’installation ; elle retourne dans le pot après la séance.
- Avant la leçon 12 : l’adulte dessine le clip, dépose le fichier dans la Bibliothèque, tranche le projet et charge le PLA choisi. Entre les leçons 12 et 19, il retire le clip froid et l’ébavure avec des lunettes.
- Avant la leçon 19 : couvercle du réservoir percé, clip pincé sur le pot, sonde dans le pot de l’autre côté du clip.
- Le premier arrosage de la plante a lieu après la leçon 21, une fois l’attente choisie écoulée, adulte à la maison.

## Programme de référence

Programme final, à la fin de la leçon 19, avec des exemples de choix (seuil 400, gorgée de 1000 ms, mesure toutes les 10 minutes, attente de 30 minutes). Il est écrit en JavaScript MakeCode pour l’adulte ; l’enfant le construit en blocs. Les noms d’API sont lus dans `main.ts` de `pxt-kitronik-smart-greenhouse` (v1.3.9). Le programme n’a tourné **ni dans le simulateur ni sur une carte**.

```ts
let threshold = 0
let waterings = 0
let lastWatering = 0
// The pump is always off when the program starts
kitronik_smart_greenhouse.controlHighPowerPin(
  kitronik_smart_greenhouse.HighPowerPins.pin13,
  false,
)
basic.showIcon(IconNames.Heart) // start icon chosen by the child
threshold = 400 // between dry and wet, closer to dry, from the notebook
waterings = 0
lastWatering = 0

// The only place where the pump is switched on
function water() {
  // optional: basic.showIcon(...) "I am watering" icon, before ON
  kitronik_smart_greenhouse.controlHighPowerPin(
    kitronik_smart_greenhouse.HighPowerPins.pin13,
    true,
  )
  basic.pause(1000) // the child's sip: 500 or 1000, never more
  kitronik_smart_greenhouse.controlHighPowerPin(
    kitronik_smart_greenhouse.HighPowerPins.pin13,
    false,
  )
  waterings += 1
  lastWatering = input.runningTime()
}

input.onButtonPressed(Button.A, function () {
  basic.showNumber(pins.analogReadPin(AnalogPin.P1))
})

// Setting the count to 3 makes the board think the 3 sips are given
input.onButtonPressed(Button.B, function () {
  kitronik_smart_greenhouse.controlHighPowerPin(
    kitronik_smart_greenhouse.HighPowerPins.pin13,
    false,
  )
  waterings = 3
  basic.showIcon(IconNames.No)
})

// Runs once right after on start, then every period
loops.everyInterval(600000, function () {
  // 600000 or 1800000
  if (waterings >= 3) {
    basic.showIcon(IconNames.No)
  } else {
    if (pins.analogReadPin(AnalogPin.P1) < threshold) {
      // lower = drier with the Mini Prong
      basic.showIcon(IconNames.Sad) // "I am thirsty" icon chosen by the child
      if (input.runningTime() - lastWatering > 1800000) {
        // 1800000 or 3600000
        water()
      }
    } else {
      basic.showIcon(IconNames.Happy) // "all good" icon, or basic.clearScreen()
    }
  }
})
```

Progression :

- Leçon 2 : projet `arrosage`, icône dans « au démarrage ».
- Leçon 3 : « lorsque le bouton A est pressé » avec « montrer nombre » et « lire la broche analogique P1 », jauge facultative.
- Leçon 5 : variable `threshold` (« Créer une variable... ») ; dans « toujours », « si … alors … sinon » avec « 0 < 0 », les deux icônes, « pause (ms) 1000 » ; essai au simulateur, sans envoi.
- Leçon 6 : envoi, seuil relu au point 0, essai sur la terre du pot.
- Leçon 7 : « chaque 10000 ms » remplace « toujours », la pause est retirée.
- Leçon 8 : extension Kitronik ; « turn high power P13 OFF » (Greenhouse, Inputs/Outputs, High Power Outputs) tout en haut de « au démarrage » ; bloc d’essai (« sur le logo appuyé » ou A+B) : ON, pause 1000, OFF ; bouton B : OFF et la croix.
- Leçon 13 : fonction `water`, faite en y glissant les trois blocs du bloc d’essai ; bloc d’essai supprimé ; appel sous l’icône « j’ai soif » ; icône « j’arrose » facultative dans `water`, au-dessus de ON.
- Leçon 14 : envoi et essai, sans limite encore.
- Leçon 15 : variable `waterings`, comptée dans `water` ; nouveau « si waterings ≥ 3 alors croix sinon » autour de l’ancien « si … sinon », en trois gestes ; B met `waterings` à 3.
- Leçon 17 : variable `lastWatering`, notée dans `water` ; « si temps d’exécution − lastWatering > 30000 » autour de l’appel.
- Leçon 19 : les vrais nombres remplacent 10000 et 30000, tapés sans espaces, sans envoi.
- Leçon 21 : envoi après relecture par l’adulte (point 0).

Remarques :

- `loops.everyInterval` exécute sa fonction une première fois juste après « au démarrage », puis à chaque période (source : `libs/core/loops.ts` de `pxt-microbit`, qui compte chaque intervalle depuis le début de la mesure précédente). Les leçons 7 et 14 le disent.
- Avec `lastWatering = 0`, la carte n’arrose pas pendant l’attente qui suit l’allumage : le texte le dit (« ce n’est pas une panne »). À l’essai de la leçon 18, la 2ᵉ gorgée tombe environ 40 s après la 1ʳᵉ ; le texte dit « au moins 30 secondes plus tard ».
- Après la 3ᵉ gorgée, la croix s’affiche à la mesure suivante (4ᵉ mesure). Après un appui sur B, tout de suite. B coupe P13 même pendant la pause de `water`, puisque le gestionnaire tourne dans une autre fibre ; ce n’est pas essayé en leçon : à la leçon 16, l’enfant appuie sur B pompe arrêtée, avant la gorgée suivante, et vérifie que la carte n’arrose plus.
- À la leçon 14, il n’y a encore ni compteur ni attente : B ne coupe que la gorgée en cours et la carte arrose de nouveau moins de 10 secondes plus tard (`everyInterval` compte l’intervalle depuis le début de la mesure précédente), même si la croix s’affiche. La leçon et la note adulte le disent, et c’est l’adulte qui met sur OFF.
- En leçon, les durées sont raccourcies (mesure toutes les 10 s, attente de 30 s), pompe dans le bol et sortie du tuyau dans le verre doseur. La note adulte le dit. On revient aux vraies valeurs à la leçon 19, relues par l’adulte à la leçon 21.
- Si la micro:bit redémarre (piles faibles au démarrage de la pompe), `waterings` et `lastWatering` repartent à zéro : la note adulte des leçons 9, 10, 14, 16, 18 et 21 donne la conduite (OFF, piles retirées, on ne rallume pas avec ces piles).

## Matériel et coût

| Article                                                                                                                                 | Prix relevé                                                                                                        | Remarque                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kitronik Smart Greenhouse Kit, réf. 5699                                                                                                | 52,50 € TTC chez Gotronic ; 57,28 € TTC chez RS (47,73 € HT) ; 45,41 € HT chez Farnell ; 50,40 £ TTC chez Kitronik | Contient la carte 5697, la pompe, la sonde Mini Prong, 5 câbles crocodile, un tournevis, la serre (non utilisée), le ZIP Stick (non utilisé). La micro:bit n’est pas fournie |
| micro:bit V2 et son câble USB                                                                                                           | déjà possédée                                                                                                      | Parcours `microbit-night-light`                                                                                                                                              |
| 3 piles AA alcalines neuves de la même marque, et 3 de rechange                                                                         | 3 à 5 € (ordre de grandeur, non relevé)                                                                            | Jamais d’accus                                                                                                                                                               |
| Sonde Mini Prong de rechange                                                                                                            | environ 1,95 £ HT chez RS UK                                                                                       | Les électrodes s’usent par électrolyse                                                                                                                                       |
| Boîte alimentaire en plastique opaque d’environ 0,5 L, avec couvercle                                                                   | quelques euros (non relevé)                                                                                        | Réservoir, marqué « réservoir » : elle ne sert plus pour des aliments. Jamais de verre ni de pièce imprimée                                                                  |
| Plateau ou bac à rebord en plastique                                                                                                    | quelques euros (non relevé)                                                                                        | La moitié de son volume calculé dépasse le volume du réservoir                                                                                                               |
| Tuyau en silicone, environ 80 cm, au diamètre de la sortie de la pompe                                                                  | 2 à 5 € (non relevé)                                                                                               | 50 cm pour la pompe, 30 cm pour l’essai du siphon                                                                                                                            |
| Chlorophytum en pot, avec sa soucoupe                                                                                                   | quelques euros (non relevé)                                                                                        | Acheté déjà en pot                                                                                                                                                           |
| PLA pour le clip                                                                                                                        | déjà dans l’atelier                                                                                                | Quelques grammes                                                                                                                                                             |
| Verre doseur, bol et gobelet **en plastique** ; règle, feutre, ruban adhésif, gants de ménage, masque, chiffon, boîte support, assiette | maison                                                                                                             | Tous les récipients sont en plastique                                                                                                                                        |

Coût : **environ 60 €** (kit, piles, plateau, tuyau, plante), la micro:bit déjà possédée, plus le port.

## Rôles

| Moment                 | Enfant                                                                                                                          | Adulte                                                                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Achat, plante, terreau | Choisit la variété au magasin si possible, le nom et le coin                                                                    | Achète la plante en pot ; seul à manipuler le terreau (gants, masque, lavage des mains)                                                                                                                   |
| Coin de la plante      | Le choisit au sol ou à hauteur de table ; ne monte jamais sur un meuble                                                         | Vérifie qu’aucune prise n’est dessous ; si le coin est plus haut que la table : installe tout, sort et remet la pompe et le réservoir, sort et remet la micro:bit, pose les piles et appuie sur A le soir |
| Borniers de la pompe   | Regarde, nomme les fils                                                                                                         | Visse sur P13, carte sans piles (leçon 8)                                                                                                                                                                 |
| Pinces de la sonde     | Pince 3V, GND et 0 sur P1, interrupteur sur OFF, sans piles                                                                     | Vérifie avant le premier ON ; pince la sonde du gobelet sec (leçons 14, 16, 18)                                                                                                                           |
| Sonde dans la terre    | Lit les valeurs                                                                                                                 | Enfonce et déplace la sonde, avec des gants                                                                                                                                                               |
| Piles                  | Les pose sur OFF, mains sèches                                                                                                  | Vérifie le sens ; les retire en fin de séance ; aucune pile entre les leçons 19 et 21 ; piles retirées avant toute absence en service                                                                     |
| Programmer et envoyer  | Seul dans MakeCode, sans compte ni partage ; liste d’envoi                                                                      | À portée de voix ; relit les nombres au point 0                                                                                                                                                           |
| Essais de pompe        | Met sur ON quand l’adulte dit « vas-y » ; ne touche ni la pompe ni l’eau sur ON ; B si mains sèches                             | Vérifie les prises du plan de travail, tient le tuyau, compte les gorgées, vide le verre doseur, met sur OFF si besoin, sort la pompe sur OFF                                                             |
| Siphon                 | Remplit le tuyau en le plongeant, observe, mesure                                                                               | Coupe le tuyau d’essai, vérifie les prises, prépare le bol et le gobelet                                                                                                                                  |
| Clip imprimé           | Copilote, choisit la couleur et le côté, prédit                                                                                 | Dessine le fichier fixe, tranche, envoie sans lancer, lance depuis l’écran, retire et ébavure avec lunettes                                                                                               |
| Plateau et réservoir   | Mesure, calcule, installe, remplit à l’évier sur OFF, avec l’adulte                                                             | Vérifie le couvercle, le niveau et le volume ; change de plateau s’il le faut                                                                                                                             |
| Contrôle du jour, ON   | Fait le contrôle avec l’adulte                                                                                                  | Fait le contrôle, décide et met sur ON, une fois par jour ; OFF au coucher ; piles retirées avant une absence                                                                                             |
| Bouton A le soir       | Mains sèches, avant le OFF du coucher, sans toucher la pompe ni l’eau                                                           | À côté                                                                                                                                                                                                    |
| Contrôle de la semaine | Sur OFF, avec l’adulte : piles retirées par l’adulte, puis pompe sortie, soucoupe vidée, eau changée à l’évier, piles regardées | Le fait avec l’enfant                                                                                                                                                                                     |
| Incident               | Conduite d’arrêt ; ne cherche pas l’interrupteur                                                                                | Éteint, suit la liste des incidents et la fiche d’urgence                                                                                                                                                 |

## Sécurité

La consigne la plus prudente l’emporte. Chaque leçon donne son cadre en entier : elle ne renvoie jamais aux règles d’une autre leçon.

- **Présence d’un adulte éveillé, jamais « quelqu’un ».** La v2 disait encore, à la mise en service, « il arrose seul pendant que quelqu’un est à la maison » et « OFF quand personne n’est là ». C’est remplacé partout par la règle complète : allumé seulement quand un adulte est à la maison et éveillé, OFF au coucher, piles retirées avant toute absence.
- **Aucune garantie de protection.** Le programme ne suffit pas ; le plateau retient l’eau du réservoir si le programme ou la sonde se trompe, tant que le tuyau reste dans son clip ; ni l’un ni l’autre ne remplace la présence de l’adulte.
- **Cadre enfant des leçons sous tension**, dans une seule étape « Sécurité : la carte sous tension, l’eau à part » :
  - mains sèches et métal touché ;
  - l’eau dans son récipient, remplie à l’évier sur OFF, jamais versée câble branché ;
  - une seule source (jamais d’autre pile, de prise, rien sur le jack ni l’entrée solaire) ; OFF pour toucher piles et micro:bit ; USB seulement sur la micro:bit sortie ;
  - selon la leçon, la pompe sous l’eau avant ON et intouchable sur ON ;
  - le bouton B : **si la pompe tourne plus longtemps que la gorgée ou fait un bruit bizarre**, ou si de l’eau coule à côté sans toucher la carte, et **mains sèches seulement**, appuyer sur B, puis l’adulte met sur OFF ; mains mouillées ou eau sur la carte : conduite d’arrêt ; « On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. » À la leçon 14 seulement : « Aujourd’hui, B coupe seulement la gorgée en cours : moins de 10 secondes plus tard, la carte arrosera de nouveau, même si la croix s’affiche » ;
  - la terre jamais touchée ; écran et pause après 15 minutes ;
  - conduite d’arrêt mot pour mot, « C’est l’adulte qui éteint », pile qui coule ;
  - fin de séance OFF et piles retirées.
- **Cadre des leçons sans tension avec de l’eau** (11, 19, 20) : « Si de l’eau coule par terre, si quelque chose casse ou si tu te fais mal, arrête-toi et appelle l’adulte. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. »
- **Cadre adulte des leçons sous tension**, en deux étapes complètes :
  - l’alimentation et l’eau : préparations avant la séance, alcalines, une seule source, jack et solaire jamais, envoi micro:bit sortie, kit qui ne protège pas de l’eau, carte plus haute que l’eau avec boucle d’égouttement, pompe jamais à sec, piles retirées en fin de séance, piles usées (phrase reprise de `secret-code-box`), règles de service, contrôle du jour avant chaque ON et entretien de la semaine sur OFF, nombres de l’atelier, valeurs d’essai raccourcies annoncées comme telles, conduite en cas de redémarrage ;
  - les incidents et la reprise, écrits en entier.
- **Prises** : avant chaque essai à l’évier (leçons 9, 10, 11, 14, 16, 18), l’adulte vérifie qu’aucune prise, multiprise ni appareil branché n’est à portée d’éclaboussure ; sinon il débranche, ou fait l’essai ailleurs, le bol dans une bassine. Le coin de la plante n’a aucune prise, multiprise ni rallonge dessous.
- **Incidents** (liste de chaque leçon) : eau sur la carte ; chaleur, odeur, fumée ; **pompe qui grogne, chauffe, tourne sans eau ou ne s’arrête pas après la gorgée** (OFF, piles retirées, une pile chaude refroidie d’abord, puis pompe sortie) ; débordement ou eau dans le plateau ; eau qui atteint une prise (personne ne touche ni ne marche dans l’eau, disjoncteur, prise vérifiée par un électricien avant réemploi : **à confirmer par `fact-checker` et Aurélien**) ; pile qui a coulé et pile avalée (alignées sur `secret-code-box` : « sans attendre la fin », « quelle qu’elle soit ») ; pile avalée ; plante, terreau ou eau avalés ; animal (vétérinaire d’abord, ou CNITV, **numéro à lire sur cnitv.fr** et à recopier sur la fiche d’urgence) ; glissade ou récipient cassé.
- **Fiche d’urgence** : vérifiée dans la première étape adulte de la leçon 1, dont le titre la nomme (« Pour l’adulte, avant la séance : le matériel, la plante, le terreau et la fiche d’urgence »), pour garder la liste des incidents de la leçon 1 sous 4 000 caractères.
- **Reprise** : carte et piles sèches et froides, piles saines, fils, plateau sec, réservoir fermé et pompe couverte, sortie plus haute que le trait « niveau maximal », prises voisines sèches, fiche d’urgence affichée, mains sèches, nombres relus, OFF, USB débranché, adulte à côté.
- **Eau** : réservoir en plastique avec couvercle, plateau à rebord, carte hors du plateau et plus haute, sortie du tuyau plus haute que le trait « niveau maximal » (siphon) et du côté opposé à la sonde, eau du robinet seule, ni engrais, ni produit, ni billes d’eau. L’eau du réservoir ne se boit pas. Soucoupe vidée chaque semaine, sur OFF (moustique tigre). De l’eau dans le plateau est un incident : on n’allume pas.
- **Plante et terreau** : chlorophytum seul (liste fermée) ; on ne le mange jamais. Le kit est vendu pour du cresson qu’on mange : la leçon 1 dit, côté enfant et côté adulte, qu’ici on n’en fait pas. Terreau manipulé par l’adulte seul, gants et masque, lavage des mains au savon.
- **Impression** (leçon 12) : cadre de `my-first-print` en entier, plus la règle des petites pièces rangées tout de suite. **Le fichier du clip est dessiné par l’adulte**, après mesure du tuyau et du bord du pot : c’est un fichier fixe, la seule pièce imprimée.
- **Usage en service** : allumé seulement quand un adulte est à la maison et éveillé ; contrôle du jour avant le ON ; un ON par jour, par l’adulte ; OFF au coucher ; piles retirées avant toute sortie, même courte ; après une croix, pas de nouvel allumage avant le lendemain ni avant d’avoir trouvé la cause ; plus de 3 gorgées ou des gorgées trop rapprochées : OFF et programme relu ; bouton A le soir mains sèches, adulte à côté, avant le OFF ; manque d’eau et contrôle de la semaine : OFF, piles retirées, puis pompe sortie ; coin plus haut que la table : l’adulte fait les gestes au coin, et l’enfant ne monte jamais sur une chaise ni sur un meuble.
- **Vocabulaire** : ni « sûr », ni « sans danger », ni « safe » hors des titres « Safety », ni « étanche », ni « non toxique », ni « eau potable », ni « quelle que soit l’erreur », ni rien qui suggère un fonctionnement en l’absence de tous.

### Seuils et conduites proposés

Ces valeurs et ces conduites sont des **propositions à faire fixer par Aurélien** (ADR 0003 : les seuils et les conduites d’urgence relèvent de lui). Le texte présente les plafonds comme « les nombres de l’atelier ».

| Seuil ou conduite                | Proposé                                                                                                                   | Choix laissé à l’enfant |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Durée d’une gorgée               | 1000 ms au plus (au plus environ 28 mL)                                                                                   | 500 ou 1000 ms          |
| Période de mesure                | toutes les 10 minutes au plus souvent                                                                                     | 10 ou 30 minutes        |
| Attente entre deux arrosages     | 30 minutes au moins                                                                                                       | 30 ou 60 minutes        |
| Arrosages par allumage           | 3, puis la croix et le blocage                                                                                            | —                       |
| Arrêt                            | bouton B : pompe coupée, compte mis à 3                                                                                   | —                       |
| Allumages                        | un par jour, par l’adulte, après le contrôle du jour ; OFF au coucher ; après une croix, pas avant le lendemain           | —                       |
| Distance entre la carte et l’eau | 15 cm au moins, carte plus haute que l’eau (habitude d’atelier, sans valeur fabricant)                                    | —                       |
| Plateau                          | la moitié de son volume calculé dépasse le volume du réservoir (règle de l’auteur)                                        | —                       |
| Valeurs d’essai                  | mesure 10 s, attente 30 s (1 min proposée en v1, réduite en v2 pour la durée), seulement pompe dans le bol, adulte à côté | —                       |
| Eau sur une prise                | personne ne touche, disjoncteur, électricien avant réemploi                                                               | —                       |
| Animal                           | vétérinaire d’abord, ou CNITV (numéro sur cnitv.fr)                                                                       | —                       |
| Absence                          | piles retirées avant toute sortie, même courte                                                                            | —                       |
| Redémarrage de la carte          | OFF, piles retirées, pas de nouvel allumage avec ces piles                                                                | —                       |
| Pompe qui ne s’arrête pas        | B si mains sèches, puis l’adulte met sur OFF ; ligne d’incident                                                           | —                       |

## Écarts avec l’étude et les arbitrages

À faire approuver par Aurélien.

1. **21 leçons au lieu de 13** : trois découpages en v1, trois en v2, un en v3, un en v5 (voir « Découpages »). `conductExcept` compte 10 leçons.
2. **Découpage de la leçon des trois gorgées (v2)** : écrire tout le programme (compteur, croix, B) puis l’essayer, au lieu de « compter les gorgées » puis « le bouton B et la croix ».
3. **Bouton B dès la leçon 8**, avec « OFF et la croix ».
4. **Pas de variable `stopped`** : l’état « arrêtée » est `waterings ≥ 3`, et B met `waterings` à 3. La leçon explique pourquoi.
5. **Pas de `Math.min` ni de constantes** : l’adulte relit les nombres avant chaque envoi (point 0).
6. **Comparaison `<` au lieu de `<=`** : c’est le bloc déjà connu de la veilleuse.
7. **Motif de la mesure espacée (leçon 7)** : la terre sèche en jours, une carte qui décide souvent peut se tromper souvent, et la sonde, sur le 3V (décision 5A), s’use tant que la carte est allumée.
8. **Volume du plateau calculé** au lieu d’un remplissage au verre doseur.
9. **Tuyau de 30 cm pour le siphon**, essai sans pompe ni carte.
10. **Ruban « jamais »** sur le jack et l’entrée solaire.
11. **CNITV** : horaires gardés (« tous les jours »), numéro retiré du texte (« numéro sur cnitv.fr, à recopier sur la fiche d’urgence »).
12. **Consigne B à la leçon 21** : « à côté du réservoir, du plateau ou du pot » au lieu de « du bol, du verre doseur ou du pot ».
13. **Suggestion pédagogique S4 de la v2** : seul « ou dessine la tienne avec « montrer LEDs » » est gardé, en leçon 2.
14. **Leçon 16** : la prédiction est remplacée par le choix de l’ordre des essais, pour garder la leçon sous 20 minutes ; les deux essais se terminent par le vidage du verre doseur.
15. **Leçon 14** : son choix est une prédiction de l’eau de deux gorgées, en mL, à partir de la gorgée notée à la leçon 10, comparée au verre doseur ; le choix de l’icône est resté dans la leçon 13.
16. **Ordre « OFF, piles retirées, puis pompe sortie » (v4, étendu en v6)** : en fin d’essai dans les leçons 9, 10, 14, 16 et 18, dans les règles de service (manque d’eau, contrôle de la semaine, aussi dans la note adulte de chaque leçon sous tension) et dans la ligne d’incident « pompe qui grogne… » des 20 listes d’incidents (une pile chaude : on attend d’abord qu’elle refroidisse). C’est le plus prudent : aucune pompe hors de l’eau avec des piles en place. **À confirmer par Aurélien** ; s’il refuse, restreindre cette décision aux fins d’essai.
17. **Installation du bol avant la séance (v4)** : aux leçons 14, 16 et 18, l’adulte installe le bol, la pompe, le verre doseur et le gobelet avant la séance, carte sans piles.

## Décisions à confirmer

Ligne appliquée par défaut : **1A 2A 3A 4A 5A 6A 7A 8A 9A 10A 11A**, avec le découpage en 21 leçons sous 7A.

| #   | Sujet                                      | Par défaut                                                                                                                                         | Si Aurélien choisit autrement                                                                                                                                            |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Âge et surveillance                        | A : `minAge` 11 ; à 10 ans, pas de publication sans décision. « Supervised » (Fondation micro:bit) lu comme « un adulte éveillé dans le logement » | B (10 ans, l’adulte fait tout le câblage) : `audience.minAge` et la ligne du test passent à 10. Surveillance dans la pièce : leçons 20 et 21 et notes adultes à réécrire |
| 2   | Seuils et conduites                        | A : tableau « Seuils et conduites proposés »                                                                                                       | Autres plafonds : choix des leçons 7, 10 et 17, note adulte, point 0 et quiz à changer                                                                                   |
| 3   | Plante                                     | A : chlorophytum acheté en pot, jamais mangé ; la serre ne sert pas                                                                                | B (cresson semé, jamais mangé) : leçon 1, notes adultes, réservoir et disposition à revoir                                                                               |
| 4   | Qui visse les borniers                     | A : l’adulte, carte sans piles, l’enfant regarde (leçon 8)                                                                                         | B (l’enfant visse) : une étape de plus à la leçon 8                                                                                                                      |
| 5   | Sonde alimentée par une broche             | A : sonde sur le 3V, une sonde de rechange                                                                                                         | B (P2 mise à 1 pendant la mesure) : une leçon de plus après la leçon 7                                                                                                   |
| 6   | Place de la carte                          | A : hors du plateau, plus haute, à 15 cm au moins, boucle d’égouttement                                                                            | B (disposition du kit) : leçons 19 à 21 et notes adultes à réécrire                                                                                                      |
| 7   | Nombre de leçons                           | A : une nouveauté par leçon ; 21 leçons après découpage                                                                                            | Moins de leçons : fusions impossibles sous 20 minutes sans retirer de consigne                                                                                           |
| 8   | Réservoir                                  | A : boîte alimentaire opaque de 0,5 L, couvercle percé, marquée « réservoir »                                                                      | B (bac du kit) : volume à mesurer, plateau à revoir                                                                                                                      |
| 9   | Liste des plantes                          | A : chlorophytum seul                                                                                                                              | B : fiches ASPCA de chaque plante, et la ligne « sève » des incidents à ajouter                                                                                          |
| 10  | Reprise après incident                     | A : écrite en entier dans chaque leçon                                                                                                             | B (renvoi à la leçon 1) : contraire à la règle du cadre complet                                                                                                          |
| 11  | Avertissement « eau » dans `circuit.check` | A : rien à changer au code                                                                                                                         | B ou C : une tranche de développement à part                                                                                                                             |

Autres points à trancher :

1. **Âge du profil** : 10 ou 11 ans, à confirmer par `GET /api/v1/me`.
2. **Les 21 leçons**, les découpages de la v3 (leçons 13 et 14) et de la v5 (leçons 5 et 6), et les dix leçons de `conductExcept`.
3. **Conduite « eau sur une prise »** : à confirmer par `fact-checker` et Aurélien.
4. **Numéro du CNITV** : à confirmer par Aurélien. Le texte renvoie à cnitv.fr ; seules des sources secondaires donnent un numéro, et la ligne d’urgence serait peut-être réservée aux vétérinaires.
5. **Fils trop courts** pour 15 cm entre la carte et l’eau : le texte dit de ne rien rallonger et d’arrêter la séance.

## À vérifier en séance réelle

1. **Contenu de la boîte 5699** : y a-t-il un tuyau ? Diamètre de la sortie de la pompe. Longueur des fils de la pompe et des câbles crocodile : permettent-ils 15 cm entre la carte et l’eau ?
2. **Libellés des pastilles** de la Mini Prong (3V, GND, 0) et de la carte (P1, 3V, GND), position de l’interrupteur, sens d’enfichage de la micro:bit et sens des fils de la pompe sur P13.
3. **Pompe sur les 3 AA** : elle démarre, et la micro:bit ne redémarre pas au démarrage de la pompe. Si elle redémarre (icône de départ qui revient), la conduite des notes adultes s’applique ; il faudra alors revoir le parcours, car le compte de gorgées repart à zéro.
4. **Débit réel** au verre doseur, sortie à la hauteur du bord du pot, pour 0,5 et 1 s.
5. **Siphon** : réservoir plein, sortie dans le clip, pompe arrêtée : l’eau s’arrête-t-elle tout de suite ?
6. **Hauteur du réservoir** : 3 gorgées par jour pendant une semaine peuvent dépasser 0,5 L. La pompe reste-t-elle couverte jusqu’au contrôle du jour ? Faut-il un trait « niveau minimal » ?
7. **Volume du plateau** calculé, comparé à un essai à l’eau dans la douche.
8. **Valeurs de la Mini Prong** sur la 5697 : terre sèche, terre mouillée, sonde à l’air ; le sens (plus bas = plus sec ?).
9. **Simulateur** : réglage analogique sur P1 et **sa valeur de départ** (si elle vaut 0, la leçon 15 démarre son compte aussitôt) ; le simulateur démarre-t-il avec l’extension Kitronik (leçons 8, 13, 15, 17) ? Le bouton de relance du simulateur (leçon 15).
10. **Libellés de MakeCode à vérifier à l’écran** : « lire la broche analogique P1 », « tracer le graphique de … jusqu’à … », « sur le logo appuyé », A + B dans la liste de « lorsque le bouton A est pressé », « Créer une variable... », « Créer une fonction... », « Terminé », « appel water », « modifier … de 1 », « temps d’exécution (ms) » sous « plus », « chaque 500 ms », « effacer l’écran » sous Base › plus, « montrer LEDs » ; l’extension trouvée en cherchant greenhouse ; la sous-catégorie Inputs/Outputs et le groupe High Power Outputs ; l’interrupteur ON/OFF du bloc Kitronik, peut-être traduit ; le + du bloc.
11. **Programme de référence** dans le simulateur puis sur la carte : pompe à l’arrêt au démarrage ; croix après 3 gorgées ; B pendant la pause de `water` ; première gorgée après l’attente. L’exécution de « chaque … ms » juste après le démarrage est confirmée par la source, pas encore essayée.
12. **Une journée de service** avec une mesure toutes les 10 minutes : piles, écran, sonde.
13. **Clip imprimé** : tient-il sur le bord du pot ? Le tuyau ne fouette-t-il pas au démarrage de la pompe ?
14. **Ruban « jamais »** : tient-il, gêne-t-il l’interrupteur ?
15. **Durée réelle de chaque leçon**, d’abord `check-before-switching-on` (19,0, dont le **temps d’écriture des mots-clés** dans le carnet), `prepare-the-tray` (19,0, avec les mesures arrondies au centimètre en dessous) et `install-and-watch` (18,4), et le temps réel d’un envoi complet.
16. Le **stock et le prix** du kit le jour de l’achat, et le port.

## Contrôles faits

- `course.json` validé contre `courseSourceSchema`, et les 21 quiz contre `quizSourceSchema`, avec les schémas de `@promethee/contracts`.
- Règles du bloc « workshop courses safety frame » rejouées : `audience` `{ minAge: 11 }`, première leçon `meet-my-plant`, « fiche d’urgence » et « emergency sheet » dans un titre de la leçon 1, une étape « Sécurité » par leçon, dernière consigne « Résultat attendu. », `minutes` ≤ 20, pas de « 50 °C », `circuitStopConduct` en français et en anglais dans les onze leçons hors `conductExcept`.
- Règles de `quiz-citations.test.ts` rejouées : chaque citation de prompt, d’explication et de bonne réponse se retrouve mot pour mot dans le parcours, et même dans la leçon du quiz.
- Parité FR/EN : même nombre d’étapes, de paragraphes et de lignes par étape, mêmes nombres dans chaque étape, titre et résumé.
- Vocabulaire proscrit absent du parcours et des quiz, « quelle que soit l’erreur », « personne n’est là » et « quelqu’un est à la maison » compris.
- Consignes longues : la plus longue fait 3 820 caractères, sous la limite de 4 000.
- Aucun schéma : les figures sont à demander à `illustrator` après l’essai réel.

## Publication

C’est un **nouveau parcours** : ni `--extend` ni `--revise-from`. Il faut d’abord verser le dossier dans `content/plant-watering/`, ajouter sa ligne au bloc « workshop courses safety frame » de `content-sources.test.ts`, et l’inscrire dans `content/tools.json` s’il enseigne un logiciel déjà listé (le trancheur, à la leçon 12). Ne jamais lancer `pnpm content:publish` sans le GO d’Aurélien.

## Sources

Consultées le 31/12/2026.

Kitronik et matériel :

- [Kitronik 5699, Smart Greenhouse Kit](https://kitronik.co.uk/products/5699-kitronik-smart-greenhouse-kit) : « Age 11+ », alimentation 3 × AA, prix, stock ; [fiche 5699](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/2615/5699_Web.pdf) : contenu, « This kit is not waterproof. If you get the board wet, please turn off and allow to fully dry », cresson.
- [Kitronik 5697, carte environnementale](https://kitronik.co.uk/products/5697-kitronik-environmental-board-for-bbc-micro-bit) et sa [fiche technique](https://resources.kitronik.co.uk/pdf/5697-kitronik-environmental-board-for-bbc-micro-bit-datasheet.pdf) : 3 × AA ou jack 5 V max, alimentation régulée de la micro:bit, sorties de puissance à la tension des piles, entrée solaire.
- [Entrée solaire de la serre](https://kitronik.co.uk/blogs/resources/green-energy-adding-a-solar-panel-to-the-kitronik-smart-greenhouse).
- [Pompe 25110](https://kitronik.co.uk/products/25110-3v-vertical-submersible-water-pump) : 3 V, « 100L/H at 4.5V », à garder immergée.
- [Conseils de sécurité de la Mini Prong](https://resources.kitronik.co.uk/pdf/mini-prong-general-safety-advice.pdf).
- Extension [`pxt-kitronik-smart-greenhouse`](https://github.com/KitronikLtd/pxt-kitronik-smart-greenhouse) v1.3.9, `main.ts` (bloc « turn high power P13 », sous-catégorie « Inputs/Outputs », groupe « High Power Outputs », catégorie « Greenhouse ») et [tutoriel Auto-watering](https://github.com/KitronikLtd/pxt-kitronik-smart-greenhouse/blob/master/c_AutoWateringTutorial.md) (Mini Prong 3V, GND et 0 sur P1 ; « turn high power P13 ON » ; « a lower value means drier soil »).
- [`pxt`, `field_toggle_onoff.ts`](https://github.com/microsoft/pxt/blob/master/pxtblocks/fields/field_toggle_onoff.ts) : libellés « ON » et « OFF » de l’interrupteur du bloc.
- Revendeurs : [Gotronic](https://gotronic.fr/download-product-page/32971), [RS France](https://fr.rs-online.com/web/p/complements-bbc-micro-bit/2108773), [Farnell France](https://fr.farnell.com/kitronik/5699/kit-serre-intelligente-bbc-micro/dp/3922036).
- Pompes à sec : [ShillehTek](https://shillehtek.com/blogs/shillehtek-product-manuals/mini-submersible-water-pump-3-5v-arduino-raspberry-manual), [Vittascience](https://en.vittascience.com/shop/257/Automatic%20watering%20pack) (« Do not use when empty »).
- Siphon : [Pimoroni, Auto-watering with Grow](https://learn-new.pimoroni.com/article/auto-watering-with-grow).

micro:bit et MakeCode :

- [Alimentation](https://tech.microbit.org/hardware/powersupply/), [connecteur](https://tech.microbit.org/hardware/edgeconnector/), [consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance/) (« Do not leave your BBC micro:bit plugged into a computer or any other device unsupervised », « Do not try to charge normal (non-rechargeable) batteries »).
- [Soil moisture](https://makecode.microbit.org/projects/soil-moisture/code), [cours UCP, mise en place](https://makecode.microbit.org/courses/ucp-science/soil-moisture/setup-procedure), [Plant watering](https://makecode.microbit.org/projects/plant-watering/code), [every interval](https://makecode.microbit.org/reference/loops/every-interval), [running time](https://makecode.microbit.org/reference/input/running-time), [`pxt-microbit`, `libs/core/loops.ts`](https://github.com/microsoft/pxt-microbit/blob/master/libs/core/loops.ts) (`everyInterval` exécute sa fonction avant la première pause).
- Libellés français vérifiés dans les parcours publiés : « sur le logo appuyé » (`microbit-instrument`, `secret-code-box`), « Créer une variable... » (`secret-code-box`).
- Piles usées : phrase reprise mot pour mot de `content/secret-code-box/course.json` ; [règlement (UE) 2023/1542, art. 62](https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:32023R1542) et [service-public.gouv.fr](https://www.service-public.gouv.fr/particuliers/vosdroits/F35212).

Plantes, terreau, eau, électricité :

- [ASPCA, spider plant](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/spider-plant) ; [ASPCA, lys](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/easter-lily).
- Plantes à risque : [FREDON Centre-Val de Loire, arrêté du 4/09/2020](https://www.fredon.fr/cvl/sites/default/files/2026%20Les%20plantes%20%C3%A0%20risques%20pour%20la%20sant%C3%A9%20humaine.pdf), [plantes-risque.info](https://plantes-risque.info/risques/contact/), [CAP Hauts-de-France](https://www.cap.chu-lille.fr/wp-content/uploads/sites/18/2021/05/CAP-plantes.pdf).
- [CNITV](https://www.cnitv.fr/) : 8 h 30 à minuit, tous les jours, vétérinaire d’abord. Le parcours renvoie au site pour le numéro, à recopier sur la fiche d’urgence.
- Eau sur une prise (sources secondaires, à confirmer) : [Matmut](https://www.matmut.fr/assurance/habitation/conseils/branchement-electrique-et-risque-incendie), [Izi by EDF](https://izi-by-edf.fr/blog/prise-comment-secher), [Engie](https://particuliers.engie.fr/economies-energie/conseils-equipements-chauffage/conseils-sante-securite/conseils-prevention-risques-electriques).
- Terreau : [WA Health, Legionella and garden soils](https://www.health.wa.gov.au/en/Articles/J_M/Legionella-control/Legionella-and-garden-soils).
- Moustique tigre : [ARS Île-de-France](https://www.iledefrance.ars.sante.fr/lutte-contre-le-moustique-tigre-en-ile-de-france-surveillance-et-gestes-de-prevention).
- Billes d’eau : [PIRG, relayant la CPSC](https://pirg.org/articles/water-beads-15-years-after-first-child-injury-new-rules-offer-some-protection/).
- Arrosage et racines : [RHS, plante d’intérieur malade](https://www.rhs.org.uk/plants/types/houseplants/how-to-help-a-poorly-houseplant), [RHS, guide des plantes d’intérieur](https://www.rhs.org.uk/plants/types/houseplants/growing-guide).

Impression :

- [Prusa, impressions étanches](https://help.prusa3d.com/article/watertight-prints_112324) ; [Moreno Nieto et al., _Polymers_ 2021](https://www.mdpi.com/2073-4360/13/7/1036) (absorption d’eau du PLA et du PETG).
- Cadre de l’atelier : `content/my-first-print/course.json`.

Non vérifiés, écrits avec prudence : durée de séchage d’une carte mouillée (Kitronik dit seulement « allow to fully dry ») ; terreau déconseillé aux personnes fragiles des poumons ou immunodéprimées ; transpiration des feuilles ; « l’eau la refroidit et l’aide à tourner » pour la pompe ; « la terre d’un pot sèche en plusieurs jours » ; usure de la sonde tant que la carte est allumée (déduite de la décision 5A) ; « une pince peut sauter et toucher une autre pastille » (quiz) ; « le terreau peut porter des bactéries » (quiz, appuyé indirectement par WA Health).
