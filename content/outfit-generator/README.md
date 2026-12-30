# Parcours Mon générateur de tenues

**Statut : non publié.** Parcours versé dans `content/outfit-generator/` le 30 décembre 2026 (slug `outfit-generator`, 9 leçons, 9 quiz dans `quizzes/`), après relectures pédagogie (deux passages), sécurité (trois passages) et vérification des faits ; les notes de travail restent hors dépôt dans `~/.cache/promethee-autonome/drafts/outfit-generator/`. La publication attend l’essai sur le Raspberry Pi 3 réel et le GO d’Aurélien.

Sources de rédaction : `outfit-generator-etude.md` (synthèse du 29/12), les vérifications `outfit/verification-materiel-support.md` et `outfit/verification-logiciel-securite.md`, qui priment sur l’étude, et la section « 30/12 — Générateur de tenues : réponses d’Aurélien » de `decisions-aurelien.md`, qui prime sur les deux.

Neuf leçons de 15 à 20 minutes (2 h 55 au total, hors impression), révisées le 30/12 d’après les relectures pédagogie et sécurité et la vérification des faits. L’enfant monte un **Raspberry Pi 3** derrière un **Touch Display 2 de 7 pouces**, pose l’ensemble sur un pied existant imprimé en PLA, range les photos de ses vêtements dans des dossiers (une liste = un dossier), puis écrit en Python, avec guizero dans Thonny, un générateur plein écran qui tire un haut, un bas et des chaussures, en trois leçons de programmation progressives. Il finit par une option de son choix. Le générateur sert le matin, une minute, et c’est toujours l’enfant qui décide.

## Public

- Âge du profil apprenant visé : **11 ans**, donné par Aurélien (décision du 30/12, `minAge` 11). À confirmer avec la valeur `age` de `GET /api/v1/me` du compte visé avant publication.
- `audience` : `{ "minAge": 11 }`, sans `maxAge`. Raspberry Pi ne fixe aucun âge. 11 ans est l’âge d’`electronics` et de `microbit-robot`, cohérent avec le premier passage du bloc secteur dans l’atelier.
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Termes définis à leur première apparition : Raspberry Pi, écran tactile, nappe, filetage, GPIO (par sa description), cote, entraxe, fichier, dossier, extension, programme, Python, Thonny, variable, fonction, indentation, paramètre, `None`, `global`.

## Prérequis conseillés, sans blocage

Le modèle de contenu n’a pas de champ de prérequis : ils sont écrits dans le résumé du parcours (« Conseillé avant : « Lire un pied à coulisse », « Mesurer trois fois », « Ma première impression » et « Les règles de sécurité électrique ». », titres vérifiés dans `custom-object`, `my-first-print` et `electronics`) et dans les leçons.

| Prérequis                                   | Leçon ou parcours                                          | Sert à                                                                                                                                        |
| ------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Pied à coulisse, mesure et tolérance        | `custom-object` › `read-a-calliper`, `measure-three-times` | `measure-and-print-stand`, `fix-screen-on-stand`                                                                                              |
| Première impression                         | `my-first-print`                                           | `measure-and-print-stand` (adulte opérateur, enfant copilote, réglages, fiche d’urgence ; renvoi à « Lancer et regarder la première couche ») |
| Sécurité électrique (recommandé)            | `electronics` › `electrical-safety`                        | `assemble-pi-and-screen`, qui cite ses règles mot pour mot et pose l’exception du bloc                                                        |
| Programmation par blocs (utile, non requis) | `microbit-night-light`                                     | `random-outfit`, `first-button` (« comme un bloc « lorsque le bouton A est pressé » »)                                                        |

## Plan

Durées calculées à environ 100 mots lus par minute, plus le temps de frappe d’un débutant et les gestes.

| Module                                           | Leçon                                                   |               Durée | Nouveauté                                                                       | Objectif observable                                                                                                                                                                    | Choix de l’enfant                                                 |
| ------------------------------------------------ | ------------------------------------------------------- | ------------------: | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `build-the-generator` Fabriquer le générateur    | `assemble-pi-and-screen` Monter mon Pi derrière l’écran |              20 min | L’ordinateur et ses nappes, branchés hors tension                               | Pi vissé par 4 vis M2.5, nappe 15→15 sans pli, rouge broche 2 et noir broche 6 vérifiés par l’adulte avant l’enfoncement ; bureau en portrait, menu ouvert au doigt, arrêt par le menu | Nom du générateur, sans prénom                                    |
|                                                  | `measure-and-print-stand` Mesurer et imprimer mon pied  | 20 min + impression | Vérifier une cote officielle en mesurant soi-même                               | Entraxe des pattes d’angle (≈ 70,7 × 140 mm) mesuré trois fois sur la largeur et une fois sur la hauteur, trou pris à 2,0 mm ; impression lancée par l’adulte                          | Couleur du PLA                                                    |
|                                                  | `fix-screen-on-stand` Poser l’écran sur son pied        |              15 min | Comparer deux mesures, seuil d’alerte                                           | 4 vis entrées à la main sans forcer (critère de réussite) ; > 0,5 mm d’écart = alerte à montrer à l’adulte ; écran stable, fiche micro-USB sans contact                                | Place du câble (l’adulte la pose)                                 |
| `my-clothes-lists` Mes listes de vêtements       | `photograph-my-clothes` Mes vêtements en photos         |              20 min | **Séance sans écran pour l’enfant, sans conduite d’arrêt** (rien n’est branché) | ≥ 3 listes, ≥ 3 vêtements cochés chacune ; photos sans personne, reflet, nom ni logo                                                                                                   | **Les listes** (trois proposées, modifiables), les vêtements      |
|                                                  | `one-list-per-folder` Une liste par dossier             |              20 min | Fichiers, dossiers, extension                                                   | ≥ 3 dossiers, ≥ 3 photos `.jpg` en minuscules chacun ; photos effacées du téléphone et du cloud                                                                                        | Vêtement préféré à guetter                                        |
| `program-the-generator` Programmer le générateur | `random-outfit` Une tenue au hasard en Python           |              20 min | Écrire un programme en texte                                                    | `tenue.py` dans `tenues`, 3 images de 300 px au hasard ; `IndexError` provoquée et lue                                                                                                 | Titre, taille des images                                          |
|                                                  | `first-button` Mon premier bouton                       |              20 min | `def`, indentation, paramètre, `PushButton`, fenêtre normale                    | Le bouton change la tenue ; une liste vide donne encore `IndexError` ; copie `tenue-1.py`                                                                                              | Texte du bouton                                                   |
|                                                  | `empty-list-and-full-screen` Plein écran et liste vide  |              20 min | `if`/`else`, `None`, `hide`/`show`, plein écran + Quitter                       | Liste vide : message, image cachée, 3 boutons visibles ; `moi_meme` écrite seul                                                                                                        | Textes des boutons et du message                                  |
|                                                  | `make-it-mine` Mon option, et où vit mon générateur     |              20 min | Une règle de son choix ; installation dans la chambre                           | Option qui marche sur 3 tirages, expliquée en une phrase ; générateur à sa place, **quatre règles** sues ; choix sur les photos                                                        | **L’option (A, B, C, D ou aucune)**, garder ou effacer ses photos |

