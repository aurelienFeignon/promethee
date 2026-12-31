# Ma mini-borne d’arcade (`pi-arcade`)

Statut : **non publié**. Brouillon à relire par `pedagogy-reviewer`, `safety-reviewer` et `fact-checker` avant toute publication, et dont deux conduites d’urgence attendent une relecture santé (voir plus bas). La publication reste une décision d’Aurélien.

L’enfant invente un petit jeu d’arcade original, le programme en Python avec Pygame Zero dans Thonny, sur le Raspberry Pi 3 et le Touch Display 2 du parcours « Mon générateur de tenues », puis le joue avec deux boutons d’arcade montés dans un pupitre imprimé en PLA. Le jeu n’a ni points, ni record, ni hasard, ni son, ni clignotement. Une manche dure un temps fixe, puis l’écran propose Jouer ou Arrêter, deux choix de même poids. Un minuteur de séance, présenté comme un rituel, rappelle la pause. C’est l’adulte qui tient la limite de 15 minutes.

## Public

- `audience` : `{"minAge": 11}`, sans `maxAge`.
- Le brief donne « 10-11 ans ». La décision d’Aurélien du 23/12 indique un enfant de **10 ans**. Avec `minAge` à 11, option prudente retenue par l’arbitrage, le parcours ne lui est pas proposé sans GO d’Aurélien. Abaisser `minAge` à 10 est sa décision, à prendre avant la première publication, après lecture de la valeur `age` renvoyée par `GET /api/v1/me` pour le compte de l’enfant.
- Lecture : phrases courtes, un verbe d’action par étape. Chaque terme nouveau est défini à sa première apparition (pixel, coordonnée, boucle de jeu, état, collision, liste, commentaire, GPIO, masse, microswitch, cosse, éprouvette, jeu mécanique, `==`, `!=`, `>=`, `and`, `or`, `else`).

## Prérequis

Conseillés, et cités dans le résumé du parcours :

- « Mon générateur de tenues » : Pi, écran, Thonny, Python, `command=`, `global` ;
- « Ma première impression » : cadre d’impression et fiche d’urgence ;
- la leçon « Les règles de sécurité électrique » du parcours « Électronique — Les fondamentaux ».

Le parcours réutilise le Pi et l’écran du générateur sans rien y démonter.

## Plan

23 leçons en 7 modules. Durée estimée de chaque leçon, en français et en anglais = mots lus par l’enfant / 100 + frappe à 40 caractères par minute + gestes.

- La frappe compte les caractères des lignes tapées et des chiffres changés pendant les essais : 147 caractères pour `gentle-end` (141 de code et 6 chiffres), 109 pour `one-round`.
- Les mots comptent le titre, le résumé, les titres et les consignes d’étapes, lignes de code comprises. Ils excluent les étapes et les paragraphes « Pour l’adulte » (« For the adult » en anglais). Selon la méthode de comptage, le total varie de ±10 mots, soit ±0,1 minute.
- Dans les leçons branchées, les gestes comptent 2 minutes de démarrage du Pi et 0,5 minute pour ouvrir Thonny et le fichier. S’y ajoutent : lancer et corriger 2 min, pause d’écran et arrêt 1 min, « Raconte » 1 min, puis les gestes propres à la leçon.
- Le quiz n’est pas compté.

Toutes les leçons tiennent en 18 minutes estimées au plus, dans les deux langues, avec la méthode ci-dessus. Les plus longues arrivent à 18,00 : `first-window`, `move-with-keys`, `my-columns`, `gentle-end`, `calm-second`, `time-for-a-break`. Avec 10 mots de plus, ces leçons et `print-my-console`, `wire-my-buttons`, `game-state`, `stop-button`, `play-again`, `equal-choices` dépasseraient 18 minutes de 0,1 au plus. Total estimé : environ 6 h 40 dans les deux langues, quiz non compris (399,29 min en français, 400,33 min en anglais).

