# Les oiseaux de ma fenêtre (`bird-feeder-camera`)

Statut : **non publié**, après relectures croisées (sécurité, pédagogie, faits) et contre-relectures. Cinq conduites d’urgence attendent une relecture santé. La publication reste une décision d’Aurélien.

Pendant l’hiver, l’enfant observe les oiseaux d’une mangeoire de fenêtre achetée dans le commerce. Il les compte et les reconnaît avec une clé papier, et il note tout dans son carnet, jusqu’au comptage national de fin janvier. L’adulte pose, remplit et lave la mangeoire. La fenêtre reste fermée pour l’enfant, et il ne monte sur rien.

Ensuite, si Aurélien lève la règle « pas de caméra », une caméra placée derrière la vitre photographie la mangeoire pendant que l’enfant observe. L’enfant écrit le programme en Python sur le Raspberry Pi 3 du parcours « Mon générateur de tenues », puis il trie les photos avec l’adulte. L’adulte règle le cadre pour que la caméra vise la mangeoire ; il efface tout de suite une photo où apparaît une personne, une rue ou une fenêtre voisine. La caméra n’est jamais en ligne :

- pas de son, pas de vidéo, pas d’aperçu en direct ;
- pas de réseau, pas d’alerte, pas de compteur ;
- rien n’est publié ni envoyé.

## Public

- `audience` : `{"minAge": 11}`, sans `maxAge`.
- Le brief donne un enfant de 10-11 ans. Avec la décision 2A, `minAge` vaut 11, comme pour les autres parcours Pi. Un enfant de 10 ans verra l’étiquette « Dès 11 ans ». Abaisser `minAge` à 10 est une décision d’Aurélien, à prendre avant la première publication, d’après la valeur `age` renvoyée par `GET /api/v1/me` pour le compte de l’enfant.
- Lecture : phrases courtes, un verbe d’action par étape. Chaque terme nouveau est défini à sa première apparition :
  - au palier 0 : clé de détermination, espèce, protocole, fiente (« le caca des oiseaux ») ;
  - au palier 1 : cache, jupe, cote, nappe, connecteur, commande, Terminal, pixel, console, boucle, `while`, `min()`, `max()`, commentaire (`#`).
- Les commentaires du programme restent en anglais, comme les identifiants. Le texte français les traduit.

## Prérequis

Le palier 0 n’a aucun prérequis.

Pour le palier 1, cités dans le résumé du parcours :

- **« Mon générateur de tenues » est nécessaire** : le même Pi, Thonny, `os.chdir`, l’indentation, et le générateur qui peut s’ouvrir au démarrage ;
- **« Ma première impression » est conseillé** : le rôle de copilote et le cadre d’impression. La leçon 7 redonne ce cadre en entier.

Le parcours réutilise le Pi et l’écran du générateur sans rien y démonter.

## Deux paliers

- **Palier 0** (modules `my-feeder` et `watch-and-count`, leçons 1 à 5) : mangeoire, hygiène, observation, clé et comptage. Il n’y a ni écran ni électricité. Ce palier tient seul : sa fiche d’urgence est la fiche du foyer, complétée de trois lignes, sans renvoi à un autre parcours.
- **Palier 1** (modules `my-camera`, `photo-program`, `session-program` et `after-the-session`, leçons 6 à 20) : **retiré en entier si la règle « pas de caméra » du 28/12 est maintenue.** Il n’est publié qu’après l’accord écrit d’Aurélien et les essais de « À vérifier en séance réelle ».

Si le palier 1 est retiré :

- les quatre modules du palier 1 sont supprimés du `course.json`, ainsi que les quiz des leçons 6 à 20 ;
- le résumé du parcours perd ses phrases sur la caméra et les prérequis, et le slug est à revoir avant la première publication ;
- l’étape adulte de la leçon 1 qui parle de la caméra perd cette mention.

## Plan

20 leçons en 6 modules. La durée estimée d’une leçon, en français et en anglais, se calcule ainsi : mots lus par l’enfant / 100 + frappe à 40 caractères par minute + gestes.

- **Mots.** Ils comptent le titre, le résumé, les titres d’étapes et les consignes, lignes de code comprises. Ils excluent les étapes et les paragraphes « Pour l’adulte » (« For the adult »).
- **Frappe.** Elle compte les caractères tapés, plus un pour chaque Entrée.
- **Gestes.** Ils sont recomptés en v3 puis en v4 avec la méthode des relectures pédagogiques : gestes réels, attentes comprises, une correction d’erreur de 0,5 minute, en estimation haute. Les durées du tableau sont donc des estimations hautes. Chaque leçon compte 0,5 minute de lavage des mains. Les leçons branchées comptent 2 minutes de démarrage du Pi (par prudence, même si l’adulte allume avant d’appeler l’enfant), 0,5 minute pour Thonny (sauf L20, qui n’ouvre pas Thonny), 1 minute de pause d’écran et d’arrêt, 0,5 minute de « Raconte », puis les gestes propres à la leçon. Les valeurs retenues :
  - L7 : 8,5 (tube 1, mesure 1, couleur 0,5, hauteur entrée et découpage 2, envoi et lancement 2, pause, lavage et « Raconte » 1,5 ; les pièces sont construites avant la séance) ;
  - L9 : 9 ; L10 : 7,8 (1 minute d’attente au plus comprise) ; L11 : 7 ; L12 : 7,5 (1 minute d’attente au plus) ; L13 et L14 : 7 ;
  - L15 : 7,4 (programme jusqu’au nouveau `>>>`, 1,1 ; photos ouvertes par l’adulte) ; L16 : 8,5 (essai jusqu’au Stop à 2 minutes) ; L17 : 7,5 ; L18 : 9 ; L19 : 7,5 ;
  - L20 : 9,9 (base sans Thonny 4, ouvrir 0,3, tri 4 choix compris, carnet 1, corbeille 0,3, miniatures 0,3) ; l’enfant n’attend pas la fin du tri : l’adulte le finit seul après la leçon.
- **Contrôle du cadre.** L’adulte le fait avant d’appeler l’enfant (au moins 1 minute, plus les photos d’essai). Il compte pour l’adulte, pas dans le temps de l’enfant. S’il se fait pendant la leçon, la leçon s’allonge d’autant : voir « Décisions à confirmer ».
- **Quiz.** Il n’est pas compté.
- **`minutes`.** Il vaut l’arrondi supérieur du plus grand des deux estimés.
- **Seuil.** Toute leçon au-dessus de 17,5 minutes, en français ou en anglais, a été découpée ou allégée : il reste au moins 0,5 minute de marge sous 18. Les plus proches du seuil, en estimation haute, sont `who-visits` et `sort-with-the-adult` (17,46), `gap-limits` (17,44), `my-sentences` (17,43), `stop-on-time` (17,28) et `photo-in-python` (17,26).

| Palier                   | Durée FR                   | Durée EN                   |
| ------------------------ | -------------------------- | -------------------------- |
| Palier 0 (leçons 1 à 5)  | 78,75 min, environ 1 h 19  | 77,30 min, environ 1 h 17  |
| Palier 1 (leçons 6 à 20) | 246,20 min, environ 4 h 06 | 242,44 min, environ 4 h 02 |
| Total                    | 324,95 min, environ 5 h 25 | 319,74 min, environ 5 h 20 |