Chaque leçon contient une étape « Sécurité : … » avant le geste concerné, au moins une étape « À toi de choisir », une « Pause d’écran » en avant-dernière position et une dernière consigne « Résultat attendu. », suivie d’un « Raconte » facultatif. Les étapes « Pour l’adulte, avant la séance » (2 dans `assemble-pi-and-screen`, 1 dans `measure-and-print-stand`, 1 dans `photograph-my-clothes`, 2 dans `one-list-per-folder`, 1 dans `make-it-mine`) ne comptent pas dans la durée.

`measure-and-print-stand` se fait avant l’impression, `fix-screen-on-stand` après, pied froid (comme `start-and-watch` puis `unbox-my-object`).

Mots lus par l’enfant (étapes et paragraphes « Pour l’adulte » exclus, code compris), troisième passage, FR / EN : 965 / 984, 839 / 813, 442 / 463, 449 / 461, 585 / 589, 845 / 834, 750 / 725, 879 / 846 et 1 162 / 1 143. Pour `make-it-mine`, l’enfant ne lit qu’une des quatre options : environ 900 mots réellement lus. Les étapes de sécurité des leçons à Pi allumé utilisent un bloc compact commun (environ 190 mots, contre 260 à 450 avant) ; celle de `assemble-pi-and-screen` reprend mot pour mot le texte allégé de la relecture, plus la posture, « Tu ne branches et tu ne débranches rien » et la phrase « éclair ou thermomètre » : 351 mots FR, 347 EN. La règle du Wi-Fi n’y figure plus ; elle reste dans `one-list-per-folder`, et le Wi-Fi est coupé par overlay.

## Programme de référence

Version FR finale de `empty-list-and-full-screen` (identifiants en français ; la version EN traduit tout : `pick_random(list_name)`, `change(frame, list_name)`, `new_outfit`, `my_choice`, images `top`, `bottom`, `shoes`, dossiers `tops`, `bottoms`, `shoes`, dossier `outfits`, fichier `outfit.py`, message `"No photo in " + list_name`, « You choose yourself! »). Dans les leçons, l’indentation est écrite avec des points `·`, et les leçons disent : « Les points ne se tapent jamais, ni ·, ni point ordinaire ».

```python
import glob
import os
import random
from guizero import App, Picture, PushButton, Text

os.chdir(os.path.dirname(os.path.abspath(__file__)))

def au_hasard(dossier):
    photos = glob.glob(dossier + "/*.jpg")
    if not photos:
        return None
    return random.choice(photos)

def changer(cadre, dossier):
    photo = au_hasard(dossier)
    if photo is None:
        message.value = "Pas de photo dans " + dossier
        cadre.hide()
    else:
        cadre.image = photo
        cadre.show()

def nouvelle_tenue():
    message.value = ""
    changer(haut, "hauts")
    changer(bas, "bas")
    changer(chaussures, "chaussures")

def moi_meme():
    message.value = "Tu choisis toi-même !"

app = App(title="Ma tenue", bg="white")
app.text_size = 28
app.set_full_screen()
message = Text(app, text="")
haut = Picture(app, width=300, height=300)
bas = Picture(app, width=300, height=300)
chaussures = Picture(app, width=300, height=300)
PushButton(app, text="Nouvelle tenue", command=nouvelle_tenue, width="fill")
PushButton(app, text="Je choisis moi-même", command=moi_meme)
PushButton(app, text="Quitter", command=app.destroy)
nouvelle_tenue()
app.display()
```

Progression :

- `random-outfit` : `App(title=…, width=600, height=1000)`, listes `photos_hauts`… et `Picture(image=random.choice(…))`. guizero fixe la fenêtre à 500 × 500 par défaut (`base.py`), ce qui couperait les trois images.
- `first-button` : `au_hasard(dossier)` sans protection, `nouvelle_tenue()`, un `PushButton(command=nouvelle_tenue)`, fenêtre normale. Une liste vide donne encore `IndexError`, montré exprès.
- `empty-list-and-full-screen` : le programme ci-dessus. `cadre.hide()` sur une liste vide évite le défaut de guizero 1.6.0 : une `Picture` sans image compte `width`/`height` en lignes de texte Tk et pousserait les boutons hors de l’écran (`tkmixins.py`, `label` de Tk). `cadre.show()` la remontre dès qu’une photo revient.
- `os.chdir` gardé dès `random-outfit`, avec une phrase : il place le programme dans son dossier, pour le lancement automatique.
- Bouton « Quitter » écrit en même temps que `set_full_screen()` ; textes courts (« 20 lettres environ ») à cause de `text_size = 28`.
- Images carrées, parce que `Picture` étire l’image (`resize` sans ratio, `utilities.py`) : `mogrify` recadre en 600 × 600 avant le rangement.