| N°  | Module           | Leçon               | Titre                              | Branchée | `minutes` | Mots FR | Mots EN | Frappe              | Gestes (min) | Durée FR (min) | Durée EN (min) |
| --- | ---------------- | ------------------- | ---------------------------------- | -------- | --------- | ------- | ------- | ------------------- | ------------ | -------------- | -------------- |
| 1   | invent-my-game   | `my-game-idea`      | Mon idée de jeu                    | non      | 20        | 566     | 547     | 0 car. (0,00 min)   | 12,00        | 17,66          | 17,47          |
| 2   | first-screen     | `first-window`      | Ma première fenêtre de jeu         | oui      | 20        | 640     | 638     | 104 car. (2,60 min) | 9,00         | 18,00          | 17,98          |
| 3   | first-screen     | `squares-to-pixels` | De mes carreaux aux pixels         | non      | 20        | 385     | 364     | 0 car. (0,00 min)   | 10,50        | 14,35          | 14,14          |
| 4   | first-screen     | `draw-my-hero`      | Mon héros en formes                | oui      | 20        | 601     | 621     | 161 car. (4,03 min) | 7,50         | 17,54          | 17,73          |
| 5   | first-screen     | `move-with-keys`    | Bouger avec les flèches            | oui      | 20        | 579     | 580     | 188 car. (4,70 min) | 7,50         | 17,99          | 18,00          |
| 6   | my-console       | `print-my-console`  | Imprimer mon pupitre               | non      | 20        | 692     | 697     | 0 car. (0,00 min)   | 11,00        | 17,92          | 17,97          |
| 7   | my-console       | `mount-my-buttons`  | Monter mes boutons                 | non      | 20        | 563     | 588     | 0 car. (0,00 min)   | 10,50        | 16,13          | 16,38          |
| 8   | my-console       | `wire-my-buttons`   | Relier mes boutons au Pi débranché | non      | 20        | 691     | 699     | 0 car. (0,00 min)   | 11,00        | 17,91          | 17,99          |
| 9   | my-buttons       | `buttons-move-hero` | Mes boutons font bouger mon héros  | oui      | 20        | 628     | 638     | 128 car. (3,20 min) | 7,00         | 16,48          | 16,58          |
| 10  | game-rules       | `something-falls`   | Ce qui tombe                       | oui      | 20        | 636     | 645     | 154 car. (3,85 min) | 7,50         | 17,71          | 17,80          |
| 11  | game-rules       | `my-list`           | Ma liste de colonnes               | oui      | 20        | 538     | 558     | 77 car. (1,93 min)  | 7,50         | 14,80          | 15,00          |
| 12  | game-rules       | `my-columns`        | Mes colonnes, sans hasard          | oui      | 20        | 586     | 587     | 185 car. (4,62 min) | 7,50         | 17,98          | 18,00          |
| 13  | game-rules       | `my-two-colours`    | Les deux couleurs de mon héros     | oui      | 20        | 530     | 535     | 151 car. (3,77 min) | 8,50         | 17,57          | 17,62          |
| 14  | game-rules       | `catch-or-dodge`    | Attraper ou éviter                 | oui      | 20        | 613     | 630     | 143 car. (3,58 min) | 7,00         | 16,70          | 16,88          |
| 15  | my-rounds        | `game-state`        | L’état de mon jeu                  | oui      | 20        | 603     | 606     | 157 car. (3,92 min) | 8,00         | 17,95          | 17,98          |
| 16  | my-rounds        | `one-round`         | Le minuteur de ma manche           | oui      | 20        | 660     | 659     | 109 car. (2,73 min) | 8,00         | 17,32          | 17,31          |
| 17  | my-rounds        | `gentle-end`        | Une fin en douceur                 | oui      | 20        | 632     | 630     | 147 car. (3,67 min) | 8,00         | 18,00          | 17,98          |
| 18  | my-rounds        | `stop-button`       | Mon bouton Arrêter                 | oui      | 20        | 566     | 575     | 168 car. (4,20 min) | 8,00         | 17,86          | 17,95          |
| 19  | my-rounds        | `calm-second`       | Une seconde de calme               | oui      | 20        | 603     | 612     | 155 car. (3,88 min) | 8,00         | 17,91          | 18,00          |
| 20  | replay-and-break | `play-again`        | Mon bouton Jouer                   | oui      | 20        | 556     | 560     | 173 car. (4,33 min) | 8,00         | 17,88          | 17,93          |
| 21  | replay-and-break | `equal-choices`     | Deux choix de même poids           | oui      | 20        | 609     | 616     | 173 car. (4,33 min) | 7,50         | 17,91          | 17,98          |
| 22  | replay-and-break | `break-screen`      | Mon écran de pause                 | oui      | 20        | 566     | 561     | 162 car. (4,05 min) | 8,00         | 17,71          | 17,66          |
| 23  | replay-and-break | `time-for-a-break`  | Le minuteur de pause               | oui      | 20        | 636     | 637     | 105 car. (2,62 min) | 9,00         | 17,98          | 18,00          |

Modules : `invent-my-game` « Inventer mon jeu », `first-screen` « Mon premier écran », `my-console` « Mon pupitre », `my-buttons` « Mes boutons », `game-rules` « Les règles de mon jeu », `my-rounds` « Mes manches », `replay-and-break` « Rejouer et faire une pause ».

Nouveauté et choix de chaque leçon :

| N°  | Nouveauté                                                                                                                  | Choix de l’enfant                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1   | Un jeu = héros, but, règle, fin ; écran sur papier de 10 × 16 carreaux                                                     | Thème, héros, objet, attraper ou éviter, couleurs, nom     |
| 2   | Pygame Zero, `draw()`, pixels, fenêtre de 600 × 960                                                                        | Fond sombre, nom du jeu                                    |
| 3   | Coordonnées, (0, 0) en haut à gauche, 1 carreau = 60 px (sur papier)                                                       | Colonne de départ, 5 colonnes de chute, écran de fin juste |
| 4   | `Rect` et formes pleines                                                                                                   | Couleurs                                                   |
| 5   | Boucle de jeu `update()`                                                                                                   | Vitesse du héros (3, 6 ou 10)                              |
| 6   | Éprouvette et jeu mécanique, plaque de 160 × 100 × 3 mm                                                                    | Trou A ou B, écart de 60, 80 ou 100 mm, couleur du PLA     |
| 7   | Microswitch, cosses COM et NO                                                                                              | Côté et couleur des fils (jamais rouge)                    |
| 8   | Connecteur GPIO, masse, comptage des rangs depuis la broche 40                                                             | Ordre de pose des fils                                     |
| 9   | gpiozero, `Button`, `is_pressed`, numéros GPIO                                                                             | Garder ou non le clavier                                   |
| 10  | Chute, commentaire `#`, réglages de l’adulte, `min()`                                                                      | Vitesse de chute (2 à 8)                                   |
| 11  | Liste, place comptée depuis 0                                                                                              | Ordre de la liste                                          |
| 12  | Fonction `drop_thing()` qui suit la liste, `len()`, `==`                                                                   | 5 ou 6 colonnes                                            |
| 13  | Couleurs rangées dans des variables                                                                                        | Deuxième couleur                                           |
| 14  | Collision `colliderect`, `else`                                                                                            | Attraper ou éviter                                         |
| 15  | Variable d’état `state`, `!=`, `return`                                                                                    | Texte de fin                                               |
| 16  | Minuteur `clock.schedule` ; `THING_SPEED = 0` pendant la leçon                                                             | Durée de manche (30, 60 ou 90 s)                           |
| 17  | `time.monotonic()`, `last_change` : l’écran de fin attend une seconde après un changement de couleur (attente fixe, `< 1`) | Nom de la règle de fin en douceur                          |
| 18  | `and`, `exit()`                                                                                                            | Bouton Arrêter (gauche ou droit)                           |
| 19  | Attente d’une seconde et des boutons relâchés                                                                              | Attente de 1 ou 2 s                                        |
| 20  | Fonction `start_round()`                                                                                                   | Jouer ou arrêter                                           |
| 21  | Écran qui pousse ou qui laisse choisir, cadres identiques                                                                  | Mot pour rejouer                                           |
| 22  | Début de séance `session_start`, écran de pause                                                                            | Texte de pause                                             |
| 23  | Pause de fin de séance, `>=`                                                                                               | Durée de séance (5, 10 ou 15 min) avec l’adulte            |

