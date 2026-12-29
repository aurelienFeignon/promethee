# Parcours Robot roulant micro:bit

Parcours **publié le 28 décembre 2026** sur GO d’Aurélien, dans `content/microbit-robot/`. Version 2 du 28 décembre 2026, versée dans le dépôt le même jour. Les notes de travail (relectures, `verification.md`) et les leçons reportées de la carrosserie restent hors dépôt dans `~/.cache/promethee-autonome/drafts/microbit-robot/`. Les essais réels listés plus bas restent à faire avec l’enfant. Slug `microbit-robot`.

**Version 2 du 28 décembre 2026.** Elle applique les trois relectures de la v1 : `relecture-securite.md`, `relecture-pedagogie.md` et `verification.md`, rangées hors dépôt avec les autres notes de travail, dans `~/.cache/promethee-autonome/drafts/microbit-robot/`. Elle applique aussi les décisions de l’orchestrateur du 28/12. Quand deux relectures divergeaient, la consigne la plus prudente l’a emporté. La v1 suivait `propositions-parcours.md` §2.1, corrigé par `propositions-parcours-verification.md`.

Treize leçons en cinq modules, **220 min** en tout : neuf leçons de 15 minutes et quatre de 20 minutes. L’enfant glisse dans un robot Kitronik :MOVE Motor la carte micro:bit V2 qu’il a programmée pour la veilleuse. Il fait avancer, tourner, puis arrêter le robot avec un bouton d’arrêt programmé. Il mesure des distances au capteur à ultrasons, arrête le robot devant un mur, puis lui fait éviter les obstacles. Il suit une ligne de ruban noir avec les deux capteurs de ligne, et termine par un défi qu’il choisit.

## Carrosserie reportée

Les leçons `draw-my-body`, `print-the-body` et `fit-the-body` sont **sorties de la v1**. Elles dépendent d’un fichier modélisé par l’adulte, de `my-first-print` et d’un essai réel, et Kitronik ne publie aucun gabarit de fixation.

- **Où elles sont.** Leurs textes et leurs quiz, tels qu’en v1, sont hors dépôt, dans `~/.cache/promethee-autonome/drafts/microbit-robot/later-body/` (`lessons.json` et `quizzes/`). Ils sont **sans les corrections des relectures**.
- **Corrections à leur appliquer avant de les ajouter :**
  - B3 (cheveux pris dans une roue) dans l’étape Sécurité de `fit-the-body` ;
  - la phrase type pour soulever le robot ;
  - « … sans couvrir les capteurs, les roues, l’interrupteur, ni les boutons A et B » dans `fit-the-body` s6 ;
  - « prise USB de la carte accessible » dans `print-the-body` s0 et `fit-the-body` s4 ;
  - fit-the-body Q1 b : « Pour changer la couleur des LED » ;
  - remettre « Ma première impression » en prérequis, et les leçons d’impression dans la note sur la fiche d’urgence ;
  - B par le dessus, qui devient « sur le devant de la carte ».
- **Comment les ajouter.** Après l’essai réel, on les ajoute dans le module `my-robot`, avant `my-challenge`, avec `pnpm content:publish content/microbit-robot/course.json --extend`. Il faudra aussi réaligner le résumé et `meet-the-robot` s1 (« portera une carrosserie que tu auras dessinée »), et publier leurs trois quiz.
- **Si l’ajout ne peut pas être additif.** Insérer avant `my-challenge` ou réécrire le résumé change le texte existant : il faudra alors `--revise-from`. Le README racine fixe la règle ; à vérifier au moment de l’ajout.

## Public

- **Audience : 11 ans et plus**, acceptée telle quelle par Aurélien le 28/12 au GO de publication. `audience` vaut `{ "minAge": 11 }`, sans `maxAge`. C’est l’âge donné par Kitronik (« Age 11+ », page produit, confirmé par `verification.md`).
  - Note adulte de `meet-the-robot` : « Kitronik indique 11 ans et plus pour ce robot : ce parcours suit cet âge. Restez à côté de l’enfant à chaque séance où le robot roule. »
- **Test du dépôt.** Le tableau « workshop courses safety frame » de `content-sources.test.ts` donne une valeur attendue par parcours : `minAge` 11 pour `microbit-robot`, 10 pour les autres parcours micro:bit.
- **Lecture** : l’enfant est tutoyé, l’adulte vouvoyé dans les notes « Pour l’adulte ».
- **Termes définis à leur première apparition** : robot, LED ZIP, buzzer, capteur à ultrasons, écho, capteur de ligne, extension, moteur, séquence, tourner sur place (spin), variable, vrai et faux, seuil (rappel), sinon si.