Options de `make-it-mine` : A, pas deux fois la même (`sauf` / `skip`, compare `cadre.image`, qui renvoie le chemin donné) ; B, `when_clicked` sur chaque image ; C, une liste `vestes` / `jackets`, images à 230 px, avec une nouvelle séance photo complète et l’étape adulte de préparation refaite, commandes comprises (« si la séance photo ne tient pas aujourd’hui, choisis une autre option ») ; D, limite choisie par l’enfant (`limite`, `tirages`, `global`) : avec `limite = 3`, « À toi de choisir ! » s’affiche au 4ᵉ appel de `nouvelle_tenue`, soit le tirage de départ, 2 nouvelles tenues, puis le message au 3ᵉ toucher. Aucune limite n’est imposée.

**Contrôles du code** (30/12, second passage). Les extraits FR et EN sont générés depuis une seule source, assemblés et exécutés depuis `/`, hors du dossier du programme, contre un guizero factice doté de `hide()`/`show()` :

- combinaisons sans option, A, B, C, D et ABCD, en FR et en EN : compilation, `os.chdir` qui retrouve les listes, `.JPG` ignoré, « Tu choisis toi-même ! » / « You choose yourself! » ;
- liste `chaussures` vide : message « Pas de photo dans chaussures » / « No photo in shoes », image des chaussures cachée (`visible` faux), les deux autres visibles, **les trois boutons toujours visibles** ;
- une seule photo avec A : la même photo revient sans erreur ;
- programmes de `random-outfit` et de `first-button` : tirage correct listes pleines, `IndexError: Cannot choose from an empty sequence` liste vide, bouton qui change les trois images.

Rien n’a encore tourné sur un vrai Pi.

## Matériel et coût

| Article                                                                                                              | Coût indicatif                                                                                              | Remarque                                                                                             |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Raspberry Pi 3 (B ou B+)                                                                                             | déjà possédé                                                                                                | Compatible écran (« Raspberry Pi B+ and later ») et Raspberry Pi OS 64 bits (3B, 3B+)                |
| Touch Display 2, 7" (2 nappes, câble GPIO, 8 vis M2.5)                                                               | 74,95 € (LDLC, relevé le 29/12/2026 ; éco-participation à confirmer au panier) ou 68,40 € (Kubii, non daté) | Nappe 15→15 pour le Pi 3                                                                             |
| Alimentation officielle micro-USB 5,1 V 2,5 A                                                                        | à relever à l’achat                                                                                         | « official and recommended micro USB power supply for all micro USB-powered Raspberry Pi computers » |
| Carte microSD 32 Go                                                                                                  | 9,60 € (Kubii, non daté)                                                                                    |                                                                                                      |
| PLA du pied                                                                                                          | environ 5 €                                                                                                 | Fichier existant choisi par l’adulte                                                                 |
| Multiprise à interrupteur, clavier et souris USB, clé USB réservée au générateur, câble Ethernet, détecteur de fumée | existants                                                                                                   | Détecteur testé dans la chambre ou le couloir                                                        |
| Tournevis cruciforme M2.5, chiffon, bol à couvercle, pile de livres, drap uni, ruban de masquage, carnet             | existants                                                                                                   |                                                                                                      |

Total à acheter, Pi déjà là : environ 100 € (écran, alimentation officielle d’environ 10 €, carte et PLA), prix à relever le jour de l’achat. Aucune caméra : la décision du 28/12 tient.

## Rôles

| Geste                                                                                                                                                                                     | Enfant                                                        | Adulte                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Carte microSD (Imager, nom d’hôte `atelier-pi`, compte neutre, Wi-Fi préremplie effacée), `disable-wifi` et `disable-bt` dans `config.txt`, mises à jour par Ethernet, paquets, `sudo -k` | —                                                             | seul, hors séance                                                                                                                 |
| Liste d’avant la mise sous tension                                                                                                                                                        | la refait avec l’adulte après un arrêt                        | à chaque allumage, même le matin                                                                                                  |
| Multiprise, bloc, câble micro-USB                                                                                                                                                         | jamais, même si l’adulte tarde                                | toujours : allume le matin, coupe après l’usage, le soir et quand la maison est vide                                              |
| Nappe et câble GPIO, vis, Pi débranché                                                                                                                                                    | fait, adulte à côté                                           | vérifie avec le guide officiel **avant** que l’enfant enfonce le câble                                                            |
| Choix du pied, licence, essai d’une vis                                                                                                                                                   | —                                                             | seul                                                                                                                              |
| Mesures, tranchage en copilote                                                                                                                                                            | fait, sans cliquer sur « Imprimer »                           | débranche le câble micro-USB et le vérifie avec l’enfant                                                                          |
| Lancement, arrêt, retrait du pied, ébavurage (lunettes)                                                                                                                                   | regarde à distance                                            | fait                                                                                                                              |
| Photos                                                                                                                                                                                    | choisit, pose à plat, cadre, déclenche si l’adulte le propose | son téléphone, sauvegarde coupée ou mode avion, copie par clé, `mogrify`, contrôle GPS, effacement téléphone, cloud et corbeilles |
| Dossiers, renommage, rangement                                                                                                                                                            | fait                                                          | —                                                                                                                                 |
| Réseau (icône Wi-Fi)                                                                                                                                                                      | jamais                                                        | seul                                                                                                                              |
| Programmation                                                                                                                                                                             | fait seul (adulte à portée de voix)                           | premier essai au doigt avec lui                                                                                                   |
| Essai d’une heure, `vcgencmd`                                                                                                                                                             | —                                                             | avant l’installation dans la chambre                                                                                              |
| Transport jusqu’à la chambre                                                                                                                                                              | dégage la place                                               | débranche, porte à deux mains par les bords de l’écran, rebranche multiprise coupée                                               |
| Lancement automatique (facultatif)                                                                                                                                                        | —                                                             | fait                                                                                                                              |
| Effacer les photos                                                                                                                                                                        | décide, fait avec l’adulte                                    | supprime `~/.cache/thumbnails`, réécrit la carte si le Pi change d’usage                                                          |

## Sécurité