### `conductExcept`

Dans les leçons où le Pi n’est pas branché, la conduite d’arrêt n’est pas exigée mot pour mot : `my-game-idea`, `squares-to-pixels`, `print-my-console`, `mount-my-buttons` et `wire-my-buttons`. Les 18 autres la contiennent, en français (« ne touche plus rien, éloigne-toi et appelle l’adulte ») et en anglais (« stop touching anything, move away and call the adult »).

Si le test « workshop courses safety frame » de `content-sources.test.ts` doit couvrir ce parcours, la ligne à ajouter est la suivante. La nouvelle leçon `gentle-end` est branchée : `conductExcept` ne change pas.

`{ folder: 'pi-arcade', firstLesson: 'my-game-idea', maxMinutes: 20, minAge: 11, conductExcept: ['my-game-idea', 'squares-to-pixels', 'print-my-console', 'mount-my-buttons', 'wire-my-buttons'] }`

## Programme de référence

Voici le programme complet après la leçon 23, en version française. La version anglaise ne change que les textes affichés : « My game », « Round over », « Stop », « Play », « Break! Stand up. ».

Je l’ai reconstruit leçon par leçon en appliquant chaque consigne telle qu’elle est écrite. Le script refuse toute ancre qui vise plusieurs lignes, sauf si la consigne nomme la fonction (« Dans update() ») ou précise « au bord gauche ». Il y a une version par leçon qui modifie le programme (leçons 2, 4, 5 et 9 à 23), soit 18 versions par langue : les 36 compilent avec `py_compile`, et le code est le même en français et en anglais, aux textes affichés près. Je les ai ensuite exécutées avec des imitations de Pygame Zero et de gpiozero :

- la manche finit au temps voulu ;
- aucun choix n’est pris tant qu’un bouton est tenu ;
- Jouer relance et Arrêter ferme ;
- la pause arrive après la séance, les boutons sont ignorés et le jeu se ferme 30 s plus tard ;
- la couleur du héros change au plus toutes les 1,75 s, à la vitesse maximale ;
- deux changements d’écran sont toujours séparés d’au moins une seconde ;
- un changement de couleur et un changement d’écran sont toujours séparés d’au moins une seconde : collision 0,02, 0,1, 0,5 ou 0,95 s avant la fin de la manche, dans les versions 17, 19, 20 et 23, et collision juste avant la pause de fin de séance ;
- version 16 avec `THING_SPEED = 0` : aucune collision possible, même en poursuivant l’objet ;
- version 17, essai tel qu’écrit (`THING_SPEED = 2`, `< 5` dans la ligne if, `ROUND_SECONDS = 10`, premier objet touché, quelle que soit la place de départ du héros) : la couleur change vers 7 s ; code juste, l’écran de fin arrive 5,98 s après, et aucun second objet n’arrive avant la fin (le suivant atteindrait le héros vers 14 s, la fin est à 13 s) ; code faux (`global` sans `last_change`, ligne `last_change = time.monotonic()` absente, ou `if` placé après `state = "round_over"`), il arrive 2,98 s après, donc moins de 5 s : l’enfant appelle l’adulte ;
- version 17, essai à `< 5`, si l’enfant attrape encore l’objet (vitesses 3 à 8, cas que la vitesse 2 évite) : la manche ne finit pas ; conduite écrite : « ou pas avant 20 », fermer la fenêtre et appeler l’adulte, et la note adulte fait fermer la fenêtre puis remettre `< 1` ;
- version 17 avec `< 1` : l’écran de fin arrive au moins 1 s après la couleur ;
- l’enfant attrape chaque objet au-delà de la fin de la manche, à la vitesse 8 (une prise toutes les 1,75 s environ, 120 décalages de la fin, versions 17 et 23) : la manche finit au plus 2 s plus tard ;
- en leçon 22, l’essai `state = "pause"` dans `start_round()` affiche bien le texte de pause.

La version de la leçon 16 n’a pas encore cette protection : pendant cette leçon, THING_SPEED vaut 0, l’objet ne tombe pas et la couleur ne peut pas changer. La note adulte interdit toute séance de jeu hors leçon tant que l’essai de la leçon 17 n’a pas montré l’attente. La leçon 17 fait remettre la vitesse du carnet.

Deux limites à connaître :

- la borne du report (au plus 2 s) suppose `MAX_THING_SPEED` = 8. Au-delà d’environ 13 pixels par image, deux prises seraient séparées de moins d’une seconde, et le report pourrait durer sans fin ;
- avec une attente plus grande que `< 1`, une manche où l’enfant attrape chaque objet peut ne jamais finir : l’option « 2 secondes » est retirée, et l’essai à `< 5` se fait à la vitesse 2, sur le premier objet seulement, suivi du retour à `< 1` et à la vitesse du carnet, que le Résultat attendu et la note adulte font vérifier.

Le point de départ de `time.monotonic()` n’est pas défini par Python. Sur Raspberry Pi OS, il compte depuis le démarrage : la comparaison avec `last_change = 0` fonctionne dès la première manche.

Le programme n’utilise pas `elif`.