## Prérequis conseillé, sans blocage

- **« micro:bit : ma veilleuse »** (`microbit-night-light`), cité dans le résumé. Le parcours en reprend MakeCode sans compte, l’envoi sur la carte, les piles posées avec l’adulte, la conduite « pile chaude », la première condition et le seuil.
- « Ma première impression » n’est plus un prérequis. La fiche d’urgence, préparée dans les parcours imprimante, sert ici pour ses lignes « Flammes » et « Produit dans l’œil ».

## Plan

Mots lus par l’enfant : texte français des étapes, sans les notes ni les étapes « Pour l’adulte ».

| Module                           | Leçon                                          | Durée | Mots | Objectif observable                                                                           | Liberté                                      |
| -------------------------------- | ---------------------------------------------- | ----: | ---: | --------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Faire connaissance avec le robot | `meet-the-robot` : Découvrir le robot          |    15 |  469 | Nommer les parties, situer l’interrupteur (« ton arrêt »), emboîter les roues sans frottement | Nom du robot (sans prénom)                   |
|                                  | `power-the-robot` : Allumer le robot           |    15 |  567 | Carte dans la fente, 4 AA posées avec l’adulte, ON/OFF, roues immobiles                       | Garage, atteint debout, vérifié par l’adulte |
|                                  | `robot-extension` : Ajouter les blocs du robot |    15 |  543 | Projet `robot`, extension kitronik-move-motor, klaxon sur A                                   | Icône d’allumage                             |
| Rouler                           | `first-move` : Avancer, puis s’arrêter         |    15 |  586 | Séquence klaxon, avance, pause, arrêt ; distance mesurée en cm                                | Vitesse 30 à 60, pause 1 000 à 3 000 ms      |
|                                  | `turn-on-the-spot` : Tourner sur place         |    15 |  518 | Pause du quart de tour, à partir de spin 45 pendant 500 ms ; forme dessinée au sol            | Carré, L ou zigzag                           |
|                                  | `stop-button` : Mon bouton d’arrêt             |    20 |  611 | Variable `rouler` : immobile à l’allumage, roule après A, s’arrête après B                    | Icônes                                       |
| Voir les obstacles               | `measure-distance` : Mesurer une distance      |    15 |  473 | Tableau règle / capteur à 10, 20 et 30 cm ; 0 = pas d’écho                                    | Trois objets                                 |
|                                  | `stop-at-the-wall` : S’arrêter devant le mur   |    20 |  668 | Arrêt seul sans contact ; trois écarts en cm                                                  | **Seuil** de 10 à 30 cm                      |
|                                  | `avoid-obstacles` : Éviter les obstacles       |    20 |  644 | Environ une minute sans rester bloqué ; arrêt réel par B                                      | Sens et forme du virage                      |
| Suivre une ligne                 | `read-the-floor` : Lire le sol                 |    15 |  434 | Valeurs du blanc et du noir, seuil entre les deux, boucle fermée                              | **Seuil**, forme de la piste                 |
|                                  | `line-arrows` : Le robot montre le chemin      |    15 |  415 | « si / sinon si / sinon » vérifié à la main, roues immobiles                                  | Flèches                                      |
|                                  | `follow-the-line` : Suivre la ligne            |    20 |  543 | Au moins la moitié de la boucle sans aide, arrêt par B                                        | Vitesse 30 à 40                              |
| Mon robot                        | `my-challenge` : Mon défi                      |    20 |  722 | Défi essayé avec le bouton B, expliqué à la personne choisie, zone rangée                     | **Défi** et public                           |

**Total : 220 min** (9 × 15 + 4 × 20). `stop-button` passe à 20 min pour absorber les ajouts de sécurité. Les notes et l’étape adulte ne comptent pas dans la durée.

**Lecture plus longue qu’en v1.** Les ajouts de sécurité allongent le texte (jusqu’à 722 mots dans `my-challenge`). L’adulte peut lire l’étape Sécurité à voix haute. Les durées sont à mesurer à l’essai. La relecture pédagogique suggère de passer `read-the-floor` à 20 min si l’essai le confirme.

### Gabarit