| N°  | Module            | Leçon                   | Titre                              | Branchée | `minutes` | Mots FR | Mots EN | Frappe FR / EN (car.) | Gestes (min) | Durée FR (min) | Durée EN (min) |
| --- | ----------------- | ----------------------- | ---------------------------------- | -------- | --------- | ------- | ------- | --------------------- | ------------ | -------------- | -------------- |
| 1   | my-feeder         | `my-window-feeder`      | Une mangeoire à ma fenêtre         | non      | 16        | 655     | 615     | 0 / 0                 | 9            | 15,55          | 15,15          |
| 2   | my-feeder         | `clean-feeder`          | Une mangeoire propre               | non      | 16        | 652     | 634     | 0 / 0                 | 9            | 15,52          | 15,34          |
| 3   | watch-and-count   | `who-visits`            | Qui vient à ma fenêtre ?           | non      | 18        | 446     | 435     | 0 / 0                 | 13           | 17,46          | 17,35          |
| 4   | watch-and-count   | `bird-key`              | Reconnaître un oiseau avec une clé | non      | 15        | 547     | 504     | 0 / 0                 | 9,5          | 14,97          | 14,54          |
| 5   | watch-and-count   | `national-count`        | Le grand comptage de janvier       | non      | 16        | 575     | 542     | 0 / 0                 | 9,5          | 15,25          | 14,92          |
| 6   | my-camera         | `what-the-camera-sees`  | Une caméra réglée sur la mangeoire | non      | 15        | 613     | 567     | 0 / 0                 | 8,5          | 14,63          | 14,17          |
| 7   | my-camera         | `print-cache-and-skirt` | Imprimer le cache et la jupe       | non      | 17        | 820     | 775     | 0 / 0                 | 8,5          | 16,70          | 16,25          |
| 8   | my-camera         | `connect-camera`        | Brancher la caméra, Pi débranché   | non      | 15        | 572     | 568     | 0 / 0                 | 8,5          | 14,22          | 14,18          |
| 9   | my-camera         | `camera-answers`        | La caméra répond                   | oui      | 18        | 676     | 641     | 52 / 52               | 9            | 17,06          | 16,71          |
| 10  | my-camera         | `first-photo`           | Ma première photo en une commande  | oui      | 16        | 670     | 648     | 47 / 47               | 7,8          | 15,68          | 15,46          |
| 11  | photo-program     | `open-the-camera`       | J’ouvre la caméra en Python        | oui      | 17        | 678     | 653     | 106 / 106             | 7            | 16,43          | 16,18          |
| 12  | photo-program     | `photo-in-python`       | Une photo en Python                | oui      | 18        | 626     | 610     | 140 / 140             | 7,5          | 17,26          | 17,10          |
| 13  | photo-program     | `photos-folder`         | Mes photos dans leur dossier       | oui      | 18        | 689     | 667     | 128 / 128             | 7            | 17,09          | 16,87          |
| 14  | photo-program     | `photo-with-time`       | Une photo qui porte son heure      | oui      | 17        | 663     | 637     | 108 / 108             | 7            | 16,33          | 16,07          |
| 15  | session-program   | `stop-on-time`          | Une boucle qui s’arrête à l’heure  | oui      | 18        | 703     | 683     | 114 / 114             | 7,4          | 17,28          | 17,08          |
| 16  | session-program   | `my-sentences`          | Les deux phrases de mon programme  | oui      | 18        | 648     | 619     | 98 / 95               | 8,5          | 17,43          | 17,07          |
| 17  | session-program   | `minutes-limit`         | Le plafond de minutes de l’adulte  | oui      | 16        | 659     | 624     | 75 / 75               | 7,5          | 15,96          | 15,62          |
| 18  | session-program   | `gap-limits`            | Les limites de l’écart             | oui      | 18        | 641     | 627     | 81 / 81               | 9            | 17,44          | 17,30          |
| 19  | session-program   | `my-photo-session`      | Ma séance photo                    | oui      | 16        | 758     | 741     | 6 / 6                 | 7,5          | 15,23          | 15,06          |
| 20  | after-the-session | `sort-with-the-adult`   | Trier mes photos avec l’adulte     | oui      | 18        | 756     | 742     | 0 / 0                 | 9,9          | 17,46          | 17,32          |

Modules :

- `my-feeder` : « Ma mangeoire » ;
- `watch-and-count` : « Observer et compter » ;
- `my-camera` : « Ma caméra » ;
- `photo-program` : « Mon programme photo » ;
- `session-program` : « Le programme de ma séance » ;
- `after-the-session` : « Après la séance ».

La leçon 8 se fait Pi débranché. La leçon 20 se fait juste après la séance, Pi encore allumé ; sinon, l’adulte pose le Pi sur une table de la pièce commune, loin de la fenêtre, et le rallume caméra débranchée, sans photo de contrôle.

Nouveauté et choix de chaque leçon :

| N°  | Leçon                   | Nouveauté                                                                  | Choix de l’enfant                                                                       |
| --- | ----------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | `my-window-feeder`      | Pourquoi on nourrit seulement l’hiver, et seulement avec du tournesol noir | L’heure de son rendez-vous d’observation                                                |
| 2   | `clean-feeder`          | L’hygiène de la mangeoire ; oiseau malade ou mort                          | Le jour de lavage de la semaine                                                         |
| 3   | `who-visits`            | Le plus grand nombre vu en même temps                                      | Des bâtons ou des chiffres pour noter                                                   |
| 4   | `bird-key`              | La clé de détermination (LPO Tarn)                                         | L’oiseau qu’il cherche en premier                                                       |
| 5   | `national-count`        | Le protocole du comptage national                                          | Samedi ou dimanche, et son heure de début                                               |
| 6   | `what-the-camera-sees`  | Ce qu’une caméra a le droit de voir                                        | Les mots et le dessin du panneau qui prévient la maison                                 |
| 7   | `print-cache-and-skirt` | Un tube plus long voit moins large ; les cotes                             | La couleur du socle                                                                     |
| 8   | `connect-camera`        | La nappe, le loquet, le connecteur CAMERA                                  | La couleur de la pastille qui repère le connecteur                                      |
| 9   | `camera-answers`        | Une commande dans le Terminal (`rpicam-hello --list-cameras`)              | Le nom de sa première photo                                                             |
| 10  | `first-photo`           | Une photo en une commande (`rpicam-still -n -o`)                           | Le moment : tout de suite, ou quand un oiseau se pose (1 minute d’attente au plus)      |
| 11  | `open-the-camera`       | picamera2 : ouvrir et fermer la caméra                                     | Le nom de sa photo d’essai                                                              |
| 12  | `photo-in-python`       | Prendre une photo dans un programme                                        | Quand il lance : tout de suite, ou quand un oiseau se pose (1 minute d’attente au plus) |
| 13  | `photos-folder`         | `os.chdir` et le dossier `photos/`                                         | Le début du nom des photos                                                              |
| 14  | `photo-with-time`       | La date et l’heure dans le nom                                             | L’écart entre ses deux lancements : 5 ou 10 secondes                                    |
| 15  | `stop-on-time`          | La boucle `while` qui s’arrête à l’heure                                   | Pendant l’essai : regarder la mangeoire ou noter la météo                               |
| 16  | `my-sentences`          | `print` et la console                                                      | Les mots de sa phrase de début                                                          |
| 17  | `minutes-limit`         | Le plafond de l’adulte et `min()` ; le commentaire `#`                     | Son nombre trop grand : 100, 500 ou 1000                                                |
| 18  | `gap-limits`            | `max()` puis `min()` sur l’écart                                           | Son écart trop court : 5 ou 10 secondes                                                 |
| 19  | `my-photo-session`      | Calculer le plus grand nombre de photos                                    | 5, 10 ou 15 minutes ; 30 ou 60 secondes                                                 |
| 20  | `sort-with-the-adult`   | Trier, supprimer puis vider la corbeille                                   | Ses 3 photos d’oiseaux au plus, gardées jusqu’à fin mars                                |