```python
import pgzrun
import time
from gpiozero import Button

TITLE = "Mon jeu"
WIDTH = 600
HEIGHT = 960
hero = Rect(240, 840, 120, 60)
thing = Rect(60, 0, 60, 60)
HERO_SPEED = 6
left_button = Button(5)
right_button = Button(13)
stop_button = left_button
play_button = right_button
# Adult settings
MAX_THING_SPEED = 8
SESSION_MINUTES = 15
# My settings
THING_SPEED = 4
COLUMNS = [1, 8, 4, 2, 6]
next_column = 0
HERO_COLOUR = (90, 200, 120)
TOUCH_COLOUR = (120, 170, 230)
hero_colour = HERO_COLOUR
state = "playing"
session_start = time.monotonic()
ROUND_SECONDS = 60
last_change = 0


def drop_thing():
    global next_column
    thing.x = COLUMNS[next_column] * 60
    thing.bottom = 0
    next_column = next_column + 1
    if next_column == len(COLUMNS):
        next_column = 0


def start_round():
    global state
    state = "playing"
    drop_thing()
    clock.schedule(end_round, ROUND_SECONDS)


def end_round():
    global state
    if time.monotonic() - last_change < 1:
        clock.schedule(end_round, 1)
        return
    if time.monotonic() - session_start >= SESSION_MINUTES * 60:
        state = "pause"
        clock.schedule(exit, 30)
        return
    state = "round_over"
    clock.schedule(listen, 1)


def listen():
    global state
    if left_button.is_pressed or right_button.is_pressed:
        clock.schedule(listen, 1)
    else:
        state = "choice"


def update():
    global hero_colour, last_change
    if state == "choice" and stop_button.is_pressed:
        exit()
    if state == "choice" and play_button.is_pressed:
        start_round()
    if state != "playing":
        return
    if left_button.is_pressed or keyboard.left:
        hero.x = hero.x - HERO_SPEED
    if right_button.is_pressed or keyboard.right:
        hero.x = hero.x + HERO_SPEED
    if hero.left < 0:
        hero.left = 0
    if hero.right > WIDTH:
        hero.right = WIDTH
    thing.y = thing.y + min(THING_SPEED, MAX_THING_SPEED)
    if hero.colliderect(thing):
        last_change = time.monotonic()
        drop_thing()
        if hero_colour == HERO_COLOUR:
            hero_colour = TOUCH_COLOUR
        else:
            hero_colour = HERO_COLOUR
    if thing.top > HEIGHT:
        drop_thing()


def draw():
    screen.fill((20, 30, 60))
    if state == "pause":
        screen.draw.text("Pause ! Lève-toi.", center=(300, 400), fontsize=60)
        return
    if state != "playing":
        screen.draw.text("Manche finie", center=(300, 400), fontsize=60)
        screen.draw.rect(Rect(0, 720, 240, 120), (255, 255, 255))
        screen.draw.text("Arrêter", center=(120, 780), fontsize=48)
        screen.draw.rect(Rect(360, 720, 240, 120), (255, 255, 255))
        screen.draw.text("Jouer", center=(480, 780), fontsize=48)
        return
    screen.draw.filled_rect(hero, hero_colour)
    screen.draw.filled_circle(thing.center, 30, (250, 210, 70))


start_round()
pgzrun.go()
```

- Les états `round_over` et `choice` dessinent la même image : l’écoute des boutons ne change rien à l’écran.
- Si l’enfant met Arrêter à droite, les leçons 18 et 21 lui font échanger les abscisses des deux mots. Les cadres, identiques, ne changent pas.
- `end_round` vérifie d’abord le dernier changement de couleur, puis la fin de séance, puis termine la manche : l’écran de pause respecte aussi la seconde.
- `screen.draw.rect` trace un contour fin d’un pixel. S’il est peu visible en séance, on le remplace par deux `filled_rect` identiques.

## Matériel et coût

Environ 9 à 10 € de pièces, hors frais de port de deux vendeurs (non vérifiés), hors PLA et hors Pi, écran et imprimante déjà présents.

- 2 boutons QanBa de 30 mm à encliqueter, sans LED, à cosses de 2,8 mm : 1,85 € TTC pièce chez ArcadeXpress, soit 3,70 €. Le vendeur les prévoit pour des panneaux en métal de 2 à 4 mm : la tenue sur 3 mm de PLA se juge sur l’éprouvette.
- Un lot de 10 fils sertis, cosse de 2,8 mm vers Dupont femelle, d’environ 35 cm : environ 4 £ chez The Pi Hut, TVA et port à vérifier au panier. Éviter le faisceau GPIO de 40 broches, qui occuperait les broches 2 et 6 du câble de l’écran.
- PLA pour la plaque de 160 × 100 × 3 mm, l’éprouvette de 80 × 45 × 3 mm et le bac : quelques dizaines de grammes.
- Un collier de serrage, du papier quadrillé, des crayons, le carnet, un bol fermé et des lunettes de protection. Pour l’adulte : un pied à coulisse (pile bouton s’il est électronique), une pince plate et une pince coupante.
- Logiciels : `python3-pgzero`, `python3-gpiozero` et `python3-lgpio`, installés une seule fois par l’adulte avec `apt`. `python3-lgpio` vient du dépôt Raspberry Pi. Aucune installation `pip`, aucune nouvelle dépendance dans l’application Prométhée.

## Rôles

- **L’adulte** :
  - porte le Pi dans une pièce commune et le rapporte ;
  - branche, allume et coupe le bloc officiel ;
  - rebranche les 4 fils Pi débranché, les vérifie broche par broche avant chaque allumage et les retire avant le transport ;
  - tient l’écran pendant le câblage ;
  - installe les paquets ;
  - imprime l’éprouvette et le bac, construit et lance la plaque, ébavure et alèse avec des lunettes ;
  - serre et coupe le collier ;
  - garde les réglages de l’adulte (`MAX_THING_SPEED`, `SESSION_MINUTES`) ;
  - regarde l’heure et reste dans la pièce.
- **L’enfant** : invente, dessine, calcule, choisit, tape le programme, pose les fils Pi débranché, monte les boutons, lance le jeu depuis Thonny et raconte.
  - Il ne touche ni la prise, ni la multiprise, ni le bloc.
  - Il ne touche pas les fils quand le Pi est allumé.
  - Il ne touche ni l’écran ni les boutons de l’imprimante.

## Sécurité

Chaque leçon porte son cadre complet, sans renvoi à une autre leçon :

- une étape titrée « Sécurité » ;
- une étape adulte sur les incidents ;
- une étape adulte sur la reprise et la fiche d’urgence, avec la reprise après incident écrite en entier.