Les étapes se suivent ainsi : « Objectif » avec sa note « Pour l’adulte », « Sécurité : … », l’activité, « À toi de choisir », « Si ça ne marche pas », « Garder la preuve », puis « Vérifier le résultat ». Cette dernière consigne commence par « Résultat attendu. » (« Expected result. ») et finit par une question « Raconte à l’adulte, si tu veux », non notée.

## Programme de référence

Projet `robot`, après `avoid-obstacles` :

```
au démarrage
  définir rouler à faux
  montrer l’icône [choix]        (effacée au premier ordre aux moteurs)
lorsque le bouton A est pressé
  klaxon de voiture sonore ; définir rouler à vrai ; montrer l’icône [départ]
lorsque le bouton B est pressé
  définir rouler à faux ; arrêtez ; montrer l’icône [arrêt]
toujours
  si rouler alors
    si mesurer la distance < [seuil] alors
      déplace Inverse à vitesse 40 ; pause (ms) 500
      si rouler alors
        spin Droite at vitesse 45 ; pause (ms) [quart de tour]
    sinon
      déplace Avant à vitesse 40
  sinon
    arrêtez
```

**Bouton B (corrigé en v2).** La relecture pédagogique a montré que le gestionnaire de B s’exécute pendant les pauses. En v1, après un appui sur B pendant le recul, la boucle reprenait et le robot pouvait encore faire son quart de tour. La v1 du README se trompait en écrivant que B était lu en fin d’itération.

- **Correction du programme.** Le quart de tour est maintenant dans un « si rouler alors » placé après le recul. B arrête donc le recul, et rien ne relance les moteurs ensuite.
- **Prudence maintenue.** Le texte garde le délai et place OFF avant la prise en main : « Par prudence : appuie sur B, attends qu’il soit immobile, compte jusqu’à trois, puis mets l’interrupteur sur OFF avant de le prendre. » Les dépannages de `stop-at-the-wall` et `avoid-obstacles` passent aussi par OFF avant de déplacer le robot.
- **Arrêt de référence.** B n’est pas un arrêt d’urgence : c’est un bouton de la carte, sur sa face avant. L’arrêt physique reste l’interrupteur.

Projet `suivre-ligne` (même cadre `rouler`, A, B) : si capteur gauche < seuil, le moteur gauche s’éteint et le droit avance à 30 ; sinon si capteur droit < seuil, l’inverse ; sinon, le robot avance à 30. Kitronik compare les deux capteurs entre eux, sans seuil : la note adulte le dit. Projets de mesure : `mesure-distance` et `capteur-ligne`, sans bloc moteur.

## Matériel et coût

| Matériel                                                     | Coût indicatif                                                                                                                                     | Remarque                                                                                                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kitronik :MOVE Motor                                         | 35,70 £ TTC chez Kitronik, relevé le 28/12/2026 ; environ 40 à 45 € TTC en France, selon le revendeur (extraits de recherche, à relever à l’achat) | Châssis, 2 roues, livret. Ultrasons, 2 capteurs de ligne, 4 LED ZIP, buzzer, interrupteur, porte-piles 4 × AA. Sans soudure ni outil. Le prix RS (36,37 £) n’a pas pu être relu. |
| Carte micro:bit V2 et câble USB                              | existants                                                                                                                                          | Ceux de la veilleuse. Une deuxième carte coûterait environ 20 €.                                                                                                                 |
| 4 piles AA alcalines                                         | quelques euros (à relever)                                                                                                                         | Sans chargeur.                                                                                                                                                                   |
| Ruban isolant noir, 10 à 20 mm                               | quelques euros (à relever)                                                                                                                         | Valeurs du tutoriel Kitronik.                                                                                                                                                    |
| Feuilles blanches ou carton clair, cartons, livres           | récupération                                                                                                                                       |                                                                                                                                                                                  |
| Ciseaux à bouts ronds, règle ou mètre ruban                  | existants                                                                                                                                          |                                                                                                                                                                                  |
| Gants de ménage (sans latex en cas d’allergie), sachet fermé | à la maison                                                                                                                                        | Pour une pile qui coule.                                                                                                                                                         |
| Carnet, crayon, fiche d’urgence papier                       | existants                                                                                                                                          |                                                                                                                                                                                  |

**Coût neuf : environ 45 à 55 €.**

**Piles.** On garde 4 AA alcalines, sans chargeur (règle A22 du projet). Kitronik ne mentionne pas les rechargeables sur sa fiche actuelle. Son ancienne fiche, reprise par un revendeur, indique « Nominal 4.8 - 6V » : des NiMH seraient donc probablement acceptées. Prométhée retient tout de même les alcalines.