### Leçons découpées en v2

Les ajouts de la v2 (bloc « Pi allumé » complet, table de séance, horloge, mise au point, plafond haut de l’écart, lavage des mains) faisaient dépasser 17,5 minutes à plusieurs leçons. Quatre leçons de la v1 ont été découpées ; elles demandent une contre-relecture :

| Leçon v1          | Leçons v2                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `first-photo`     | `camera-answers` (dossiers, `feeder.py` vide, `rpicam-hello --list-cameras`) + `first-photo` (`rpicam-still`)                   |
| `photo-in-python` | `open-the-camera` (cinq lignes, ouvrir et fermer) + `photo-in-python` (les quatre lignes de la photo)                           |
| `photo-with-time` | `photos-folder` (`import os`, `NAME_START`, `os.chdir`, `photos/`, les deux réglages) + `photo-with-time` (le nom avec l’heure) |
| `adult-limits`    | `my-sentences` (les deux `print`) + `minutes-limit` (réglages de l’adulte, `min()`) + `gap-limits` (`max()`, `MAX_GAP_SECONDS`) |

Les autres leçons ont été allégées sans retirer de consigne de sécurité : `who-visits`, `print-cache-and-skirt`, `stop-on-time` et `sort-with-the-adult`.

**En v3 et en v4, aucune leçon n’est découpée.** En v4 : L10 passe à 1 minute d’attente au plus ; en L15, l’adulte ouvre les 2 photos ; en L20, l’adulte finit seul le tri après la leçon, et quelques phrases de l’enfant sans consigne de sécurité sont raccourcies (résumé, ouverture du dossier, menu de la corbeille, doublon sur la fin du tri). En v3 : Les durées tiennent après ces changements :

- L7 : les pièces sont construites avant la séance ;
- L12 : 1 minute d’attente au plus ;
- L20 : 4 minutes de tri au plus avec l’enfant, choix compris, et 3 photos gardées au plus ;
- L15 et L20 : quelques phrases de l’enfant raccourcies, sans toucher au cadre de sécurité.

### Ligne du test

Ligne du bloc « workshop courses safety frame » de `apps/api/src/modules/curriculum/content-sources.test.ts` :

```ts
{
  folder: 'bird-feeder-camera',
  firstLesson: 'my-window-feeder',
  maxMinutes: 20,
  minAge: 11,
  // Every lesson carries the conduct, the camera-free tier included: an
  // empty list makes the test check all of them.
  conductExcept: [],
},
```

**`conductExcept` vaut `[]`.** La conduite « ne touche plus rien, éloigne-toi et appelle l’adulte » (« stop touching anything, move away and call the adult ») figure dans les 20 leçons, en français et en anglais. Le test saute la vérification quand `conductExcept` est absent : il faut écrire `[]` pour qu’elle s’applique à toutes les leçons. Si le palier 1 est retiré, la ligne reste la même.

## Programme de référence

Fichier `feeder/feeder.py`, dans le dossier personnel du Pi, à la fin de la leçon 19, ici avec 10 minutes et 30 secondes. La version anglaise ne change que les deux phrases de `print` (« I am photographing the feeder for », « Session over. »). Les leçons écrivent l’indentation avec des `·` ; ici, ce sont des espaces. Le programme n’a aucune ligne vide.

```python
import time
import os
from picamera2 import Picamera2
# Adult settings: change them only with the adult.
MAX_SESSION_MINUTES = 15
MIN_GAP_SECONDS = 30
MAX_GAP_SECONDS = 60
# My settings: I choose them.
PHOTO_SIZE = (2304, 1296)
NAME_START = "bird"
SESSION_MINUTES = 10
GAP_SECONDS = 30
os.chdir(os.path.dirname(os.path.abspath(__file__)))
minutes = min(SESSION_MINUTES, MAX_SESSION_MINUTES)
gap = max(GAP_SECONDS, MIN_GAP_SECONDS)
gap = min(gap, MAX_GAP_SECONDS)
camera = Picamera2()
camera.configure(camera.create_still_configuration(main={"size": PHOTO_SIZE}))
camera.start()
time.sleep(2)
camera.autofocus_cycle()
end = time.monotonic() + minutes * 60
print("Je photographie la mangeoire pendant", minutes, "minutes.")
while time.monotonic() < end:
    name = "photos/" + NAME_START + "-" + time.strftime("%Y-%m-%d_%H-%M-%S") + ".jpg"
    camera.capture_file(name)
    time.sleep(gap)
camera.close()
print("Séance finie.")
```

Les deux commentaires veulent dire : « Réglages de l’adulte : ne les change qu’avec lui » et « Mes réglages : c’est moi qui les choisis ».

### Construction leçon par leçon

Chaque ancre vise une seule ligne au moment où elle sert, et aucune ancre de l’enfant ne touche une ligne de l’adulte. La plupart sont de la forme « la ligne qui commence par … ». Six visent une ligne entière, toutes uniques dans le fichier au moment où elles servent : `camera = Picamera2()` (L12), `import time` (L13), `time.sleep(2)` et `camera.capture_file(name)` (L15), `camera.close()` (L16) et `····time.sleep(GAP_SECONDS)` (L18).