- **Électricité**
  - Le bloc officiel du Pi est la seule exception à « Jamais de prise murale ni de secteur ». L’adulte le branche et le coupe, comme dans « Mon générateur de tenues ».
  - On câble toujours Pi débranché, et le câble micro-USB est montré à l’enfant. Avant que l’enfant approche, la carte doit être froide au dos de la main.
  - Les fils ne vont que sur les broches 29, 30, 33 et 34. Jamais sur le 3,3 V (broches 1 et 17), le 5 V (broches 2 et 4) ni GPIO 2 et 3 (broches 3 et 5).
  - Un pont 5 V–3,3 V ou 5 V–GPIO détruit le Pi, et une pièce qui grille peut chauffer ou sentir le brûlé : on suit alors la ligne « chauffe fort ».
  - Cosses de 2,8 mm déjà serties : aucune soudure, aucune LED, aucune résistance. Les fils ne sont jamais rouges et ne voyagent jamais branchés. Le pupitre reste à plat devant le pied, fils sans tension.
- **Bloc enfant « Pi allumé »**, repris d’`outfit-generator` et complété :
  - carte chaude « même juste après l’arrêt » ;
  - éclair ou thermomètre à l’écran, image noire ou bizarre, écran fêlé ;
  - liquide, crépitement, étincelle, fil sorti de sa broche ;
  - flamme : sortir et appeler l’adulte, qui suit la fiche d’urgence ;
  - pas d’écran dans l’heure avant le coucher ;
  - pupitre à hauteur des coudes ;
  - Ctrl et + pour agrandir le texte, à vérifier sur l’écran.
- **Fiche d’urgence.** L’adulte ajoute à la main deux lignes pour la borne sur la fiche des parcours imprimante : « Pi ou bloc qui chauffe ou fume : multiprise coupée, puis fiche retirée du mur » et « Crise d’épilepsie : écran éteint ou détourné, ne pas déplacer, rien dans la bouche, noter l’heure ; 15 (ou 112) au-delà de 5 minutes, si elle se répète, sans réveil en 10 minutes ou si blessure ; position latérale de sécurité quand les mouvements s’arrêtent ».
- **Chauffe.** Après la première séance de jeu complète, l’adulte tape `vcgencmd measure_temp` et `vcgencmd get_throttled`. Les seuils sont recopiés de `outfit-generator` : 0x0, ou seulement 0x8 et 0x80000 (donc 0x80008) sur un 3B+, c’est normal ; bit 0x1, 0x4, 0x10000 ou 0x40000, ou 80 °C, on ne rejoue pas avant d’avoir trouvé la cause. Ce texte est dans l’étape de reprise des leçons 16, 17 et 23, et les mêmes seuils sont dans la ligne « Éclair » des incidents.
- **Écran**
  - Dos contre le dossier, écran à une longueur de bras.
  - Pause 20-20-20 à chaque fin de leçon : 20 secondes à regarder à 6 mètres ou plus. Entre une leçon et une séance de jeu, on refait la pause d’écran.
  - Rien ne clignote : un seul fond et pas de rouge vif sur du noir. Une seule valeur partout : au moins une seconde entre deux changements d’écran ou de couleur. C’est une règle de l’atelier, plus stricte que la WCAG 2.3.1.
  - Avant le parcours, l’adulte se pose une question : l’enfant ou une personne présente a-t-il une épilepsie, ou a-t-il déjà fait un malaise devant un jeu vidéo ou des lumières qui clignotent ?
  - Vision trouble, regard fixe ou mouvements inhabituels : on s’arrête.
- **Crise d’épilepsie.** La conduite suit sante.fr :
  - ne pas déplacer la personne, sauf lieu dangereux, et ne pas retenir ses mouvements ;
  - noter l’heure du début, pour connaître la durée ;
  - dégager l’espace, desserrer les vêtements, glisser un vêtement plié sous la tête ;
  - rien dans la bouche, ni à boire ni médicament pendant la crise ;
  - position latérale de sécurité, et rester près d’elle ;
  - appeler si la crise dure plus de 5 minutes, si elle se répète, si la personne ne reprend pas conscience en 10 minutes ou si elle s’est blessée ;
  - avis médical après une première crise.
  - « Éteindre l’écran ou le détourner » est une **précaution de l’atelier**, que sante.fr ne cite pas.
  - Les numéros 15 et 112 viennent d’ameli, lu seulement en extrait (page refusée) : ils sont à confirmer par la relecture santé.
- **Lieu et temps.**
  - Jamais dans la chambre, et pas d’écran dans l’heure avant le coucher.
  - Ni démarrage automatique, ni icône, ni entrée de menu : le jeu se lance depuis Thonny, devant l’adulte.
  - Une séance de jeu dure 15 minutes au plus : c’est l’adulte qui regarde l’heure, et l’enfant le lit aussi dans les règles de sa borne (leçon 16) et dans l’objectif de la leçon 23. Le minuteur du jeu est un rappel qui attend la fin de la manche et qu’une relance remet à zéro.
  - Pas de son, ni casque ni écouteurs.
- **Impression** : cadre complet de « Ma première impression » dans la leçon 6.
  - L’adulte est l’opérateur. Envoi par clé USB ou réseau local, Envoyer & Imprimer et Timelapse décochés, lancement depuis l’écran de la machine.
  - Avant de toucher : buse sous 45 °C et plateau sous 40 °C. Ce sont des seuils de l’atelier, pas des valeurs Elegoo.
  - Aération ; asthme ; gêne pour respirer et œil : on suit les lignes de la fiche.
  - Ébavurage et alésage par l’adulte, avec des lunettes, prêtes dans la liste de reprise.
  - Fumée ou flamme : sortir, fermer la porte sans verrouiller, appeler le 18.
  - Pile bouton du pied à coulisse : appeler le 15 immédiatement.
  - L’éprouvette est imprimée d’abord, avant la séance.
- **Petites pièces.** Cosses, collier et chutes vont dans un bol fermé et sont comptés à la fin.
- **Pas de mécanique addictive.**
  - Ni points, ni record, ni hasard, ni récompense, ni compte à rebours.
  - Deux choix de même poids en fin de manche.
  - Sur papier, l’enfant compare un écran qui pousse à continuer et un écran juste.