## Sécurité

La consigne la plus prudente l’emporte. Chaque leçon a une étape « Sécurité : … ». Les mots « sûr », « sans danger », « safe », « vite » et « 50 °C » sont absents. Aucun avertissement de Kitronik sur les pièces mobiles n’a été trouvé : les règles sur les roues sont des prudences de l’atelier, jamais attribuées au fabricant.

- **Conduite « pile chaude »** : mot pour mot dans chaque étape Sécurité.
- **Cheveux, lacet ou doigt pris** (B3) dans chaque étape Sécurité où le robot roule, et dans `meet-the-robot` : « ne tire pas. Mets l’interrupteur sur OFF si tu l’atteins, et appelle l’adulte. »
- **Soulever le robot**, phrase type : « Avant de soulever le robot, appuie toujours sur B, attends qu’il soit immobile, puis mets l’interrupteur sur OFF : sinon, ses roues peuvent se remettre à tourner dans tes mains. » Elle est reprise dans les étapes et les quiz. Les étapes « Si ça ne marche pas » commencent par B avant de déplacer le robot (B2).
- **Conduite de l’adulte** (`meet-the-robot`) :
  - chauffe, fuite (gants sans latex en cas d’allergie), pile avalée → le 15, cheveux pris dans une roue ;
  - **liste de reprise après incident** (B4) ;
  - fiche d’urgence à portée de vue de la zone d’essai.
- **Interrupteur et USB** : robot sur OFF avant de brancher le câble. Pendant le branchement, le robot reste à plat, loin du bord, et l’enfant n’appuie ni sur A ni sur B.
  - L’adulte vérifie une fois, roues en l’air, qu’aucune roue ne tourne. Si une roue tourne, il débranche le câble, ne l’utilise plus pendant que les piles sont en place, et prévient l’autre adulte de la famille.
  - Ce comportement n’est documenté nulle part (`verification.md`, 3d) : c’est un constat à faire à l’essai.
- **Roues qui ne devraient pas tourner** (`power-the-robot`) : interrupteur sur OFF, les doigts loin des roues, et on appelle l’adulte. « Il roule dès l’allumage » : OFF, vérification du programme, et on appelle l’adulte avant de rallumer le robot.
- **Adulte à côté de l’enfant pendant toute la séance où le robot roule**, écrit dans chaque leçon qui roule.
- **Zone d’essai** :
  - par terre, loin de l’escalier, porte fermée, sans animal ni petit enfant, avec des bords ;
  - rien qui pend : manches larges, écharpe, cordon de sweat ;
  - suivi de ligne à genoux, cheveux attachés, visage loin du robot.
- **Piles** : 4 AA alcalines, aucune pile bouton, ressort au conditionnel. Compatible avec `circuit.check`.
- **Bruit** : klaxon gardé loin des oreilles, danse courte ; note adulte « son au plus bas » pour un enfant sensible au bruit. Le réglage du volume du klaxon reste à vérifier.
- **`my-challenge`** :
  - le carton est coupé par l’adulte, pas de cutter ; couloirs d’au moins 20 cm, murs plus hauts que le capteur ;
  - charge du livreur légère, sans rien qui pend, sans couvrir le capteur ni les boutons ;
  - public hors des bords de la zone, un plus petit à côté de l’adulte ;
  - pas de vidéo ni de photo envoyée, pas de « Partager » ;
  - au moins 1 000 ms entre deux changements de LED.
- **Épilepsie** : « Si votre enfant ou une personne présente a une épilepsie, en particulier sensible à la lumière, demandez l’avis de son médecin avant cette leçon. »

## Vie privée et absence de notation

- MakeCode s’utilise sans compte, sans « Se connecter » ni « Partager ». L’extension se télécharge depuis le dépôt de Kitronik. Cookies et télémétrie de MakeCode : à confirmer.
- Le robot n’a pas de caméra. Le parcours n’utilise ni le micro ni la radio de la carte.
- Fichiers sans prénom : `robot`, `mesure-distance`, `capteur-ligne`, `suivre-ligne` (EN `robot`, `distance-meter`, `line-sensor`, `line-follower`).
- Pas de points, de série, de compte à rebours ni de comparaison entre enfants.

## Points confirmés par `verification.md`