La consigne la plus prudente l’emporte. Les mots « sûr », « sans danger », « vite » et « 50 °C » sont absents ; « safe » n’apparaît que dans « safety ».

- **Conduite d’arrêt**, mot pour mot comme `circuitStopConduct`, dans les six leçons où le Pi est allumé (`assemble-pi-and-screen`, `one-list-per-folder`, `random-outfit`, `first-button`, `empty-list-and-full-screen`, `make-it-mine`) : dans un **bloc compact commun** (`one-list-per-folder`, `random-outfit`, `first-button`, `empty-list-and-full-screen`, `make-it-mine`, et sous une forme proche dans `assemble-pi-and-screen`), en trois paragraphes : posture (« Dos contre le dossier, écran à une longueur de bras ; agrandis le texte de Thonny avec Ctrl et + si tu dois te pencher. Mal aux yeux, à la tête ou au dos : on s’arrête. Pas d’écran dans l’heure avant le coucher. ») ; Pi allumé et écran (carte chaude, « Tu ne branches et tu ne débranches rien. », éclair ou thermomètre « (vérifie sur ton écran) », image noire ou bizarre, écran fêlé, coupure dite tout de suite) ; puis « Si le Pi, l’écran ou le bloc chauffe fort, sent le brûlé ou fume, si un liquide se renverse dessus, si ça crépite ou si tu vois une étincelle : ne touche plus rien, éloigne-toi et appelle l’adulte. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. Si la fumée continue ou si tu vois une flamme, tu sors de la pièce sans rien emporter. » La phrase « On s’arrête là… » n’apparaît qu’une fois par bloc. Adaptations : réseau et fenêtre « Partager » dans `one-list-per-folder`, « Tu touches le verre du bout du doigt… » dans `empty-list-and-full-screen`, quatre règles et place de l’objet avant le bloc dans `make-it-mine`. `measure-and-print-stand`, `fix-screen-on-stand` et `photograph-my-clothes` ne l’ont pas : le Pi n’y est jamais sous tension (débranché et vérifié avec l’enfant pour les deux premières, rien de branché pour la séance photo).
- **Liste d’avant la mise sous tension** (note adulte de la leçon 1) : écran ni fêlé ni cassé ; nappe et câble rouge et noir en place ; rien ne touche la carte ; pied stable, rien ne couvre le Pi ; surface sèche ; un adulte à la maison. Après un arrêt pour chaleur, odeur, fumée, verre cassé ou liquide : pas de remise sous tension le jour même, cause cherchée Pi refroidi et débranché, liste refaite avec l’enfant. Chaque allumage suit le même ordre : multiprise coupée, câble micro-USB branché (leçon 1 : « Pour l’adulte : multiprise coupée, branchez le câble micro-USB dans le Pi. Refaites la liste d’avant la mise sous tension, puis allumez la multiprise. » ; ensuite : « vérifiez que le câble micro-USB est branché dans le Pi »), liste refaite, multiprise allumée. La préparation des photos se termine par « Puis éteignez par le menu et coupez la multiprise. »
- **Conduite de l’adulte** : couper l’interrupteur de la multiprise, puis retirer du mur la fiche de la multiprise en la tenant, jamais par le câble ; ne pas saisir le bloc s’il est très chaud ou s’il fume ; ne pas toucher la carte ; ligne « Flammes » de la fiche d’urgence ; ne jamais ouvrir le bloc. Prudence de l’atelier : aucune source officielle ne la décrit.
- **Exception secteur, dans ce parcours seulement** (`electrical-safety` inchangée) : l’étape « Sécurité : le Pi, son bloc et l’écran en verre » cite « Jamais de prise murale ni de secteur » et « jamais de chargeur ni de batterie externe » (EN “Never a wall socket or mains power”, “never a charger or a power bank”, vérifiés dans `electronics`), dit qu’elles ne changent pas et restent vraies pour la micro:bit et tous les montages, puis pose l’exception unique : le bloc officiel de ce Pi, qui transforme le courant dangereux en 5 V ; l’adulte le branche, l’allume et le coupe ; l’enfant reste du côté 5 V et ne touche ni la prise, ni la multiprise, ni le bloc, ni son câble micro-USB ; un autre bloc ou un chargeur de téléphone n’est pas l’exception ; le Pi n’est jamais allumé sans surveillance.
- **Pi allumé** : « tu ne touches pas la carte au dos de l’écran : elle peut être chaude, même juste après l’arrêt. Tu ne branches et tu ne débranches rien. »
- **Câble GPIO** : rouge broche 2, noir broche 6, vérifié par l’adulte sur le guide officiel **avant** que l’enfant enfonce quoi que ce soit (« Connecting the power cable incorrectly can damage the display »). Le Touch Display 2 tire son 5 V du GPIO : si l’éclair jaune apparaît, changer de bloc ou de câble plutôt qu’ajouter un appareil USB (note de `verification-2026-12-30.md`, reprise dans « À vérifier »).
- **Verre** : « The display surface is fragile and has the potential to shatter » (product brief, p. 5). Texte enfant dans chaque leçon où l’écran est manipulé ou allumé, dont « Tu t’es coupé, même un peu : tu le dis tout de suite. » Conduite adulte de coupure par le verre dans la note de la leçon 1 (sans modifier la fiche partagée) : éclat planté laissé en place, 15 ou 112 ; sinon compression 10 minutes ; plaie profonde, à la main ou près de l’œil : consultation immédiate ; ligne à ajouter à la main sur la fiche, avec l’endroit de la multiprise (NHS, sante.fr, service-public.fr).
- **Nappe** : jamais pliée, jamais pincée, jamais passée dans le pied. **Vis** : à la main, sans forcer ; bol fermé ; « Petites pièces et chutes rangées : un petit enfant pourrait les avaler. »
- **Pied** : PLA uniquement ; dos ouvert ; jambe arrière au-delà de l’aplomb ; fiche micro-USB sans contact ; « l’adulte le débranche et le vérifie avec toi » avant toute mesure ou vissage ; on ne porte jamais l’ensemble par le pied ; l’adulte lance l’impression après la liste 45 °C / 40 °C ; ébavurage par l’adulte avec lunettes ; pied ni tiède ni mou près du Pi après l’essai d’une heure.
- **Condensation et nettoyage** : « Ne pose pas l’écran près d’une fenêtre ouverte en hiver ni juste après l’avoir rentré du froid. » est dans la sécurité de `make-it-mine`, près de la place de l’objet ; « On n’essuie l’écran qu’éteint et débranché, avec un chiffon sec. » reste dans `fix-screen-on-stand`. L’enfant ne pose pas le câble micro-USB : il montre du doigt où il devrait passer, l’adulte le pose.
- **Hauteur** : générateur sur un bureau ou une étagère basse, à hauteur de mains, sans monter sur rien ; pour les photos, drap par terre, personne ne monte sur une chaise ni sur le lit.
- **Chambre, quatre règles** (`make-it-mine`, résumé) : matin seulement ; après le tirage, Quitter puis arrêt par le menu, l’adulte coupe la multiprise quand le voyant vert ne clignote plus ; jamais dans l’heure avant le coucher ; le soir et quand personne n’est à la maison, la multiprise reste coupée. L’adulte allume le matin ; l’enfant ne touche jamais la multiprise, même si l’adulte tarde : ce jour-là, il choisit sa tenue seul. Le résumé dit « il coupe tout après l’usage et le soir ».
- **Essai thermique** avant la chambre : une heure en présence de l’adulte, `vcgencmd measure_temp` et `vcgencmd get_throttled` (0x0 = rien à signaler). Sous-tension (bit 0x1, ou 0x10000 pour une sous-tension passée), ralentissement (0x4) ou 80 °C : pas d’installation avant d’avoir trouvé la cause ; le seul bit 0x8 (limite douce de 60 °C du 3B+) est normal ; tous les modèles ralentissent entre 80 et 85 °C (`frequency-management.adoc`, `overclocking.adoc`).
- **Chambre, côté adulte** : détecteur de fumée testé ; copie de la fiche d’urgence près du générateur, visible sans monter, avec l’endroit de la multiprise ; extinction automatique de l’écran en complément, si les réglages la proposent ; enfant : « Montre du doigt la fiche d’urgence. »
- **Posture** dans toutes les leçons à écran : « Dos contre le dossier, écran à une longueur de bras. Mal aux yeux, à la tête ou au dos : on s’arrête. » ; « Agrandis le texte de Thonny avec Ctrl et + si tu dois te pencher. » ; pause d’écran à la fin de chaque leçon.
- **Premier démarrage** : « La toute première fois, le Pi prépare sa carte : il peut redémarrer tout seul une fois et mettre quelques minutes. Attends sans rien débrancher. »
- **Pas de machine à sous** : ni série, ni points, ni son, ni notification, ni animation de rouleaux, ni clignotement ; bouton « Je choisis moi-même » ; limite de tirages seulement si l’enfant la choisit, avec son nombre.