## Relectures santé à faire

À faire relire par un professionnel de santé avant publication :

1. **La conduite en cas de crise d’épilepsie.** Elle figure dans l’étape des incidents de toutes les leçons sauf les leçons 3 et 6 à 8, et dans la ligne ajoutée à la fiche d’urgence, complétée en v3 : « Crise d’épilepsie : écran éteint ou détourné, ne pas déplacer, rien dans la bouche, noter l’heure ; 15 (ou 112) au-delà de 5 minutes, si elle se répète, sans réveil en 10 minutes ou si blessure ; position latérale de sécurité quand les mouvements s’arrêtent ». Points à trancher :
   - le moment de la position latérale de sécurité ;
   - les numéros 15 et 112 ;
   - le cas d’un traitement d’urgence prescrit, pour lequel rien n’est ajouté sans avis ;
   - l’option « retirer ses lunettes ».
2. **La petite pièce avalée** (cosse, collier, chute de plastique), dans le texte du relecteur sécurité : « si l’enfant s’étouffe, tousse sans s’arrêter ou respire mal, appelez le 15 tout de suite ; sinon, appelez le 15 pour savoir quoi faire. Ne faites pas vomir, ne donnez rien à boire ni à manger. »

La conduite pour une pile bouton avalée reprend `my-first-print`.

## Écarts et choix de rédaction

- Les identifiants du programme sont en anglais (`hero`, `thing`, `drop_thing`), comme le veut `convention.md`. « Mon générateur de tenues » avait des noms français : ce n’est pas encore tranché.
- Les coordonnées sont écrites en pixels, et le calcul carreau × 60 se fait sur papier (leçon 3).
- Le test séparé des boutons (`buttons.py`, avec `when_pressed`) est retiré. Le premier allumage avec les fils se fait directement dans le jeu (leçon 9), avec la même conduite si rien ne bouge. Cela retire une leçon et la notion d’événement.
- Il n’y a pas de `bounce_time` : les rebonds ne gênent pas `is_pressed`.
- Pas de vérification par `circuit.check` : le montage de deux boutons ne correspond à aucun circuit connu du contrat.
- L’adulte transporte le Pi hors de la chambre à chaque séance, fils retirés.
- Les incidents tiennent en deux étapes adultes : les incidents, puis la reprise et la fiche d’urgence. Une seule étape dépassait les 4 000 caractères du schéma.
- Le nom du jeu s’affiche dans la barre de titre (`TITLE`), plus dans la fenêtre : une ligne de moins à taper en leçon 2.
- La règle « au moins une seconde entre deux changements d’écran ou de couleur » est tenue par le programme grâce à une leçon ajoutée, `gentle-end` (leçon 17). Elle ne tenait pas dans `one-round`, qui serait passée à environ 20,5 minutes : environ 140 caractères à taper. `import time` y arrive, et la leçon 22 ne le fait plus taper.
- Le paragraphe « Les règles de ta borne » reste en leçon 16, avec la règle des 15 minutes, en liste à puces. Il commence par « Après la prochaine leçon, tu pourras jouer hors des leçons » : le jeu hors leçon n’arrive qu’une fois la protection en place.

## Points des relectures non appliqués ou adaptés

- **Réduire le parcours à 8 leçons** (vérification des faits) : écarté par l’arbitrage. La décision revient à Aurélien.
- **Boîtier Dupont 2 × 3 ou 2 × 6** : non vérifié, noté seulement comme option dans les décisions à confirmer.
- **S3 et pédagogie 8** (500 ms) : remplacés par la valeur unique de l’arbitrage, une seconde.
- **Pédagogie 4** (pause d’écran « Arrête le programme avec Stop ») : sans objet, la leçon `test-my-buttons` n’existe plus.
- **Pédagogie 6** (mot pour rejouer dans la leçon Jouer) : le choix du mot est dans `equal-choices`. `play-again` fait choisir entre Jouer et Arrêter à l’essai.
- **Pédagogie suggestion 1** (retirer `elif`) : appliquée en leçon 14 et étendue à la leçon Jouer, où deux `if` suffisent puisque `exit()` ferme le jeu avant.
- **C8** (essai de chauffe) : placé dans l’étape adulte de reprise et non dans la première étape, qui aurait dépassé 4 000 caractères. En v3, seuils compris, dans `one-round`, `gentle-end` et `time-for-a-break`.
- **Contre-relecture sécurité B1** : appliquée avec `last_change` et un report d’`end_round` d’une seconde, dans une leçon ajoutée et non dans `one-round` (voir « Écarts »). Le contrôle d’`end_round` se place avant celui de la séance, pour que l’écran de pause respecte aussi la seconde.
- **Contre-relecture sécurité S5** : la coupure est ajoutée à la phrase existante de `print-my-console` (« Brûlure, coupure même petite, ou quelque chose dans l’œil : je le dis tout de suite. ») plutôt qu’en phrase séparée, pour la durée.
- **Contre-relecture sécurité S6** : en leçon 10, les réglages de l’adulte n’existent pas encore ; la consigne dit « Avec l’adulte, sous la ligne right_button = Button(13), écris les réglages de l’adulte et les tiens ».
- **Contre-relecture sécurité S7** : le nombre exact de versions est 18 par langue (une par leçon qui modifie le programme), et non 22.
- **Contre-relecture pédagogie B2** : en anglais, « by itself » remplace « alone ».
- **Contre-relecture pédagogie C3** : les coupes de `print-my-console` en anglais sont celles proposées, plus trois petites (résumé, choix du PLA, objectif), pour tenir sous 18 minutes avec l’ajout de S5.
- **Contre-relecture pédagogie, suggestion 7** (varier les questions de sécurité des quiz) : non appliquée. Les questions répétées gardent la même réponse et servent de rappel ; seuls les distracteurs sur la manche sont changés (C4).
- **Contre-relecture sécurité v3, S2** (compter jusqu’à 2 avant Arrêter) : écartée par l’arbitrage, sur l’avis du relecteur. C’est une action de l’enfant, pas un changement fait par le programme.
- **Contre-relecture sécurité v3, B1, choix « moment de l’essai »** : remplacé par le nom de la règle (pédagogie C2), selon l’arbitrage. Le moment de l’essai est fixe : le premier objet, à la vitesse 2 (v5).
- **Essai de `gentle-end`** (pédagogie v4 A1, sécurité v4 point 1) : à `THING_SPEED = 2`, l’enfant touche le premier objet ; le suivant n’arrive qu’après la fin, sans comptage ni esquive. La vitesse du carnet est remise à la fin de l’essai, et non plus au début : le Résultat attendu la vérifie. Échec : écran de fin « plus tôt » que 5 s, ou « pas avant 20 ». L’attente est écrite « au moins 5 secondes », car l’imitation donne 5,98 s.
- **Solution de repli de la pédagogie** (`ROUND_SECONDS = 15` et esquive) : écartée par l’arbitrage, car elle demande plus d’adresse.
- **Allègements de `gentle-end` pour tenir 18 minutes**, sans toucher aux consignes de sécurité : résumé, objectif (la règle complète reste dans l’explication), titre (« Une fin en douceur »), essai resserré, choix plus court. « juste » est remis dans l’ancre « juste sous global state » (sécurité v4 point 2). Le geste d’essai compte 1 minute, la frappe des 6 chiffres changés étant comptée à part. Phrase sur la virgule (pédagogie S1) gardée, car elle prévient l’oubli silencieux relevé par la sécurité.
- **Allègements pour tenir 18 minutes**, sans toucher aux consignes de sécurité : `first-window` (objectif, phrase sur WIDTH), `move-with-keys` (choix, phrase sur `hero.left` en anglais), `wire-my-buttons` (numéros du plan écrits 39-40, choix, résultat sans les numéros GPIO), `my-columns` (« il compare deux valeurs » retiré), `calm-second` (résumé).
- **C1, quiz** : la précision « l’adulte regarde l’heure » est dans l’explication de la question sur la durée de séance. La question sur le rituel est inchangée.
- **Faits, option AOA** « toutes les 20 minutes » : non ajoutée, car la pause tombe déjà en fin de leçon.