| Leçon        | Ce qui est tapé                                                                                                         | Ancre                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 9            | `feeder.py`, vide, enregistré dans `feeder`                                                                             | —                                                                                  |
| 11           | `import time`, `from picamera2 import Picamera2`, `PHOTO_SIZE = (2304, 1296)`, `camera = Picamera2()`, `camera.close()` | Fichier vide                                                                       |
| 12           | `camera.configure(…)`, `camera.start()`, `time.sleep(2)`, `camera.capture_file("test.jpg")`                             | Sous `camera = Picamera2()`                                                        |
| 13           | `import os`                                                                                                             | Sous `import time`                                                                 |
| 13           | `NAME_START = "bird"` (le mot de l’enfant)                                                                              | Sous la ligne qui commence par `PHOTO_SIZE`                                        |
| 13           | `os.chdir(…)`                                                                                                           | Sous la ligne qui commence par `NAME_START`                                        |
| 13           | `photos/` après le premier guillemet                                                                                    | La ligne qui commence par `camera.capture_file`                                    |
| 13           | `SESSION_MINUTES = 1` et `GAP_SECONDS = 30`                                                                             | Sous la ligne qui commence par `NAME_START`                                        |
| 14           | `name = …` puis `camera.capture_file(name)`                                                                             | Toute la ligne qui commence par `camera.capture_file`, sélectionnée puis remplacée |
| 15           | `end = …` et `while time.monotonic() < end:`                                                                            | Sous `time.sleep(2)`, sans Entrée à la fin                                         |
| 15           | 4 espaces au début des lignes `name =` et `camera.capture_file(name)` ; `····time.sleep(GAP_SECONDS)`                   | Ces lignes                                                                         |
| 16           | La phrase de début (`print`, avec `SESSION_MINUTES`)                                                                    | Sous la ligne qui commence par `end =`                                             |
| 16           | La phrase de fin                                                                                                        | Sous `camera.close()`                                                              |
| 17, l’adulte | Les deux commentaires et les trois réglages de l’adulte                                                                 | Sous `from picamera2 import Picamera2`                                             |
| 17, l’adulte | `camera.autofocus_cycle()`                                                                                              | Sous `time.sleep(2)`                                                               |
| 17           | `minutes = min(SESSION_MINUTES, MAX_SESSION_MINUTES)`                                                                   | Sous la ligne qui commence par `os.chdir`                                          |
| 17           | `SESSION_MINUTES` devient `minutes`                                                                                     | La ligne qui commence par `end =`, puis la phrase de début juste dessous           |
| 17, essai    | 100, 500 ou 1000 minutes, lire « 15 », Stop, retour à 1                                                                 | La ligne qui commence par `SESSION_MINUTES`                                        |
| 18           | `gap = max(GAP_SECONDS, MIN_GAP_SECONDS)` et `gap = min(gap, MAX_GAP_SECONDS)`                                          | Sous la ligne qui commence par `minutes = min`                                     |
| 18           | `GAP_SECONDS` devient `gap`                                                                                             | `····time.sleep(GAP_SECONDS)`                                                      |
| 18, essai    | 5 ou 10 secondes pendant 1 minute : 2 photos à 30 secondes d’écart, retour à 30                                         | La ligne qui commence par `GAP_SECONDS`                                            |
| 19           | Ses valeurs : 5, 10 ou 15 minutes ; 30 ou 60 secondes                                                                   | Les lignes qui commencent par `SESSION_MINUTES` et `GAP_SECONDS`                   |

### Vérification par script

Un script de reconstruction a été passé hors du dépôt, en français et en anglais :

- il applique chaque consigne à la lettre et refuse toute ancre qui vise zéro ou plusieurs lignes ;
- les 12 états successifs, des leçons 11 à 19 et leurs essais, compilent avec `py_compile` ;
- il exécute ces états avec des simulacres de `picamera2` (dont `autofocus_cycle`) et de `time` (`monotonic`, `sleep`, `strftime`).

Résultats, dans les deux langues :

- Leçon 11 : aucune photo, caméra fermée. Leçons 12 à 14 : une photo (`test.jpg`, puis `photos/test.jpg`, puis `photos/bird-…`), caméra fermée.
- Leçons 15 et 16 : 2 photos à 30 secondes d’écart, puis arrêt de lui-même ; en leçon 16, les deux phrases, la première avec « 1 ».
- Leçon 17, essai avec 1000 : la phrase de début dit 15 minutes.
- Leçon 18, essais avec 5 et 10 : `gap` vaut 30, 2 photos à 30 secondes d’écart.
- Programme final : 243 combinaisons, durées de -3 à 1000 minutes, écarts de -10 à 600 secondes, chaque photo coûtant 0, 0,4 ou 2,5 secondes. Dans toutes :
  - `minutes` vaut au plus 15 et `gap` reste entre 30 et 60 ;
  - aucune photo après l’heure de fin ;
  - au plus `minutes × 60 ÷ gap` photos, donc 30 au plus ;
  - deux photos séparées d’au moins l’écart, et d’au plus l’écart plus le coût d’une photo ;
  - caméra fermée à la fin, exactement deux `print`, des noms tous différents ;
  - durée totale au plus 2 s + mise au point + 15 min + un dernier écart (60 s au plus) + une photo. Pour les choix de l’enfant (5 à 15 minutes, 30 ou 60 secondes), au plus la durée choisie plus un écart.

Ce que le programme promet, et ce qu’il ne promet pas :

- **Il photographie 15 minutes au plus.** Il ne s’arrête pas pile : il faut ajouter la mise en route (2 s), la mise au point, le démarrage de picamera2 et une dernière attente d’un écart (60 s au plus). L’étape adulte de la leçon 19 le dit : si « Séance finie. » n’est pas apparue 2 minutes après la durée choisie, l’adulte appuie sur Stop.
- **C’est l’adulte qui tient la limite,** montre en main. Le code ne fait que la rappeler.
- **Volontairement absents :** aperçu, flux `lores`, détection, compteur de photos, son, réseau, effacement automatique.
- **Effacer n’efface pas la carte.** Une photo supprimée puis sortie de la corbeille peut rester lisible sur la carte microSD avec des outils spécialisés. C’est pourquoi l’adulte règle d’abord le cadre sur la mangeoire et regarde chaque photo en entier ; le parcours ne promet pas un effacement définitif.

## Matériel et coût

L’adulte achète tout. Les prix sont à revérifier au panier.

| Article                                                                                                | Palier | Prix                                                                    |
| ------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------- |
| Mangeoires de fenêtre Pearl, acrylique transparent, à ventouses, 155 × 155 × 75 mm                     | 0      | 19,95 € le lot de 2                                                     |
| Tournesol noir, non grillé et non salé, environ 5 kg pour l’hiver                                      | 0      | environ 15 à 25 €                                                       |
| Gants de ménage (en nitrile si quelqu’un est allergique au latex) et brosse réservés à la mangeoire    | 0      | environ 5 € (estimé)                                                    |
| Boîte fermée pour les graines, carnet                                                                  | 0      | déjà à la maison                                                        |
| Mini-guide « Identifier les oiseaux des jardins » (LPO Tarn, PDF de 20 pages), imprimé pour la famille | 0      | impression maison                                                       |
| Camera Module 3 **standard** (75°), nappe de 200 mm fournie                                            | 1      | environ 24 à 36 € selon le revendeur (en rupture chez iFixit au relevé) |
| PLA noir mat pour le cache et la jupe, PLA au choix pour le socle                                      | 1      | stock                                                                   |
| Une table de séance devant la fenêtre, en pièce commune, fenêtre verrouillable                         | 1      | déjà à la maison                                                        |

Déjà dans la famille : le Pi 3 et son Touch Display 2, le bloc officiel micro-USB, la multiprise à interrupteur, le clavier, la souris et l’imprimante.

**Total** : environ 40 à 55 € pour le palier 0, livraison comprise, et environ 24 à 36 € de plus pour le palier 1.

## Rôles

- **L’adulte :**
  - ouvre la fenêtre, pose, remplit et lave la mangeoire, dehors ; utilise seul l’eau de Javel, l’enfant dans une autre pièce ;
  - décide de la caméra, place et règle le cadre, fait le contrôle rapide du cadre avant chaque séance et avant d’appeler l’enfant ;
  - verrouille la fenêtre avant de poser la table de séance, garde la clé ou le bloque-fenêtre hors de portée, et retire la table à la fin ;
  - transporte le Pi, l’allume avant d’appeler l’enfant, branche la multiprise, vérifie la nappe, coupe le Wi-Fi et le Bluetooth, débranche l’Ethernet ;
  - règle l’heure du Pi (`sudo date`, puis `sudo -k`) ;
  - lance l’impression ;
  - tape ses réglages et la ligne de mise au point dans le programme ;
  - reste à côté de l’enfant, recule sa chaise, tient la limite de durée et appuie sur Stop si quelqu’un passe dehors ;
  - efface les photos interdites, corbeille et miniatures comprises, met à la corbeille les photos non gardées, et finit seul le tri au-delà de 4 minutes, après la leçon de l’enfant ; il reste avec le Pi allumé, et l’éteint avant de quitter la pièce ;
  - signale un oiseau mort.