## Vie privée

- Photos prises **au téléphone de l’adulte seulement**, pas de caméra. Avant la séance : localisation de l’appareil photo coupée, sauvegarde automatique dans le cloud coupée ou, à défaut, mode avion de la première photo jusqu’à l’effacement. L’adulte copie les photos sur le Pi et les efface du téléphone le jour même, juste après la séance, corbeille comprise (Pi mis à jour avant la séance pour que `mogrify` soit installé) ; JPEG « Le plus compatible » sur iPhone. Le format carré devient facultatif.
- Seulement des vêtements posés à plat sur un drap uni : jamais une personne, même un bout de bras, ni reflet, fenêtre, affiche ou pièce reconnaissable ; étiquette au nom retournée ; vêtement au nom ou au logo d’une école ou d’un club retourné, ou pas photographié.
- Traitement par l’adulte sur le Pi : copie par une clé USB réservée au générateur dans `~/tenues/a-trier`, puis `sudo apt install imagemagick` (leçon 5) et `mogrify -auto-orient -strip -resize 600x600^ -gravity center -extent 600x600 ~/tenues/a-trier/*` : redresse selon la balise EXIF avant de la retirer, retire les métadonnées (« removes metadata such as EXIF camera information (including GPS location) »), recadre en carré. `mogrify` écrase les originaux, ce qui est voulu ici. Contrôle : `exiftool -a -G1 ~/tenues/a-trier | grep -i gps` ne doit rien afficher. La visionneuse (Eye of MATE) redresse seule les photos, guizero et Pillow non : l’enfant lit « La vraie vérification viendra dans ton programme : si une image y est couchée, montre-la à l’adulte. »
- Effacement : téléphone, sa corbeille, le cloud et sa corbeille (Google Photos et iCloud gardent 30 jours) ; clé éjectée puis vidée ; `~/.cache/thumbnails` supprimé par l’adulte en fin de parcours. Le « Résultat attendu » de `one-list-per-folder` dit « effacées du téléphone et du cloud ». La phrase « Rien d’autre n’est à effacer ailleurs » est retirée ; `make-it-mine` dit : « Les photos ne sont jamais allées sur Internet par le Pi. L’adulte vérifie qu’elles ne sont plus sur son téléphone, dans sa corbeille, son cloud et sa corbeille, ni sur la clé. »
- Noms neutres : nom d’hôte `atelier-pi` / `workshop-pi`, compte `atelier` / `workshop`, dossiers `tenues`, `hauts`, `bas`, `chaussures`, fichiers comme `pull-bleu.jpg`, jamais de prénom.
- Réseau : Imager préremplit et garde le Wi-Fi de l’ordinateur, l’adulte l’efface (Options › Saved Customisation › Clear pour ne rien garder). Sans mot de passe d’administration, la règle polkit de NetworkManager laisse l’utilisateur rejoindre un réseau depuis l’icône : `dtoverlay=disable-wifi` et `dtoverlay=disable-bt` sont donc **toujours** ajoutés dans `config.txt` (overlays officiels, valables pour le Pi 3) ; l’Ethernet reste pour les mises à jour. Enfant : « L’icône du réseau, c’est l’adulte : tu ne connectes jamais le Pi au Wi-Fi. » SSH et Raspberry Pi Connect restent éteints.
- `sudo` : la saisie reste valable un moment et pour tous les terminaux du compte (`timestamp_type=global` dans l’image Pi OS) ; chaque étape adulte avec `sudo` finit par `sudo -k`, puis le Terminal est fermé avant de rendre le Pi. Contrôle : `sudo -k; sudo true; sudo -k`.
- Les photos restent sur le Pi : ni Internet, ni Prométhée, ni messagerie (choix plus prudent que l’ADR 0003). Les preuves sont dans le carnet papier.
- Fin du parcours : l’enfant garde ou efface ses photos ; l’adulte réécrit la carte si le Pi change d’usage ou de main. Aucune URL de suivi.