## Décisions à confirmer

1. **Âge** : la décision du 23/12 indique 10 ans ; `minAge` reste à 11 sans GO. À confirmer avec `age` de `GET /api/v1/me`, et `minAge` à 11 ou à 10. À confirmer aussi, au sens de l’ADR 0003 : le **retrait de l’option « 2 s »** de l’attente de fin (sécurité v3, B1).
2. **Nombre de leçons** : 23, contre 14 dans l’étude et 8 proposées par la vérification des faits. La règle des 18 minutes, avec 2 minutes de démarrage du Pi, impose ce découpage : chaque leçon branchée porte environ 11 minutes de cadre fixe (sécurité, allumage, pause, résultat, gestes communs).
3. **Plusieurs notions dans certaines leçons**, malgré la règle d’une nouveauté par leçon :
   - 2 (Pygame Zero, `draw()`, pixels) ;
   - 9 (gpiozero, `is_pressed`, numéros GPIO, `or`) ;
   - 10 (commentaire, réglages de l’adulte, `min()`) ;
   - 12 (fonction, `len()`, `==`, rappel de `global`) ;
   - 14 (`colliderect`, `else`) ;
   - 15 (`state`, `!=`, `return`) ;
   - 17 (`time.monotonic()`, règle de la seconde) ;
   - 18 (`and`, `exit()`).
     Les découper encore ajouterait au moins 8 leçons.
4. **Boîtier Dupont en option** : un boîtier 2 × 3 qui couvre d’un bloc les broches 29 à 34 (31 et 32 vides) faciliterait le recâblage à chaque séance. Il n’est pas vérifié, et seul l’adulte retire les boîtiers simples.
5. **Minuteur de séance** : `SESSION_MINUTES` n’a pas de plafond dans le code. La pause arrive à la fin de la manche qui dépasse la séance, jusqu’à 90 secondes plus tard, plus une ou deux secondes si la couleur vient de changer. L’écran de choix n’est pas compté, et une relance remet le minuteur à zéro. C’est l’adulte qui tient la limite de 15 minutes.
6. **Valeurs de l’éprouvette** : trou A = corps mesuré sous la collerette, trou B = +0,4 mm. Ce sont des valeurs d’atelier.
7. **Écarts entre boutons** (60, 80 ou 100 mm) et **dimensions du bac**, à dessiner par l’adulte.
8. **`TOUCH_COLOUR`** (120, 170, 230) : distincte, sans contraste violent (écart de luminance d’environ 0,06 d’après la relecture de sécurité).
9. **Fermeture automatique** 30 secondes après la pause.
10. **Une séance de jeu le jour d’une leçon** : autorisée si l’on refait la pause d’écran entre les deux. C’est la règle écrite ; à confirmer.
11. **Ajout du parcours au test** « workshop courses safety frame », avec la ligne ci-dessus.
12. **Transport à chaque séance** et recâblage : c’est un coût pour le parent et une source de fragilité, puisqu’`outfit-generator` installe le Pi dans la chambre.

## À vérifier en séance réelle

- Installation des paquets :
  - `python3-pgzero`, `python3-gpiozero` et `python3-lgpio` s’installent ;
  - `python3-lgpio` vient bien du dépôt Raspberry Pi (il est peut-être déjà installé) ;
  - `python3 -c "import pgzrun"` ne renvoie pas d’erreur.
- Accès aux broches :
  - `groups` montre `gpio` pour l’utilisateur de l’enfant ;
  - le programme est enregistré et lancé depuis `~/arcade`, un dossier où lgpio peut écrire.
- Création du dossier `arcade` dans le gestionnaire de fichiers, et noms exacts des menus (« Créer un nouveau », « Dossier »).
- Thonny :
  - le bouton ▶ lance le jeu (mode IDE, `import pgzrun` en première ligne, `pgzrun.go()` en dernière) ;
  - Stop l’arrête en libérant les broches ;
  - libellés « Nouveau » et « Enregistrer sous… » ;
  - Ctrl et + agrandit le texte de l’éditeur.