- **L’enfant :**
  - observe derrière la vitre fermée, assis sur le côté de la table, compte, reconnaît et note ;
  - dessine la vue de la fenêtre et fabrique le panneau ;
  - est copilote de l’impression ;
  - branche la nappe, Pi débranché, sous les yeux de l’adulte ;
  - écrit le programme ;
  - choisit ses réglages sous les plafonds ;
  - trie ses photos avec l’adulte, 4 minutes au plus, choix compris, et en garde 3 au plus.

L’enfant ne touche ni les graines, ni la mangeoire, ni la fenêtre, ni la multiprise, ni le bloc, ni l’imprimante, et ne tape jamais `sudo`.

## Sécurité

Chaque leçon porte son cadre complet, sans renvoi à une autre leçon : une étape « Sécurité… » pour l’enfant, une étape adulte « incidents » et une étape adulte « la reprise et la fiche d’urgence », où la reprise est écrite en entier. Toutes les leçons citent la conduite.

**Hauteur, fenêtre et table de séance.** Cette règle passe avant tout geste :

- la fenêtre reste fermée pour l’enfant ; dès que la table de séance est posée (leçons 7 à 20), elle est verrouillée **avant** que la table soit posée, sinon il n’y a pas de partie caméra ; la clé ou le bloque-fenêtre reste hors de portée de l’enfant ;
- la table de séance est contre la fenêtre : l’enfant ne monte jamais dessus, ne s’y appuie pas et ne s’assoit pas entre elle et la vitre ; il s’assoit sur le côté, sur une chaise sans roulettes que l’adulte recule ; la table est retirée à la fin de chaque leçon ;
- il ne monte sur rien d’autre, ne se penche pas et ne va pas sur un balcon ; la porte du balcon est fermée et verrouillée ;
- l’adulte seul ouvre, pose et remplit, sans se pencher, et pas à un étage élevé où il faudrait se pencher ;
- une mangeoire tombée se ramasse plus tard, depuis le sol.

**Hygiène.**

- Mains lavées au savon au moins 30 secondes après la mangeoire ou les graines, même avec des gants.
- Lavage chaque semaine, dehors, jamais dans la maison ; à défaut, dans une bassine réservée, jamais dans la cuisine ni dans le lavabo des mains ou des dents, puis l’endroit est nettoyé. Si « dehors » est un balcon, l’enfant n’y vient pas.
- Eau de Javel diluée à 1 volume pour 9 volumes d’eau, par l’adulte seul, l’enfant dans une autre pièce, dans son flacon d’origine, sans la mélanger à un autre produit, puis rangée.
- Une personne enceinte ou immunodéprimée ne lave pas la mangeoire.
- Oiseau malade : 4 semaines sans nourrir, et les points d’eau retirés.
- Oiseau mort : personne ne le touche ; l’adulte le signale au service départemental de l’OFB ou à la fédération départementale des chasseurs, qui disent s’il faut le ramasser et quoi faire du corps. Photo avec le téléphone, jamais avec le Pi, sans se pencher.
- Oiseau qui heurte la vitre : personne ne sort le toucher ; un centre de soins de la faune sauvage est appelé avant de lui apporter quoi que ce soit.

**Nourriture.**

- Tournesol noir seul, jamais d’arachide : certains enfants y sont gravement allergiques.
- La question des allergies est posée à l’adulte en leçon 1, avant l’achat.

**Faune.**

- On nourrit de la première gelée jusqu’en mars, puis on arrête petit à petit.
- La LPO déconseille une mangeoire près d’une fenêtre ; collée à la vitre, à moins d’un mètre, elle cause très peu de collisions mortelles (Klem, 2004). L’adulte en est informé en leçon 1.
- Pas de caméra de nichoir.

**Vie privée (palier 1).**

- Cache et jupe noirs et mats contre la vitre ; cadre réglé par l’adulte, jamais choisi par l’enfant. La mangeoire est transparente : ce qui est derrière elle compte comme le reste de l’image.
- Contrôle rapide du cadre par l’adulte avant chaque séance et avant d’appeler l’enfant.
- Ni son, ni vidéo, ni réseau, ni aperçu en direct, ni alerte, ni compteur. La caméra ne vise jamais une personne.
- Quelqu’un passe dehors dans le champ : Stop.
- Tri juste après la séance : toute photo où apparaît une personne, un reflet, une fenêtre voisine ou une rue est effacée tout de suite, corbeille comprise, puis `rm -r ~/.cache/thumbnails`.
- Pas de photo des oiseaux avec un téléphone ou une tablette : elle pourrait montrer la rue, un voisin ou un reflet. Rien n’est publié ni envoyé. Aucun chiffre de peine n’est écrit.
- En fin de saison (9A), l’adulte efface toutes les photos, avec la corbeille et les miniatures.

**Écran.**

- Règles du HCSP : jamais dans la chambre, pas dans l’heure avant le coucher.
- Posture : dos contre le dossier, écran à une longueur de bras, texte agrandi avec Ctrl et +.
- Pause 20-20-20 à chaque fin de leçon branchée.
- Pendant la séance photo, l’enfant regarde la mangeoire, pas l’écran ; l’adulte baisse la luminosité de l’écran. On ne tourne jamais l’écran Pi allumé : la nappe de la caméra y est reliée et le cadre bougerait. Pour l’orienter, Pi débranché, avant le contrôle rapide du cadre.
- Le jour de la séance : environ 16 minutes de photos, une courte pause hors écran (se lever, boire loin de la table et du Pi ; l’adulte reste avec l’enfant, et si tous deux quittent la pièce, il éteint d’abord le Pi par le menu et coupe la multiprise), puis la leçon de tri (environ 18 minutes) : environ 34 minutes d’écran, et pas d’autre écran ensuite ce jour-là. L’adulte vérifie d’abord ses lignes (15, 30 et 60), refait les deux étapes adultes du Pi de la leçon 19, relit les deux étapes d’incidents, et relit avec l’enfant le bloc « Sécurité ».

**Le Pi n’est jamais allumé sans l’adulte.** Si la nappe n’est pas branchée au moment d’allumer, l’adulte débranche d’abord le câble micro-USB et la branche. En L20, si le tri suit la séance, le Pi reste allumé sur la table, sans rien déplacer ; sinon, il est posé loin de la fenêtre, caméra débranchée, Pi débranché, dans sa boîte.

**Incidents du palier 1.** Ils sont écrits en deux étapes adultes, « les incidents du Pi » et « les incidents à la fenêtre », pour rester sous 4000 caractères. Comme au palier 0, ils couvrent la mangeoire tombée, l’oiseau qui heurte la vitre, les graines avalées, la chute, la Javel et l’allergie. La reprise vérifie aussi la porte du balcon fermée et verrouillée, les graines dans leur boîte fermée et la Javel rangée.

**Électricité et Pi.**