## Écarts assumés

1. **Chambre et HCSP.** Le HCSP écrit que « la présence d’écran(s) dans la chambre est à interdire » et qu’« aucun écran ne doit être allumé et/ou utilisé 1h avant l’endormissement ». Aurélien a choisi la chambre, éteint le soir (30/12). Le parcours écrit les quatre règles à l’enfant et, dans la note adulte de `make-it-mine`, cite le HCSP et dit que c’est un choix de la famille, avec détecteur de fumée, fiche d’urgence près du générateur et essai thermique préalable.
2. **Exception secteur.** Écrite dans ce parcours seulement, sans modifier `electronics` ni `circuit.check` ; les deux règles d’`electrical-safety` sont citées mot pour mot et déclarées inchangées.
3. **Mises à jour peu fréquentes.** Raspberry Pi recommande des mises à jour « daily or if that’s not feasible, at least once a week ». Le Pi reste hors réseau (Wi-Fi et Bluetooth coupés par overlay) : l’adulte rebranche l’Ethernet à son rythme. Écrit dans la note adulte de `one-list-per-folder`.
4. **Pi sous tension dans la chambre** : jamais sans adulte à la maison, multiprise coupée après l’usage, le soir et quand la maison est vide.
5. **Durée totale** : 9 leçons au lieu du plafond de 6 du premier brief, confirmé par Aurélien le 30/12.
6. **Séance sans conduite d’arrêt** : `photograph-my-clothes` n’a ni écran pour l’enfant ni Pi allumé ; sa « Sécurité » porte sur la vie privée et sur la hauteur (drap par terre).

## À vérifier sur le Pi réel

1. Le toucher sur `PushButton` et sur `Picture.when_clicked` sous labwc et XWayland.
2. `Picture.hide()` / `show()` : une liste vide au démarrage garde-t-elle les trois boutons dans l’écran ? Mise en page en portrait : 3 images de 300 px, message et 3 boutons dans 1 280 px ; fenêtre de 600 × 1 000 avec la barre des tâches.
3. `sudo apt install python3-guizero libimage-exiftool-perl imagemagick` ; `python3 -c "import guizero"` ; le nom de la commande `mogrify` sur Trixie (ImageMagick 7 du paquet Debian : `mogrify` ou `magick mogrify`) et le résultat de la commande sur une photo de téléphone (redressée, 600 × 600, `exiftool | grep -i gps` vide).
4. Wi-Fi : effet de `dtoverlay=disable-wifi` et `disable-bt` sur le Pi 3 (icône réseau sans réseau sans fil) ; sans eux, la règle polkit laisse-t-elle bien rejoindre un réseau sans mot de passe ? Effacement du Wi-Fi prérempli dans Imager (libellés).
5. `sudo` : durée réelle du cache (Debian : 15 min ; la page Raspberry Pi parle de 5) ; `sudo -k; sudo true; sudo -k` redemande le mot de passe.
6. Seuil thermique : après une heure, `vcgencmd measure_temp` et `vcgencmd get_throttled` (0x0 attendu) ; limite douce à 60 °C sur un 3B+ ; tenue du pied en PLA (ni tiède ni mou).
7. `wfplug-power` : icônes d’éclair (sous-tension) et de thermomètre en haut de l’écran, telles que l’enfant les verra ; libellés exacts.
8. Les quatre pattes d’angle : une vis M2.5 fournie y prend-elle, quelle longueur ? (trou de Ø 2,0 mm dans le STEP, aucune source officielle sur le taraudage).
9. Place de la fiche micro-USB par rapport à la jambe du pied choisi.
10. Le premier démarrage (redimensionnement de la carte, un redémarrage possible) et le démarrage du Pi 3 au retour du courant ; voyant vert visible derrière l’écran à l’arrêt.
11. Lancement automatique : `--merge-config` ou non, une seule barre des tâches après la copie, connexion automatique au bureau.
12. Nappe 15→15 sur le Pi 3 : détection de l’écran, sérigraphies DISPLAY et CAMERA, sens des contacts.
13. Libellés à l’écran : « Programmation », « Éteindre », gestionnaire de fichiers (« Créer un nouveau », « Dossier », « Renommer », corbeille), Thonny en français (« Enregistrer sous… », « Ouvrir… », Ctrl et +), visionneuse, extinction automatique de l’écran dans les réglages.
14. Vitesse du Pi 3 qui affiche trois images de 600 × 600 à chaque toucher.

## Décisions et doutes

Tranché par Aurélien le 30/12 :

- 9 leçons de 15 à 20 minutes, au lieu des 6 du premier cadrage.
- Conduite « coupure par le verre » de la leçon 1 approuvée (ADR 0003). Elle reste dans la note adulte de la leçon 1, car le parent ne voit pas ce README dans l’app, et l’adulte la recopie à la main sur la fiche d’urgence partagée.

Restent ouverts :

1. Option : 10ᵉ leçon « Où vit mon générateur » si l’essai réel de make-it-mine ou de empty-list-and-full-screen dépasse 25 min.
2. Icônes éclair et thermomètre : faute d’essai réel, la consigne enfant dit « (vérifie sur ton écran) » au lieu de montrer l’icône ; à remplacer par un schéma de `illustrator` après l’essai.
3. Fichier du pied à choisir, licence lue par Aurélien.
4. Avec deux listes vides, le message ne nomme que la dernière.