- Âge 11+, prix de 35,70 £ TTC, 4 × AA, contenu de la boîte, dimensions de 111 × 90 × 67 mm, roues emboîtées par pression.
- Libellés FR et EN de l’extension (fichier `_locales/fr` et `main.ts`), sauf le nom affiché de la catégorie.
- 0 quand il n’y a pas d’écho, unité en cm par défaut.
- Valeur du capteur de ligne de 0 à 1023, basse sur le sombre ; ruban de 10 à 20 mm ; test de la logique à la main.
- Vitesse de 0 à 100 ; `spin` met une roue en avant et l’autre en arrière ; vitesse 30 pour la ligne (Kitronik).
- Diode entre les sources de la micro:bit.
- Corrigé en v2 :
  - portée d’environ 3 m et non 5 m (micro:bit V2 : environ 336 cm) ;
  - bouton B sur la face avant ;
  - écran effacé au premier ordre aux moteurs ;
  - feux de freinage allumés par « arrêtez » sur les cartes récentes ;
  - recherche de l’extension : « kitronik », puis « kitronik-move-motor ».

## Reste à essayer sur le vrai robot

1. Robot sur OFF, câble USB branché, appui sur A : aucune roue ne doit tourner.
2. Emplacement de l’interrupteur, ressort du porte-piles, accès à la prise USB, roues qui se retirent. Le sens de la carte (écran et boutons vers l’avant, du côté du capteur à ultrasons) est confirmé par la photo de face de Kitronik ; l’adulte le vérifie à la pose.
3. Pause du quart de tour à partir de spin 45 pendant 500 ms, et vitesses de 30 à 60.
4. Vitesse de ligne (30, ou plus) et largeur du ruban.
5. Nom de la catégorie à l’écran : « MOVE Motor » ou « Kitronik_Move_Motor ». Le texte enfant demande de le vérifier.
6. Libellés MakeCode du cœur en français (« lorsque le bouton A est pressé », « Créer une variable », le « + » de « sinon si », « Dupliquer », « Mes projets »).
7. Comportement réel de B dans `avoid-obstacles` avec le « si rouler » ajouté.
8. Volume du klaxon et moyen de le baisser.
9. Durées réelles des leçons.

## Doutes à trancher

- Une deuxième micro:bit, pour garder la veilleuse montée.
- Le moment de la carrosserie : `--extend` ou `--revise-from` (voir plus haut).
- La conduite « cheveux pris » et la liste de reprise : prudences de l’atelier, sans source officielle, à valider par Aurélien.

## Contrôles faits (v2)

- Zod avec `promethee-pn` et `tsx`, sur une copie temporaire dans `.claude/tmp-microbit-robot/`, supprimée ensuite (`git status` propre) :
  - `courseSourceSchema` et `quizSourceSchema` ;
  - slug, anglais présent, « fiche d’urgence » dans un titre de la première leçon, une étape « Sécurité… » par leçon, « Résultat attendu. » et « Expected result. » à la fin, aucun « 50 °C », `circuitStopConduct` en entier ;
  - `audience` vaut `{ minAge: 11 }`.
- Script Python : parité FR/EN des étapes et des nombres, mots interdits, absence d’espaces insécables, citations des quiz retrouvées mot pour mot et titres d’étapes existants.

## Quiz

Treize fichiers `quizzes/<leçon>.json`, un par leçon, de trois questions à trois choix. Aucune leçon n’ouvre un outil.

- Les questions de sécurité sont en « Pourquoi… ? ». Aucun mauvais choix n’est un geste risqué.
- L’explication cite la leçon mot pour mot et finit par « Ce n’est pas grave : relis l’étape « … ». ».
- Questions réécrites en v2 :
  - power-the-robot q2 (ressort, « Contre l’interrupteur ») ;
  - first-move q1 (pourquoi les doigts loin des roues) ;
  - stop-button q0, stop-at-the-wall q0 et q2, follow-the-line q0 (phrase type pour soulever le robot) ;
  - measure-distance q1 a (« Le capteur entend le bruit de la pièce ») ;
  - avoid-obstacles q0 (comportement réel de B), q1 (nouvelle phrase du programme), q2 (B5 et texte de B2) ;
  - my-challenge q1 (b « Le klaxon au démarrage », nouvelle explication).

## Schémas

Dix schémas SVG dans `figures/` (variantes `-en`), déclarés par le champ `figure` des étapes. Le robot y est générique, sans marque ni logo, et aucun schéma ne copie MakeCode ni un bloc de l’extension. Aucun ne place l’interrupteur. Les capteurs de ligne sont placés schématiquement, dessous ; `line-arrows` ajoute « vérifie sur ton robot ».