- Rien dehors. Pas de séance avec le soleil direct sur la caméra.
- Le Pi est porté en pièce commune à chaque séance (3A) et rapporté sans la caméra ; écran ou nappe abîmés pendant le transport : pas d’allumage.
- L’adulte branche le bloc et coupe la multiprise. L’enfant ne touche ni la prise, ni la multiprise, ni le bloc, ni son câble, ni la nappe, ni la caméra.
- La nappe se branche Pi débranché, et l’adulte vérifie le connecteur CAMERA et le sens des contacts avant tout allumage.
- Wi-Fi et Bluetooth coupés, Ethernet débranché.

Le bloc « Sécurité : la fenêtre, le Pi allumé et mes yeux » de l’enfant est **complet** dans chaque leçon branchée (environ 310 mots en français, 290 en anglais). Il contient :

- la fenêtre fermée, la table de séance, rien d’autre où monter, l’adulte à côté ;
- la vitre fêlée, la mangeoire tombée, l’oiseau malade ou mort, et les signes d’allergie (lèvres qui gonflent, mal à respirer, boutons qui grattent), qui déclenchent la conduite ;
- le HCSP et la posture ;
- ce que l’enfant ne branche ni ne touche ;
- la carte chaude, l’écran en verre fêlé qui coupe, « Coupé, même un peu : tu le dis tout de suite » ;
- la caméra qui ne vise jamais une personne, le lavage des mains ;
- l’éclair ou le thermomètre à l’écran, l’image noire ou étrange : ne toucher ni la nappe ni les fils ;
- chaleur, odeur de brûlé, fumée, grésillement, liquide, étincelle, eau, malaise : la conduite ;
- « On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. » ;
- la flamme : sortir sans rien emporter, appeler l’adulte, qui suit la fiche d’urgence, et montrer la fiche du doigt.

**Impression (leçon 7).** Le cadre complet est redonné : PLA en intérieur, porte fermée et mains dehors, buse sous 45 °C et plateau sous 40 °C lus avant de toucher, ni écran ni boutons pour l’enfant, envoi sans cloud, pas d’impression la nuit ni sans adulte à la maison, petites pièces et chutes rangées, visage jamais collé à la vitre de la machine, qui a une caméra.

**Fiche d’urgence.** La leçon 1 la fait afficher. Au palier 0, c’est la fiche du foyer (18, 15, 112, 114, centre antipoison, adresse), complétée à la main de trois lignes : « Oiseaux et graines », « Chute » et « Eau de Javel ». La ligne « Oiseaux et graines » cite la fièvre, la toux, la diarrhée et les vomissements, et le protocole d’urgence prescrit en premier pour un enfant déjà allergique. Au palier 1 s’ajoute la ligne « Pi ou bloc qui chauffe ou fume », et, pour l’impression, les lignes de « Ma première impression ».

## Relectures santé à faire

À relire par un professionnel de santé ou par `safety-reviewer` avec ses sources, avant publication :

1. **Chute** : enfant tombé d’une fenêtre ou d’un balcon, choc à la tête, perte de connaissance, mal au cou ou au dos, membre qui ne bouge plus : « on ne le déplace pas », le 15 ou le 112.
2. **Graines avalées** par un petit enfant : le 15 plutôt que le centre antipoison ; ne pas faire vomir, ne rien donner à boire ni à manger ; et les gestes en cas d’étouffement.
3. **Eau de Javel** : dans l’œil, rincer à l’eau du robinet au moins 15 minutes, l’œil ouvert, puis le centre antipoison ou le 15 ; avalée, ne pas faire vomir, ne rien donner à boire, appeler le centre antipoison ou le 15 ; mélange avec un autre produit.
4. **Ligne « Oiseaux et graines »** : signes, délai, « médecin, en disant qu’il y a une mangeoire » ; elle couvre la salmonellose, et la v2 ajoute la toux pour une fièvre avec toux après la poussière de fientes (psittacose). Une personne enceinte ou immunodéprimée ne lave pas la mangeoire. Réaction allergique après les graines : le 15 ou le 112, et le protocole prescrit d’abord.
5. **Coupure** (écran en verre cassé) : appuyer fort sur la plaie avec un linge propre, sans relâcher, 10 minutes ; éclat planté : ne pas l’enlever ni appuyer dessus, le 15 ou le 112.

## Décisions à confirmer

1. **Caméra (1A).** Le palier 1 reste non publié tant que la règle « pas de caméra » du 28/12 n’est pas levée par écrit.
2. **20 leçons au lieu des 14 de la décision 8A.** La v1 en avait 15 ; la v2 en découpe quatre (voir « Leçons découpées en v2 ») ; la v3 n’en découpe aucune. Le palier 1 passe à environ 4 heures pour l’enfant, plus le temps de l’adulte (contrôle du cadre, transport, lavage).
3. **Temps du contrôle du cadre.** Il est compté pour l’adulte, avant d’appeler l’enfant, et pas dans le temps de l’enfant (arbitrage v2). S’il se fait pendant la leçon, les leçons branchées les plus longues dépasseraient 18 minutes : à confirmer. Les 2 minutes de démarrage du Pi restent comptées dans chaque leçon branchée, par prudence, même si l’adulte allume avant d’appeler l’enfant (étape « Le Pi allumé par l’adulte »).
4. **Fenêtre verrouillable.** Sans verrou, ou sans table de séance où l’enfant peut s’asseoir sur le côté, il n’y a pas de partie caméra.
5. **Durée réelle d’une séance.** Le programme photographie 15 minutes au plus, plus un dernier écart de 60 secondes au plus. L’adulte arrête avec Stop au-delà de la durée choisie plus 2 minutes. Le plafond haut `MAX_GAP_SECONDS = 60` est ajouté.
6. **Comptage national (7A).** Rien n’est envoyé en ligne : le comptage reste dans le carnet. Le relevé des décisions indique pourtant « L’adulte saisit en ligne s’il le veut ». Si l’adulte peut l’envoyer, la phrase de la leçon 5 finit par « …sauf si l’adulte choisit de l’envoyer ».
7. **Cotes de départ des pièces**, à essayer sur la vraie caméra et la vraie fenêtre :
   - le cache : 36 × 36 × 30 mm, logement de 27 × 26 × 12 mm, trou de vue de 20 mm ; le cache coupe aussi les côtés de l’image, pas seulement les coins ;
   - la jupe : 80 × 60 mm, à la hauteur mesurée plus 3 mm ; elle entre dans l’image si l’objectif est à plus d’environ 6 cm de la vitre ;
   - le socle : 90 × 70 × 10 mm.
8. **La clé LPO Tarn** n’affiche aucune licence : on l’imprime pour la famille, on ne la partage pas. À confirmer auprès de la LPO Tarn si le parcours est partagé hors de la famille.
9. **`minutes` vaut l’arrondi supérieur de l’estimé.** Les autres parcours mettent parfois 20 partout.
10. **`minAge` à 11** pour un enfant de 10 ans (2A).
11. **Photos gardées jusqu’à fin mars**, puis toutes effacées (9A).

## Points écartés ou adaptés