- Écran :
  - la fenêtre de 600 × 960 tient sur le Touch Display 2, orientation et barre des tâches comprises ;
  - le nom du jeu se lit dans la barre de titre ;
  - les cadres d’un pixel se voient, sinon on passe à deux `filled_rect` ;
  - les textes à `fontsize` 48 et 60 sont lisibles.
- Programme :
  - `exit()` et `clock.schedule(exit, 30)` ferment bien la fenêtre depuis Thonny ;
  - les rebonds des boutons ne gênent pas.
- Câblage : la sortie de `pinout` correspond au plan (29 GPIO5, 30 GND, 33 GPIO13, 34 GND), et l’enfant arrive à compter les rangs depuis la broche 40.
- Boutons reçus : leurs cosses (COM, NO, NC) et leur tenue dans 3 mm de PLA.
- Température et sous-tension après la première séance de jeu complète.
- Leçon 17 : à la vitesse 2, l’enfant arrive à toucher le premier objet, vers 7 s, et voit l’écran de fin attendre au moins 5 s avec `< 5`. Puis la ligne revient à `< 1` et `THING_SPEED` à la vitesse du carnet.
- Durées réelles de chaque leçon : frappe, et démarrage du Pi 3 avec ouverture de Thonny.

## Sources

Consultées pour ce parcours :

- **Pygame Zero** :
  - documentation : [Built-in objects](https://pygame-zero.readthedocs.io/en/stable/builtins.html) (`screen`, `Rect`, `clock`, `keyboard`, `draw.rect` en contour), [Event hooks](https://pygame-zero.readthedocs.io/en/stable/hooks.html), [Running in IDE mode](https://pygame-zero.readthedocs.io/en/stable/ide-mode.html), [Introduction](https://pygame-zero.readthedocs.io/en/stable/introduction.html), [Text Formatting](https://pygame-zero.readthedocs.io/en/stable/ptext.html) ;
  - code source Debian de [`game.py`](https://sources.debian.org/src/pgzero/1.2.post6+really1.2.1+dfsg-2/pgzero/game.py/) et de [`pgzrun.py`](https://sources.debian.org/src/pgzero/1.2.post6+really1.2.1+dfsg-2/pgzrun.py/) ;
  - paquet [`python3-pgzero`](https://packages.debian.org/trixie/python3-pgzero).
- **pygame** : [display](https://www.pygame.org/docs/ref/display.html) (origine des coordonnées en haut à gauche) et [Rect](https://www.pygame.org/docs/ref/rect.html) (`colliderect`, attributs de bord).
- **gpiozero** :
  - [Input devices](https://gpiozero.readthedocs.io/en/stable/api_input.html) (`Button`, `pull_up`, `is_pressed`) ;
  - [Recipes](https://gpiozero.readthedocs.io/en/stable/recipes.html) (numérotation BCM) ;
  - [pinout](https://gpiozero.readthedocs.io/en/stable/cli_pinout.html) et [Pins](https://gpiozero.readthedocs.io/en/stable/api_pins.html) (lgpio) ;
  - paquet [`python3-gpiozero`](https://packages.debian.org/trixie/python3-gpiozero) ;
  - [RPi-Distro raspberrypi-sys-mods](https://github.com/RPi-Distro/raspberrypi-sys-mods) (groupe `gpio`) et [issue lg #12](https://github.com/joan2937/lg/issues/12) (dossier courant accessible en écriture).
- **Raspberry Pi** : [GPIO](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/gpio-on-raspberry-pi.adoc), [alimentation](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc), [bloc micro-USB officiel](https://www.raspberrypi.com/products/micro-usb-power-supply/), [Touch Display 2](https://www.raspberrypi.com/documentation/accessories/touch-display-2.html), [configuration](https://www.raspberrypi.com/documentation/computers/configuration.html) ; [Hackaday, court-circuit de broches et PMIC](https://hackaday.com/2019/06/12/shorting-pins-on-a-raspberry-pi-is-a-bad-idea-pmic-failures-under-investigation).
- **Boutons et fils** : [QanBa 30 mm, ArcadeXpress](https://www.arcadexpress.com/en/arcade-pushbuttons/755-qanba-30mm-snap-in-arcade-button.html) ; [fils cosse vers Dupont, The Pi Hut](https://thepihut.com/collections/raspberry-pi-arcade/products/arcade-button-dupon-to-spade-wires-10-pack) (lu par extraits du moteur de recherche, page refusée).
- **Impression** : [Centauri Carbon 2](https://uk.elegoo.com/products/centauri-carbon-2) ; seuils de température de l’atelier, cohérents avec le [guide CENELEC 29](https://boss.cenelec.eu/media/Guides/CLC/29_cenelecguide29.pdf) (ISO 13732-1, table A.1) ; cadre et libellés de `content/my-first-print`.
- **Santé et écrans** :
  - [sante.fr, épilepsie](https://www.sante.fr/comprendre-lepilepsie-causes-symptomes-et-traitements) ;
  - [ameli, épilepsie](https://www.ameli.fr/assure/sante/themes/epilepsie/symptomes-diagnostic) (numéros d’urgence, lus par extraits, accès direct refusé) ;
  - [AOA, Computer vision syndrome](https://www.aoa.org/healthy-eyes/eye-and-vision-conditions/computer-vision-syndrome) (règle 20-20-20) ;
  - [WCAG 2.2, trois flashs ou moins](https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold) ;
  - rapports publics sur l’exposition des enfants aux écrans, publiés sur vie-publique.fr ([273315](https://www.vie-publique.fr/files/rapport/pdf/273315.pdf), [293978](https://www.vie-publique.fr/files/rapport/pdf/293978.pdf)).
- **Dans le dépôt** :
  - `content/outfit-generator` : Pi, Thonny, posture, exception secteur, libellés « Quitter » et « Éteindre », leçon « Mon option, et où vit mon générateur » ;
  - `content/my-first-print` : cadre d’impression, fiche d’urgence, pile bouton ;
  - `content/electronics` : leçon « Les règles de sécurité électrique ».