## Évolution proposée

Hors de ce parcours, décision de développement : afficher les blocs de code des consignes en `white-space: pre-wrap` avec une police à chasse fixe dans `apps/web/src/features/curriculum/LessonSteps.tsx` (par exemple, un paragraphe dont les lignes commencent par des espaces, ou un bloc balisé). Les points `·` deviendraient inutiles et l’enfant pourrait recopier le code tel quel. Ce changement demanderait ses tests (Vitest pour le composant, Playwright pour une leçon), une révision du parcours par `--revise-from`, et l’avis de `stitch-designer` sur la maquette.

## Contrôles faits

- **Validation Zod** le 30/12/2026, troisième passage, avec `promethee-pn` et `tsx`. Dans le dépôt, `content-sources.test.ts` (cadre de sécurité des parcours d’atelier et conduite entière dans les six leçons où le Pi est allumé) et `quiz-citations.test.ts` le vérifient à chaque CI. Schémas importés depuis `packages/contracts/src/` : `courseSourceSchema`, `quizSourceSchema` et `exerciseSourceSchema` (chaque question). Le script vérifiait aussi :
  - `audience` = `{ minAge: 11 }`, aucun « 50 °C » ;
  - « fiche d’urgence » / « emergency sheet » dans un titre de la première leçon ;
  - durées de 15 à 20 min, une étape « Sécurité… » par leçon, une dernière consigne « Résultat attendu. » / « Expected result. » ;
  - parité FR/EN de la conduite `circuitStopConduct` ;
  - un quiz par leçon, nommé `<lesson>.json`, avec le bon `module` ;
  - les citations des quiz, avec la même logique que `quiz-citations.test.ts` (énoncé, explication, bonne réponse).

  Résultat au troisième passage : `OK: courseSourceSchema + quizSourceSchema + exerciseSourceSchema + citations (142), 9 leçons, 175 min, 9 quiz`.

- **Script Python local** : même nombre d’étapes, de paragraphes, de lignes et de points en FR et en EN ; mêmes nombres ; consignes de 2 114 caractères au plus (limite : 4 000) ; apostrophes typographiques hors commandes et messages d’erreur ; aucune mention du Pi 5.
- **Code** : voir « Programme de référence ».

## Publication

Non publié. Après l’essai sur le matériel réel et le GO d’Aurélien : `pnpm content:publish content/outfit-generator/course.json`, puis chaque quiz avec `pnpm content:publish-quiz outfit-generator content/outfit-generator/quizzes/<lesson>.json`. Ne jamais lancer la publication sur la base réelle sans ce GO. Toute révision ultérieure passera par `--revise-from` (ou `--extend` pour un simple ajout), selon le README racine.

## Sources

**Raspberry Pi (fabricant)**