- **Raccourcir le bloc « Sécurité : la fenêtre, le Pi allumé et mes yeux » (relecture pédagogie, B1, correction 2) : écarté** par l’arbitrage. La relecture sécurité (C5) demandait au contraire de le compléter. Le bloc est complet ; seules les redites ont été retirées et la phrase de 44 mots coupée.
- **Commentaires en français dans le programme (suggestion 4 de la relecture pédagogie) : écarté** par l’arbitrage. Ils restent en anglais, comme les identifiants, et le texte français les traduit.
- **Texte du choix (1536, 864) (suggestion 3 de la relecture pédagogie) : sans objet**, ce choix étant retiré (vérification des faits, correction 3).
- **`gap = min(max(GAP_SECONDS, MIN_GAP_SECONDS), MAX_GAP_SECONDS)` (suggestion 1 de la relecture sécurité) : adapté** en deux lignes équivalentes, `gap = max(…)` puis `gap = min(gap, MAX_GAP_SECONDS)`. Une seule idée par ligne pour l’enfant ; la simulation confirme que l’écart reste entre 30 et 60.
- **Le plafond de 30 minutes et le choix de 15 à 30 minutes (6A)** restent remplacés par 6B : 15 minutes au plus.
- **L’aperçu de 5 secondes (`-t 5000`) n’est pas utilisé** : `rpicam-still -n`, conformément à la règle « pas d’aperçu en direct ».
- **Tab sur une sélection** reste remplacé par la frappe des 4 espaces.
- **Contre-relecture pédagogique v2, suggestions 1 et 2 (choix faibles ou en double ; lignes tapées pour plus tard) : écartées** par l’arbitrage v3. Ce sont des choix pédagogiques acceptables, déjà annoncés dans les leçons.
- **Contre-relecture sécurité v2, suggestion 5 (marge de durée) :** traitée par les recomptages en estimation haute de la v3 et de la v4 ; aucune leçon ne dépasse 17,5 minutes.
- **Contrôles finaux de la v3 (sécurité et pédagogie) :** tout est appliqué (arbitrage v4) ; aucun point écarté.
- **Ancienne suggestion « Tournez l’écran vers le mur » :** remplacée par « baissez la luminosité » (arbitrage v3, C3).

## À vérifier en séance réelle

**Mangeoire et fenêtre**

1. La fenêtre choisie : étage, passage dessous, radiateur, garde-corps, verrou. L’adulte atteint la vitre extérieure sans se pencher.
2. La place de la table de séance : contre la vitre, l’enfant assis sur le côté, rien sous l’ouvrant où monter ; la nappe de 200 mm suffit.
3. La tenue des ventouses Pearl au froid, et le besoin d’une cordelette si la vitre surplombe un passage.
4. Les pigeons, la gêne pour les voisins et le règlement de copropriété.
5. Le temps réel du lavage chaque semaine, dehors.

**Pi 3 et caméra**

6. `rpicam-hello --list-cameras` détecte l’IMX708, et le message exact sans caméra (« ERROR: *** no cameras available *** »).
7. `rpicam-still -n -o …` prend la photo sans rien afficher, avec le délai par défaut de 5 secondes.
8. `import picamera2` marche sans installation ; sinon, `sudo apt install python3-picamera2`.
9. Les lignes rouges INFO ou WARN de picamera2 dans la console de Thonny, telles que l’enfant les verra.
10. La taille 2304 × 1296 tient en boucle 15 minutes sans erreur de mémoire sur un Pi 3. Sinon, le repli de l’adulte : `main` en 1536 × 864 avec `raw={"size": (2304, 1296)}`, sans changer le champ, à tester avant d’en parler à l’enfant.
11. **`camera.autofocus_cycle()` à travers la vitre**, et le réglage par défaut de l’objectif vers 1 m sans cette ligne : la mise au point se fait sur la mangeoire et pas sur le verre. Sinon, le repli de l’adulte : `camera.set_controls({"LensPosition": 6.0})`, soit environ 17 cm, à ajuster.
12. **L’heure du Pi** : le Pi 3 n’a pas d’horloge à pile. Le déroulé `sudo date -s "…"` puis `sudo -k`, fait par l’adulte avant d’appeler l’enfant.
13. Le vignettage du cache : le trou de 20 mm ne doit pas trop noircir les côtés.
14. Le dossier courant de Thonny (`run.auto_cd`) et l’effet de `os.chdir` pour écrire dans `photos/`.
15. La nouvelle ligne `>>>`, vide, tout en bas de Thonny à la fin du programme (une ligne `>>> %Run feeder.py` est déjà visible au lancement), et l’affichage « 1 minutes » dans la console. Le bouton Stop de Thonny libère la caméra. Sinon, rédiger la panne « Camera **init** sequence did not complete. » et sa solution.
16. Thonny met bien 4 espaces après `while …:` ; la version de Thonny installée sur Trixie (4.1.7 attendue, 5.0.1 est la dernière publiée) ; Ctrl et + agrandit le texte.
17. La sérigraphie CAMERA et DISPLAY sur la carte, et la tenue du loquet après des branchements répétés.
18. `vcgencmd measure_temp` et `vcgencmd get_throttled` après 15 minutes, écran et caméra en marche.
19. Les reflets réels, lumière allumée, avec et sans la jupe ; le double vitrage ; la buée du matin ; la condensation sur la caméra.
20. Le champ réel : la mangeoire remplit l’image, et ce qu’on voit à travers elle.
21. La construction du tube creux dans le trancheur, et la durée d’impression des trois pièces.
22. Les noms des menus du gestionnaire de fichiers (PCManFM) : « Créer un nouveau », « Dossier », « Mettre à la corbeille », vider la corbeille ; et le chemin des miniatures `~/.cache/thumbnails` pour le gestionnaire et la visionneuse de Trixie.
23. Les menus « Quitter » du générateur et « Éteindre » du Pi, en français et en anglais.

**Déroulé**

24. La durée réelle de chaque leçon, surtout 3, 12, 15, 16, 18 et 20, la durée du contrôle du cadre par l’adulte, et le temps de construction des pièces avant la leçon 7.
25. Le nombre d’oiseaux réellement photographiés en 5 à 15 minutes, et le tri en 4 minutes avec l’enfant, choix compris.
26. Le transport : écran porté par les bords, nappe débranchée avant le retour, générateur intact.

**En ligne, par `fact-checker`**

27. Le protocole 2027 du comptage national (30 et 31 janvier, une heure, jardin, balcon ou parc) et la phrase « le prochain comptage aura lieu le dernier week-end de janvier suivant ».
28. La conduite pour un oiseau qui heurte la vitre (centre de soins appelé avant).
29. Les signes d’un oiseau malade (« gonflé, immobile, bec englué »).
30. « Contacts de métal tournés vers la caméra » côté caméra ; seul le côté Pi est cité par le guide.
31. La simplification de l’art. 226-1 du Code pénal et la règle de la CNIL sur le terrain d’un voisin.
32. L’arachide : la sensibilisation par contact ou par la poussière, d’après une seule source.

## Sources

Les sources marquées (R) ont été consultées par les relectures de la v1, et leurs textes repris tels quels dans la v2.

**Oiseaux, faune et hygiène**