- `meet-the-robot` étape 5 : le robot vu de devant, le capteur à ultrasons et ses deux ronds, les capteurs de ligne dessous, vers le sol.
- `power-the-robot` étape 5 : une seule place du porte-piles, ses signes + et –, le bout plat contre le ressort s’il y en a un ; chaque place a ses propres signes ; interrupteur sur OFF, l’adulte à côté.
- `robot-extension` étape 7 : l’ordre OFF, câble branché sur la carte restée dans le robot, câble débranché, ON puis A, OFF.
- `first-move` étape 3 : la zone d’environ 1 m sur 2 m (choix de l’atelier), ses bords, la ligne de départ, l’adulte et la porte fermée ; étape 7 : le robot au départ, l’avant contre la ligne, puis la distance mesurée jusqu’à l’avant du robot.
- `turn-on-the-spot` étape 1 : le quart de tour de 12 h à 3 h, la roue gauche avance, la droite recule (`spin` Right de `main.ts`).
- `measure-distance` étape 5 : la boîte à 10, 20 et 30 cm de l’avant du capteur, le long de la règle.
- `stop-at-the-wall` étape 2 : B sur le devant de la carte, robot vu de face ; robot immobile, sinon OFF ou recul et appel de l’adulte ; OFF ; le robot pris à deux mains, loin des roues.
- `read-the-floor` étape 3 : la boucle de ruban noir de 1 à 2 cm (recommandation de Kitronik), virages larges, sans angle pointu.
- `line-arrows` étape 6 : sans bloc moteur, la ligne entre les capteurs, puis sous le capteur gauche, puis sous le droit, et la flèche attendue.

Sources des schémas : `LineFollowing.md` et le PDF « Line Following » de Kitronik (ruban, capteurs de ligne, test à la main), `main.ts` de l’extension (`spin` Right), photo de face de Kitronik (sens de la carte).

La même révision change trois textes, FR et EN, sans toucher aux titres, à l’ordre ni au nombre d’étapes :

- `power-the-robot` étape 4 : « en principe, » retiré (EN « normally, ») ; la leçon ne cite pas sa source.
- `first-move` étape 6 : « Pose le robot juste derrière la ligne de départ, l’avant touchant la ligne, nez vers l’autre bout de la zone. »
- `line-arrows` étape 2 : nouveau paragraphe « Si une roue tourne : interrupteur sur OFF, les doigts loin des roues, et appelle l’adulte. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. »

Aucune phrase citée par un quiz ne change : aucun quiz n’est à republier. Procédure, sur décision d’Aurélien et après relecture :

1. `git show 17f7106:content/microbit-robot/course.json > data/microbit-robot-avant.json` ;
2. `pnpm content:publish content/microbit-robot/course.json --revise-from data/microbit-robot-avant.json`.

Les téléphones doivent avoir l’APK qui affiche les schémas.

## Publication

Publié le 28 décembre 2026 sur GO d’Aurélien, avec un quiz par leçon : `pnpm content:publish content/microbit-robot/course.json`, puis `pnpm content:publish-quiz microbit-robot content/microbit-robot/quizzes/<leçon>.json`. Toute correction passe désormais par `--revise-from` (ou `--extend` pour ajouter des leçons), après `/relire-contenu` et le GO d’Aurélien.

Les essais sur le vrai robot restent à faire avant la première séance. Les leçons de carrosserie s’ajouteront avec `--extend` après l’essai réel.

## Sources

Consultées le 28 décembre 2026.

**Internes** : les trois relectures de ce dossier ; `propositions-parcours.md` et sa vérification ; `pedagogie-principes.md` ; `pedagogie-securite.md` ; `decisions-aurelien.md` ; `content/microbit-night-light` ; les schémas et `content-sources.test.ts`.

**Externes** :

- Kitronik, page produit : https://kitronik.co.uk/products/5683
- Kitronik, extension MakeCode : https://github.com/KitronikLtd/pxt-kitronik-move-motor (`main.ts`, `_locales/fr`, `UsingUltrasonic.md`, `LineFollowing.md`, `AdvancedMotorAdjustment.md`, photos `assets/`)
- Tutoriels PDF de Kitronik cités par `verification.md` (Drawing Robot : spin 45 pendant 500 ms)
- MakeCode : extensions et `on button pressed`
- micro:bit : alimentation (tech.microbit.org/hardware/power-supply)
- Revendeur Wiltronics, pour l’ancienne mention de 4,8 à 6 V