- Touch Display 2 : [documentation](https://www.raspberrypi.com/documentation/accessories/touch-display-2.html) (compatibilité « B+ and later », nappe 15→15 pour « Raspberry Pi 4 or earlier », connecteur `DISPLAY`, contacts vers l’Ethernet et l’USB, rouge broche 2 et noir broche 6, quatre vis M2.5, image « up to one minute », portrait 720 × 1280) ; [product brief](https://pip-assets.raspberrypi.com/categories/1083-raspberry-pi-touch-display-2/documents/RP-009106-MM-8-touch-display-2-product-brief.pdf) (verre fragile, surface non conductrice, nappe, filetage, cotes 70,71 × 140 mm) ; [STEP 7" (MIT, « for guidance only »)](https://pip-assets.raspberrypi.com/categories/1083-raspberry-pi-touch-display-2/documents/RP-009154-DD-3-raspberry-pi-touch-display-2-step-7inch.zip).
- [Alimentations](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc) (Pi 3 B et B+ : 2,5 A, micro-USB « up to the Raspberry Pi 3 ») et [alimentation officielle micro-USB](https://www.raspberrypi.com/products/micro-usb-power-supply/) (5,1 V 2,5 A).
- [Documentation des ordinateurs](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html) (ralentissement entre 80 et 85 °C ; « heatsinks are not necessary to prevent overheating damage »).
- [Systèmes d’exploitation](https://www.raspberrypi.com/software/operating-systems/) (Raspberry Pi OS avec bureau 64 bits du 24/12/2026, Trixie, compatible 3B et 3B+) ; [manifeste de l’image standard](https://downloads.raspberrypi.com/raspios_arm64/images/raspios_arm64-2026-12-24/2026-12-24-raspios-trixie-arm64.info) (Thonny 4.1.7, Pillow, labwc, Eye of MATE ; ni guizero ni exiftool).
- [Mise à jour de sécurité de Raspberry Pi OS](https://www.raspberrypi.com/news/a-security-update-for-raspberry-pi-os/) (`sudo` avec mot de passe sur les installations neuves) ; [mises à jour](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/updating.adoc) ; [SSH](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/remote-access/ssh.adoc) ; [Connect](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/services/connect/get-started.adoc) ; overlays : voir plus bas.
- [Nouvelle version de Raspberry Pi OS, 28/10/2024](https://www.raspberrypi.com/news/a-new-release-of-raspberry-pi-os/) (Wayland par défaut sur tous les modèles) ; [tutoriel du mode kiosque](https://www.raspberrypi.com/tutorials/how-to-use-a-raspberry-pi-in-kiosk-mode/) (`~/.config/labwc/autostart`).
- [Gestion de fréquence](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/frequency-management.adoc) et [overclocking](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/overclocking.adoc) (80–85 °C, limite douce de 60 °C du 3B+, bits de `get_throttled`).
- Imager : [options](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/imager/app-options.adoc) (Saved Customisation › Clear) et [personnalisation](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/imager/os-customisation.adoc) (Wi-Fi préremplie, nom d’hôte) ; [réseau](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/configuration/configuring-networking.adoc) ; [README des overlays, branche rpi-6.18.y](https://github.com/raspberrypi/linux/blob/rpi-6.18.y/arch/arm/boot/dts/overlays/README) (`disable-wifi`, `disable-bt`).
- [Safety and User Leaflet du Pi 3B+, RP-004067-DS-1](https://pip-assets.raspberrypi.com/categories/535-leaflet/documents/RP-004067-DS-1-Raspberry%20Pi%203B_%20Safety%20and%20User%20Leaflet.pdf) (5 V, 2,5 A minimum ; ni mention LPS ni âge).
- [pplug-power, `power.c`](https://github.com/raspberrypi-ui/pplug-power/blob/master/src/power.c) (icônes de sous-tension et de température) ; [pcmanfm-pi, vignettes](https://github.com/raspberrypi-ui/pcmanfm-pi/blob/master/src/libfm/base/fm-thumbnail-loader.c) ; [Eye of MATE, schéma GSettings](https://github.com/mate-desktop/eom/blob/master/data/org.mate.eom.gschema.xml.in) (rotation automatique).
- [sudoers de Raspberry Pi OS](https://github.com/RPi-Distro/raspberrypi-sys-mods/blob/pios/trixie/etc/sudoers.d/010_global-tty) (`timestamp_type=global`) ; [sudoers(5) Debian](https://manpages.debian.org/trixie/sudo/sudoers.5.en.html) ; [options de compilation Debian](https://sources.debian.org/src/sudo/1.9.16p2-3+deb13u5/debian/OPTIONS/) ; [règle polkit de NetworkManager](https://sources.debian.org/src/network-manager/1.52.1-1/debian/org.freedesktop.NetworkManager.rules/).
- [Safety and User Guide du Pi 5](https://pip-assets.raspberrypi.com/categories/1043-safety-info/documents/RP-006510-DS-1-Raspberry%20Pi%205%20e-label.pdf), pour les consignes générales seulement (surface non conductrice, ne pas couvrir, tenir par les bords) ; complété par la notice du 3B+ ci-dessus.

**Logiciel**

- guizero : [documentation](https://lawsie.github.io/guizero/) ; [code source 1.6.0](https://github.com/lawsie/guizero/tree/1.6.0/guizero) (`App` à 500 × 500 par défaut, `set_full_screen` et Échap, `Picture` étirée, `image` qui renvoie le chemin, `when_clicked`, `PushButton(width="fill")`) ; [paquet Debian Trixie](https://packages.debian.org/trixie/python3-guizero).
- [Thonny, `running.py`](https://github.com/thonny/thonny/blob/master/thonny/running.py) (`run.auto_cd`).
- labwc : [labwc-config(5)](https://labwc.github.io/labwc-config.5.html) (« reading only the first file identified », `--merge-config`).
- [ExifTool, documentation](https://exiftool.org/exiftool_pod.html) (`-a -G1`, lecture des balises GPS).
- ImageMagick : [options](https://imagemagick.org/command-line-options/) (`-auto-orient` lit et remet à zéro la balise d’orientation ; `-strip` « removes metadata such as EXIF camera information (including GPS location) »), [géométrie](https://imagemagick.org/command-line-processing/) (`^` : « Minimum values of width and height given; aspect ratio preserved »), [mogrify](https://imagemagick.org/mogrify/) (l’original est écrasé).
- [Pillow, ImageOps](https://pillow.readthedocs.io/en/stable/reference/ImageOps.html) (`exif_transpose` n’est pas appliqué automatiquement) ; guizero 1.6.0 [`tkmixins.py`](https://github.com/lawsie/guizero/blob/1.6.0/guizero/tkmixins.py) et [`Picture.py`](https://github.com/lawsie/guizero/blob/1.6.0/guizero/Picture.py) (`hide`, `show`) ; [Tk `label`](https://www.tcl-lang.org/man/tcl8.6/TkCmd/label.htm) (largeur en caractères sans image).

**Vie privée et santé**

- [Rapport HCSP de 2020, PDF](https://www.vie-publique.fr/files/rapport/pdf/273315.pdf).
- Coupures : [NHS, cuts and grazes](https://www.nhs.uk/conditions/cuts-and-grazes/) ; [sante.fr, plaies](https://www.sante.fr/plaies) ; [service-public.gouv.fr, numéros d’urgence](https://www.service-public.gouv.fr/particuliers/vosdroits/F33954).
- Corbeilles du cloud (30 jours) : [Google Photos](https://support.google.com/photos/answer/6128858?hl=fr) ; [iCloud Photos](https://support.apple.com/fr-fr/108922).
- CNIL : [partage de photos d’enfants](https://www.cnil.fr/fr/partage-de-photos-et-videos-de-votre-enfant-sur-les-reseaux-sociaux-quels-sont-les-risques) ; [8 recommandations pour les mineurs](https://www.cnil.fr/la-cnil-publie-8-recommandations-pour-renforcer-la-protection-des-mineurs-en-ligne) ; [question 1817](https://cnil.fr/fr/cnil-direct/question/1817).

**Prix**

- [LDLC, Touch Display 2 7"](https://www.ldlc.com/fiche/PB00655309.html) (29/12/2026) ; [Kubii, Touch Display 2](https://kubii.com/en/4466-raspberry-pi-touch-display-2.html) (non daté).

**Dans le dépôt**

- `content/electronics/course.json` (`electrical-safety`), `packages/contracts/src/circuit.ts` (`circuitStopConduct`), `content/my-first-print/README.md` (PLA uniquement, adulte opérateur), `content/microbit-night-light/course.json` (`print-the-case`, modèle des règles d’impression), `content/custom-object/course.json` (`read-a-calliper`, `measure-three-times`), `content/my-first-print/quizzes/` (modèle des quiz), `apps/api/src/modules/curriculum/quiz-citations.test.ts`, `packages/contracts/src/quiz.ts` et `exercise.ts`, `apps/web/src/features/curriculum/LessonSteps.tsx` (`pre-line`), `apps/api/src/modules/curriculum/content-sources.test.ts`, `docs/adr/0003-moteur-pedagogique.md`.