- LPO, nourrissage et maladies : https://www.lpo.fr/decouvrir-la-nature/conseils-biodiversite/conseils-biodiversite/accueillir-la-faune-sauvage/nourrissage-et-maladies-des-oiseaux
- Fiche Refuges LPO, mangeoires : https://occitanie.lpo.fr/wp-content/uploads/2017/11/ficherefugeslpo_mangeoires_br.pdf
- LPO Poitou-Charentes, arrêt progressif (2024) : https://www.lpo.fr/lpo-locales/la-lpo-en-nouvelle-aquitaine/lpo-poitou-charentes/actualites/2024/les-beaux-jours-arrivent-pensez-a-arreter-progressivement-le-nourrissage-des-oiseaux
- LPO, comptage national 2027 : https://www.lpo.fr/decouvrir-la-nature/loisirs-nature/agenda-nature/agenda-lpo-france/2027/comptage-national-des-oiseaux-des-jardins
- Bilan 2025 de l’Observatoire des oiseaux des jardins : https://cdnfiles1.biolovision.net/www.oiseauxdesjardins.fr/userfiles/BilanOiseauxOiseauxDesJardins2025V5BWEB1.pdf
- Mini-guide « Identifier les oiseaux des jardins », LPO Tarn (la page 3 explique les pictogrammes et les flèches, la première question est à la page 4 ; aucune licence affichée) : https://tarn.lpo.fr/wp-content/uploads/2020/04/Guide-didentification-enfants.pdf
- Fiche d’observateur, Bretagne Vivante 2026 : https://www.bretagne-vivante.org/wp-content/uploads/2025/12/Depliant-ODJ-2026.pdf
- OFB, influenza aviaire : https://ofb.gouv.fr/ce-quil-faut-savoir-sur-linfluenza-aviaire ; réseau SAGIR : https://ofb.gouv.fr/le-reseau-sagir
- Ministère de l’Agriculture, influenza aviaire (R) : https://agriculture.gouv.fr/influenza-aviaire-la-situation-en-france
- Arrêté du 29/10/2009, oiseaux protégés : https://aida.ineris.fr/reglementation/arrete-291009-fixant-liste-oiseaux-proteges-lensemble-territoire-modalites
- service-public.fr, F34920 (nourrissage et voisinage) : https://www.service-public.gouv.fr/particuliers/vosdroits/F34920
- Klem et al. 2004, résumé : https://www.conservationevidence.com/individual-study/1657
- CDC, salmonellose et passereaux (2021) : https://archive.cdc.gov/www_cdc_gov/salmonella/typhimurium-04-21/index.html

**Vie privée et droit**

- CNIL, vidéosurveillance chez soi : https://www.cnil.fr/fr/la-videosurveillance-videoprotection-chez-soi
- CNIL, caméra du voisin : https://www.cnil.fr/fr/cnil-direct/question/mon-voisin-installe-une-camera-qui-filme-mon-domicile-quels-sont-mes-recours
- CNIL, caméra qui filme la voie publique : https://www.cnil.fr/fr/cnil-direct/question/videoprotectionvideosurveillance-une-camera-qui-filme-la-voie-publique-peut
- CNIL, photos d’enfants : https://www.cnil.fr/fr/partage-de-photos-et-videos-de-votre-enfant-sur-les-reseaux-sociaux-quels-sont-les-risques
- justice.fr, droit à l’image et vie privée : https://www.justice.fr/fiche/droit-image-respect-vie-privee ; droit à l’image de l’enfant : https://www.justice.fr/fiche/droit-image-enfant-obligations-parents
- service-public.fr, F32103 : https://www.service-public.gouv.fr/particuliers/vosdroits/F32103
- CJUE, Ryneš, C-212/13 (espace public seulement ; pour le voisin, la règle vient de la CNIL) : https://curia.europa.eu/jcms/upload/docs/application/pdf/2014-12/cp140175fr.pdf
- ARTCENA, exceptions au droit d’auteur, copie privée (R) : https://www.artcena.fr/artcena-juridique/droits-dauteurs-et-droits-voisins/droit-dauteur/exceptions-au-droit-dauteur

**Santé et écrans**

- La Revue du Praticien, allergie à l’arachide : https://www.larevuedupraticien.fr/article/allergie-larachide-eduquer-pour-prevenir-les-accidents
- sante.fr, allergies alimentaires : https://www.sante.fr/node/2055641
- sante.fr, lavage des mains, 30 secondes (R) : https://www.sante.fr/node/8423371
- Santé publique France, défenestrations (meuble sous l’ouverture, adulte présent) : https://www.santepubliquefrance.fr/les-actualites/sante-publique-france-renouvelle-la-campagne-de-prevention-du-risque-de-defenestration-des-enfants
- HCSP 2020 : https://www.vie-publique.fr/files/rapport/pdf/273315.pdf
- Règle 20-20-20 et posture : reprises de « Mon générateur de tenues ».

**Raspberry Pi et logiciel**

- Guide de démarrage du Camera Module 3 (« metal contacts facing away from the flap » côté Pi, « clicks into place », nappe « seated firmly and straight », film de l’objectif à retirer) : https://www.raspberrypi.com/quickstart/raspberry-pi-camera-module-3/
- Camera Module 3, page produit : https://www.raspberrypi.com/products/camera-module-3/ ; documentation : https://www.raspberrypi.com/documentation/accessories/camera.html
- Logiciel caméra (rpicam-apps, `-n`, `-o`, délai par défaut) : https://www.raspberrypi.com/documentation/computers/camera_software.html ; options : https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/accessories/camera/rpicam-options-common.adoc ; https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/accessories/camera/rpicam-options-still.adoc
- rpicam-apps, message « no cameras available » (R) : https://github.com/raspberrypi/rpicam-apps/blob/main/core/rpicam_app.cpp
- Modes du capteur IMX708 (1536 × 864 est un mode recadré) (R) : https://patchwork.kernel.org/project/linux-media/patch/20230124150546.12876-3-naush@raspberrypi.com/
- picamera2, README : https://github.com/raspberrypi/picamera2 ; source (`create_still_configuration`, `start`, `capture_file`, `autofocus_cycle`, `set_controls`, `close`) : https://github.com/raspberrypi/picamera2/blob/main/picamera2/picamera2.py ; paquets : https://archive.raspberrypi.com/debian/pool/main/p/picamera2/ ; mémoire : https://github.com/raspberrypi/picamera2/issues/891
- Exemple picamera2 de prise de vue à intervalle : https://github.com/raspberrypi/picamera2-examples/blob/main/examples/capture_timelapse.py
- Trixie : https://www.raspberrypi.com/news/trixie-the-new-version-of-raspberry-pi-os/
- Thonny 4.1.7, indentation (`codeview.py`) : https://github.com/thonny/thonny/blob/master/thonny/codeview.py ; dossier courant (`running.py`, `workbench.py`) (R) : https://github.com/thonny/thonny/blob/v4.1.7/thonny/running.py ; https://github.com/thonny/thonny/blob/v4.1.7/thonny/workbench.py ; version Debian : https://sources.debian.org/src/thonny/

**Matériel et impression**

- Mangeoires Pearl : https://www.pearl.fr/article/NC9738/2-mangeoires-a-oiseaux-avec-2-compartiments-a-graines-et-fixation-par-ventouses
- Camera Module 3 : Pimoroni EU https://shop.pimoroni.com/en-eu/products/raspberry-pi-camera-module-3 ; iFixit FR https://www.ifixit.com/fr-fr/products/raspberry-pi-camera-module-3 ; RS France https://fr.rs-online.com/web/p/cameras-pour-raspberry-pi/0219259
- Prusa, PLA : https://help.prusa3d.com/article/pla_2062
- Cadre d’impression et fiche d’urgence des imprimantes : « Ma première impression » (`content/my-first-print`).
- Pi, posture, Wi-Fi coupé et seuils de `vcgencmd` : « Mon générateur de tenues » (`content/outfit-generator`).
