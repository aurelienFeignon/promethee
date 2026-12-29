# Parcours micro:bit : ma station météo

Parcours **publié le 28 décembre 2026** sur GO d’Aurélien, dans `content/microbit-weather-station/`. **Version 2.1 du 28 décembre 2026**, versée dans le dépôt le même jour, puis **révision du 29 décembre 2026** (schémas et trois textes, voir « Schémas ») ; les notes de travail (`relecture-securite.md`, `verification.md`) restent hors dépôt dans `~/.cache/promethee-autonome/drafts/microbit-weather-station/`. Les essais réels listés plus bas restent à faire avec l’enfant. Cette version applique la contre-relecture sécurité de la v2 (5 points, aucun bloquant, et les suggestions retenues), après la liste fusionnée des trois relectures de la v1 (pédagogie, sécurité, faits : `relecture-securite.md`, `verification.md`), dont le verdict était « publiable après corrections ». La v1 suivait la proposition §2.2 de `propositions-parcours.md`, validée par Aurélien le 28/12, et sa vérification `propositions-parcours-verification.md`. Slug `microbit-weather-station`.

Dix leçons de 15 à 20 minutes. L’enfant reprend la carte micro:bit V2 de la veilleuse et ses capteurs intégrés : température, puis lumière. Il compare la carte à un vrai thermomètre et découvre qu’elle mesure sa puce, pas l’air. Il ajoute l’enregistreur de données (extension `datalogger`), lit le fichier `MY_DATA.HTM`, ferme la station dans une boîte alimentaire transparente et choisit un coin d’ombre dehors, en restant par terre. **La station reste dehors au plus 3 heures**, une mesure toutes les 5 minutes, soit environ 36 lignes. L’enfant trace ensuite son graphique à la main, un point toutes les 30 minutes, et présente ses mesures à sa famille.

## Le cadre de 3 heures

La Fondation micro:bit écrit : « Do not leave your BBC micro:bit plugged into a computer or any other device unsupervised. » ([Electrical product guidance](https://microbit.org/get-started/user-guide/electrical-product-guidance/)). Le texte ne dit pas si le boîtier à piles est un « device ». En attendant la décision d’Aurélien, l’orchestrateur a retenu l’option prudente, appliquée dans tout le parcours :

- la station reste dehors **au plus 3 heures**, et non une journée de 8 à 10 heures ;
- un adulte est à la maison ;
- la station est visible depuis une fenêtre ;
- l’adulte y jette un coup d’œil environ toutes les 30 minutes, sans ouvrir la boîte ;
- elle rentre à la moindre pluie, et après un orage, une fois l’orage passé.

**C’est un choix prudent qu’Aurélien peut changer.** Les exemples comptent environ 180 minutes dehors. Le tableau de la sortie en compte environ 210, parce que la carte continue de mesurer pendant l’attente de 30 minutes dans la maison (leçon 8). Une sortie plus longue (journée, nuit, semaine) demandera une révision avec `--revise-from`.

## Public

- Âge du profil apprenant visé : **10 ans**. Il vient de `decisions-aurelien.md` (décision 5) et de la commande. À vérifier avec la valeur `age` de `GET /api/v1/me`.
- `audience` : `{ "minAge": 10 }`, sans `maxAge`, comme la veilleuse. La Fondation demande de garder la carte hors de portée des moins de 8 ans.
- Lecture : tutoiement pour l’enfant, vouvoiement dans les notes « Pour l’adulte ». Termes définis à leur première apparition : station météo, degré Celsius, puce, écart, enregistreur de données, extension, horodatage, humidité, buée, graphique, axe horizontal et axe vertical, preuve.

## Prérequis

- **« micro:bit : ma veilleuse »**, cité dans le résumé. On en reprend la prise en main de la carte, l’envoi en USB, les piles AAA, la conduite d’arrêt et le programme `mesure-lumiere` (leçon `choose-the-spot`, avec la recette pour le refaire).
- `custom-object` n’est pas demandé, alors que la proposition le citait : le parcours n’imprime rien (voir « Boîtier »).

## Plan

Mots lus par l’enfant : texte français des étapes, sans les étapes et paragraphes « Pour l’adulte ». Les titres ne sont pas comptés.

| Module                                   | Leçon                                                        |  Durée | Mots enfant | Objectif observable (une nouveauté)                                                   | Liberté                                      |
| ---------------------------------------- | ------------------------------------------------------------ | -----: | ----------: | ------------------------------------------------------------------------------------- | -------------------------------------------- |
| `measure-at-home` Mesurer à la maison    | `read-the-temperature` : Lire la température                 | 20 min |         429 | Le bloc « température (°C) » : tableau de 3 endroits de la maison, mesurés sur piles  | Les trois endroits                           |
|                                          | `compare-with-a-thermometer` : Comparer avec un thermomètre  | 20 min |         472 | L’écart : deux comparaisons avec leur écart en °C, et « la carte mesure sa puce »     | La deuxième pièce                            |
| `my-data-logger` Mon enregistreur        | `log-my-measures` : Enregistrer mes mesures                  | 20 min |         500 | L’enregistreur : `station-meteo` avec horodatage en minutes, essai de 5 min sur piles | **Quoi mesurer** : la lumière en plus ou non |
|                                          | `open-my-data-file` : Ouvrir mon fichier de mesures          | 15 min |         505 | Le fichier `MY_DATA.HTM` : partie de l’essai trouvée, lignes comptées, copie renommée | Nom du fichier, ligne lue à voix haute       |
| `outdoors` Dehors                        | `close-the-box` : Fermer la station dans sa boîte            | 20 min |         566 | La boîte fermée : carte et piles dedans sans forcer, écran lisible, mesures en mm     | Étiquette de la station                      |
|                                          | `choose-the-spot` : Choisir l’emplacement                    | 20 min |         587 | Les règles d’un bon coin : plan de 3 endroits et leur lumière, choix justifié         | **Où placer la station**                     |
|                                          | `start-my-station` : Démarrer ma station                     | 20 min |         622 | Le départ : 300000 ms, heure notée (zéro de l’horodatage), station posée              | Matin ou après-midi, prédiction              |
| `my-weather-hours` Mes 3 heures de météo | `stop-my-station` : Arrêter ma station                       | 20 min |         587 | L’heure réelle : départ + minutes, pour trois lignes de la partie dehors              | Nom du fichier, ligne du milieu              |
|                                          | `draw-my-graph` : Tracer mon graphique                       | 20 min |         475 | Le graphique : deux axes nommés, au moins 5 points jusqu’à la rentrée                 | Ajouts au graphique                          |
|                                          | `present-my-weather-hours` : Présenter mes 3 heures de météo | 15 min |         398 | La preuve : trois phrases avec un nombre chacune                                      | **Comment présenter**, à qui                 |

**Total : 190 min**, soit 3 h 10 (8 × 20 + 2 × 15). La v1 comptait 170 min. `read-the-temperature` passe à 20 min à la demande de la relecture pédagogie. `close-the-box`, `start-my-station` et `stop-my-station` passent aussi à 20 min, parce que les ajouts de sécurité les ont allongées. À l’entrée dans `content/`, le test prendra `maxMinutes: 20`. Les étapes « Pour l’adulte, avant la séance » de `read-the-temperature` (deux étapes) et de `start-my-station` ne comptent pas dans la durée. La sortie de 3 heures se place entre `start-my-station` et `stop-my-station`. L’attente avant d’ouvrir la boîte rentrée (au moins 30 minutes, jusqu’à 1 heure s’il faisait froid) se fait avant `stop-my-station`, l’adulte dans la maison.

**Longueur** : six leçons dépassent 500 mots lus par l’enfant (au plus 622 pour `start-my-station`). L’écart vient surtout des blocs Sécurité, qui doivent être complets dans chaque leçon (coupe A, conduite d’arrêt, eau, dehors, balcon, écran). C’est à mesurer en séance.

### Gabarit

Celui de la veilleuse : « Objectif » (avec une note « Pour l’adulte »), « Sécurité : … », l’activité, « À toi de choisir », « Garder la preuve », puis « Vérifier le résultat ». Cette dernière consigne commence par « Résultat attendu. » / « Expected result. » et finit par une question « Raconte à l’adulte, si tu veux » non notée.

- `read-the-temperature` commence par « Pour l’adulte, avant la séance : le matériel, la sortie dehors et la fiche d’urgence ». Ce titre contient « fiche d’urgence » / « emergency sheet », comme le demande `content-sources.test.ts`. Vient ensuite « Pour l’adulte, avant la séance : en cas d’incident ». La conduite d’incident est dans une étape à part, parce que l’étape unique dépassait la limite de 4 000 caractères du schéma.
- `start-my-station` commence par « Pour l’adulte, avant la séance : la sortie dehors », pour la même raison de lisibilité : la note de l’Objectif garde le choix du jour (vent fort et balcon compris) et la règle des 3 heures.

## Programmes de référence

`thermometre` (EN `thermometer`), leçons 1, 2 et 5 :

```
toujours
  montrer nombre (température (°C))
```

`station-meteo` (EN `weather-station`), leçons 3 et 7. Les blocs Data Logger restent en anglais.

```
au démarrage
  set timestamp [minutes]          (Data Logger)
  montrer l’icône [oui, la coche]
  effacer l’écran
chaque [60000] ms                   (Boucles ; 300000 à la leçon 7)
  log data  column "temperature" value température (°C)
         +  column "lumiere"     value niveau d’intensité lumineuse   (si l’enfant le choisit)
```

Le programme suit le tutoriel officiel « Cat Napping » de MakeCode, **sans sa variable `logging`** (démarrage et arrêt au bouton A). Sans elle, la carte enregistre dès qu’elle est alimentée : `everyInterval` exécute son contenu tout de suite, au temps 0, puis à chaque intervalle, et l’horodatage repart de 0 à chaque redémarrage. `MY_DATA` contient donc **une partie par allumage** : l’essai, les branchements au câble et la sortie dehors, qui est la partie la plus longue. Les leçons 4, 7, 8 et 9 l’expliquent à l’enfant.

## Boîtier

**Rien n’est imprimé dans cette version.** La station vit dans une boîte alimentaire en plastique transparente, propre, sèche et non percée, qui ne sert plus pour la nourriture après le parcours. Une boîte fermée n’est pas étanche au sens d’un indice de protection : elle arrête la plus grande partie de l’humidité, et l’on regarde toujours l’intérieur quand elle rentre. Le texte dit « fermée », jamais « étanche ». Raisons de ne pas imprimer :

- un abri ventilé laisse entrer la pluie jusqu’à l’électronique, alors que la règle est « l’eau et l’électricité ne vont pas ensemble » ;
- le PLA se déforme au soleil, et le PETG serait un nouveau filament choisi par l’adulte (la proposition exclut l’ASA) ;
- comme pour la veilleuse, le fichier devrait être dessiné et essayé par l’adulte avant d’être publiable ;
- la boîte transparente laisse passer la lumière jusqu’aux LED, qui servent de capteur.

Le prix à payer : la carte mesure l’air de la boîte, et sa puce. L’ombre limite l’effet de serre. Une révision pourra ajouter un abri blanc imprimé en PETG autour de la boîte fermée.

## Matériel et coût

| Matériel                                                          | Coût indicatif                  | Remarque                                                                                                                                |
| ----------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| micro:bit V2, câble USB, boîtier 2 × AAA du pack Go               | existants (veilleuse)           | Pack Go : environ 27 à 30 € s’il faut l’acheter (README de la veilleuse). La Fondation demande d’utiliser le boîtier à piles fourni     |
| 2 piles AAA alcalines neuves                                      | quelques euros                  | Alcalines ou zinc, jamais rechargeables (Fondation). Posées par l’adulte, ensemble, avant `start-my-station`                            |
| Thermomètre d’intérieur ou d’extérieur                            | 5 à 15 € (relevé du 28/12/2026) | Pas médical, sans mercure, **sans pile bouton** : beaucoup de modèles bon marché en ont une (LR44, CR2032). Piles changées par l’adulte |
| Boîte alimentaire en plastique transparente avec couvercle        | existante                       | Ne sert plus pour la nourriture ensuite                                                                                                 |
| Règle, papier plié, étiquette, feuille quadrillée, crayons        | existants                       |                                                                                                                                         |
| Ordinateur avec Chrome ou Edge, carnet d’atelier, fiche d’urgence | existants                       | Ceux de la veilleuse                                                                                                                    |

**Coût : 0 à 20 €** si la carte est déjà là (thermomètre et piles). La carte météo à capteurs de la proposition (BME280, weather:bit) est écartée : son prix est « non vérifiable », et les capteurs de la carte suffisent.

**Mercure** : les thermomètres médicaux au mercure sont interdits à la vente en France depuis le 1er mars 1999 (arrêté du 24 décembre 1998). Dans l’UE, l’annexe XVII du règlement REACH, entrée 18a (règlement 552/2009, après la directive 2007/51/CE), interdit depuis le 3 avril 2009 le mercure dans les thermomètres médicaux et dans les autres appareils de mesure vendus au grand public. Un vieux thermomètre de la maison peut encore en contenir, d’où « jamais de mercure ».

## Sécurité

La consigne la plus prudente l’emporte. Chaque leçon a une étape « Sécurité : … ». Les mots « sûr », « sans danger » et « safe » sont absents, comme les espaces insécables.

- **Carte** : la coupe A de la veilleuse dans chaque étape Sécurité (objet en métal d’abord, mains sèches, pas de verre d’eau, carte tenue par les bords, rien en métal dessus, piles débranchées avant l’USB).
- **Conduite d’arrêt de l’enfant**, mot pour mot dans les dix étapes Sécurité : « ne touche plus rien, éloigne-toi et appelle l’adulte » (« stop touching anything, move away and call the adult »), dans la phrase complète de la veilleuse. Toutes les conduites d’arrêt finissent par « On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. », y compris celles de l’eau et du thermomètre cassé.
- **Conduite d’incident de l’adulte** (`read-the-temperature`, étape « en cas d’incident ») : carte, pile, fil ou boîte qui chauffe ; pile qui a coulé ; pile avalée ; eau, gouttes ou buée dans la boîte ; verre cassé. Elle renvoie aux lignes « Flammes » et « Produit dans l’œil » (« Flames », « Chemical in the eye ») de la fiche d’urgence. La fiche se prépare avec l’étape « Pour l’adulte, avant la séance : la fiche d’urgence » de la leçon « Faire connaissance avec l’imprimante » (`content/my-first-print`). On ne reprend qu’avec une carte sèche et en bon état, deux piles neuves et une boîte vérifiée. « Ne rebranchez la carte que bien sèche ; au moindre doute, ne la réutilisez pas » est une prudence de l’atelier, **à confirmer par Aurélien**.
- **Eau** (leçons 5, 7 et 8) : « Si la carte, les piles ou l’intérieur de la boîte sont mouillés : ne touche plus rien, éloigne-toi et appelle l’adulte. […] C’est l’adulte qui ouvre la boîte et débranche les piles. » Leçon 8 : « La boîte est chaude ou sent bizarre ? Alors tu n’ouvres pas : ne touche plus rien, éloigne-toi et appelle l’adulte. »
- **Sortie dehors** (`start-my-station`, étape adulte) :
  - surface dure qui ne brûle pas (dalle, pierre, carrelage), loin des feuilles sèches, du bois et des coussins, visible depuis une fenêtre ;
  - coup d’œil toutes les 30 minutes ; boîte rentrée sans l’ouvrir si le soleil arrive (heure de rentrée notée pour l’enfant) ; buée d’un matin frais : rentrée sans l’ouvrir ;
  - pluie : rentrée ; orage : personne ne sort, la station attend. « La sortie s’arrête là, sans faute de personne » ;
  - rentrée : l’adulte regarde d’abord l’intérieur, puis attend au moins 30 minutes, jusqu’à 1 heure s’il faisait froid.
- **Dehors pour l’enfant** (leçons 6 et 7) : rester par terre ; ni chaise, ni escabeau, ni muret ; rien ne passe par une fenêtre ; la station ne va ni sur un rebord de fenêtre, ni sur un toit, ni sur une rambarde ; balcon : loin de la rambarde, jamais penché par-dessus, station par terre près du mur de la maison, loin du bord, seulement si ce mur reste à l’ombre pendant toute la mesure ; loin de l’eau et de la chaleur ; s’il y a des marches, l’adulte porte la boîte ; « Ne regarde jamais le soleil. » Soleil et allergies : chapeau, ombre, traitement habituel à portée (note adulte, leçons 6 et 7).
- **Moins de 8 ans** : si l’enfant a moins de 8 ans, l’adulte reste près de la station tant qu’il est dehors (note de la leçon 1).
- **Piles** : seulement les deux AAA du boîtier fourni, aucune pile bouton (thermomètre compris). L’adulte pose les deux piles neuves ensemble avant la sortie, jamais une neuve avec une usée, et rapporte les usées à la collecte. Piles retirées à la fin, avec l’adulte.
- **Chaleur dans la maison** (leçon 1) : jamais sur un radiateur, près du four, d’une plaque de cuisson ou d’une lampe.
- **Thermomètre en verre** (leçon 2) : on le lit sans le prendre. S’il se casse, on ne touche ni les morceaux ni le liquide, on s’éloigne et on appelle l’adulte, qui ramasse avec des gants épais, dans un papier journal, enfant hors de la pièce.
- **Écran** : « Dos contre le dossier, écran à une longueur de bras. À la fin de la séance, lève-toi et regarde au loin. », avec le rappel « Se connecter » / « Partager » dans les leçons 1 et 3 à 7. Leçon 8 : la phrase du soir de la veilleuse (« arrête l’écran au moins une heure avant d’aller te coucher »).
- **Épilepsie** : le texte de la veilleuse, en entier, dans l’étape adulte de la leçon 1.
- **Relectures** : `pedagogy-reviewer`, `safety-reviewer` et `fact-checker` ont relu la v1. La v2 a été contre-relue le 28/12. Les schémas ont été relus le 29/12 par les trois mêmes relecteurs ; leurs corrections fusionnées sont appliquées (voir « Schémas »).

## Vie privée et absence de notation

- Les mesures restent dans la famille : pas de compte en ligne, pas de partage, aucun site. L’enfant ne clique ni sur « Se connecter » ni sur « Partager » dans MakeCode.
- `MY_DATA.HTM` s’ouvre dans le navigateur. Sa page est en anglais. « Visual preview » demande Internet et n’existe pas hors ligne : le parcours ne s’en sert pas, le graphique se trace à la main. « Clear log… » n’efface rien tout de suite. La Fondation écrit que les données ne sont pas envoyées sur Internet sauf si on le choisit.
- « Download » enregistre directement `microbit.csv` dans Téléchargements. L’enfant le renomme ensuite avec l’adulte, sans prénom. Les copies restent sur l’ordinateur de la maison.
- Présentation devant la personne choisie. Personne ne note. Pas de points, de série, de compte à rebours ni de comparaison entre enfants.

## Faits vérifiés (`verification.md`)

- **Capteur de température** : il est dans la puce nRF52833. Son fabricant annonce une précision d’environ **±5 °C** (±7 °C en plage étendue), avec une résolution de 0,25 °C. MakeCode renvoie un entier : la carte affiche des degrés entiers. MakeCode dit la mesure « usually close » de la température ambiante ; la Fondation la dit souvent plus haute que l’air. L’enfant arrondit le thermomètre au degré (leçon 2), et la note adulte dit qu’un écart de quelques degrés est normal et peut changer.
- **Libellés MakeCode en français** : « chaque … ms » (Boucles), « température (° C) » avec une espace dans la traduction validée, « montrer nombre », « montrer l’icône » (la coche s’appelle « oui »), « effacer l’écran », « niveau d’intensité lumineuse ». Les blocs Data Logger n’ont **pas de traduction française validée** : « Data Logger », « log data », « column … value » et « set timestamp » restent en anglais. L’option « minutes » est traduite.
- **Horodatage** : la documentation dit « milliseconds » par défaut, mais le code de l’extension règle **secondes** par défaut. C’est sans effet ici : le programme choisit « minutes ». La colonne s’appelle « Time (minutes) », avec deux décimales (par exemple 90.02) : l’enfant lit le nombre avant le point.
- **Capacité** : environ 11 000 entrées pour une colonne, 6 000 pour deux. 3 heures à 5 minutes donnent environ 36 lignes. Mémoire pleine : visage triste puis « 928 » sur la carte, « LOG FULL » dans la page. Hors du parcours.
- **Autonomie** : pas de chiffre officiel pour la V2. Le budget « worst case » de 30 mA donne plus de 30 heures avec deux AAA alcalines d’environ 1 000 mAh. 3 heures ne posent aucun problème.
- **Buée** : au moins 30 minutes, jusqu’à 1 heure s’il faisait froid. C’est un choix de l’atelier. Le principe (garder fermé jusqu’à l’équilibre de température) est confirmé, la durée n’a pas de source (Sony, pour un appareil photo : environ 1 heure).
- **Simulateur** : le bloc température déclare un thermomètre dans le simulateur (code source). À voir à l’écran, d’où « (vérifie sur ton écran) ».

## Contrôles faits

- **Validation Zod** le 28 décembre 2026 avec `promethee-pn` et `tsx`, sur une copie temporaire dans `/repo/.claude/tmp-weather-station/`, supprimée ensuite. Passent : `courseSourceSchema` et `quizSourceSchema`, une étape « Sécurité… » / « Safety… » par leçon, une dernière consigne « Résultat attendu. » / « Expected result. », la conduite `circuitStopConduct` FR et EN dans chaque leçon, et « fiche d’urgence » / « emergency sheet » dans un titre d’étape de la première leçon.
- Un script Python a vérifié en plus : même nombre d’étapes et mêmes nombres en FR et en EN, mots interdits, espaces insécables, « étanche » absent, longueurs (consigne la plus longue : 2 756 caractères). Pour les quiz : chaque citation existe mot pour mot dans la leçon, chaque étape nommée existe, longueurs sous 300 et 1 200 caractères.
- **Schémas**, le 29 décembre 2026 avec `promethee-pn` : `pnpm content:check-figures content/microbit-weather-station/course.json` (schéma JSON, parité FR/EN, chaque SVG), `prettier --check`, `content-sources.test.ts` et `quiz-citations.test.ts`. Rendu de chaque SVG dans Chromium (`promethee-e2e:local`) à 360 et 720 px, FR et EN, captures regardées une à une.

## À confirmer

1. **Âge** : `age` = 10 dans `GET /api/v1/me`.
2. **Temps de mise en température** : 2 minutes (leçon 1) et 5 minutes côte à côte (leçon 2), choix de l’atelier.
3. **À l’écran** : thermomètre du simulateur, catégorie et blocs Data Logger en anglais, « Download » et « Visual preview », nom affiché de `MY_DATA` sous Windows et macOS, logo doré tactile de la V2.
4. **Boîte transparente** : lecture de l’écran et de la lumière à travers le couvercle, échauffement à l’ombre.
5. **Limites de chaleur et de froid** : la Fondation dit seulement « extremely hot or cold environments », sans chiffre.
6. **Eau dans la boîte** : la conduite de l’adulte n’a pas de source officielle.
7. **Abri météo** : « abri blanc qui laisse passer l’air », à l’ombre, vient d’une source secondaire (Wikipédia). À vérifier dans le guide OMM n° 8 ou chez Météo-France.
8. **Effacement** : « L’envoi d’un programme vide le fichier MY_DATA » simplifie le « fast delete » (journal masqué, pas effacé). Le « delete log » complet n’est pas enseigné.

## Doutes à trancher

- **Durée dehors** : 3 heures au plus (cadre ci-dessus), publié tel quel sur GO d’Aurélien le 28/12 ; à changer par une révision s’il le souhaite.
- **Abri imprimé** : en ajouter un (PETG blanc, dessiné et essayé par l’adulte, autour de la boîte fermée), ou garder la boîte seule.
- **Modules écartés** : pluviomètre et girouette (impressions et eau), comparaison avec Météo-France (possible en défi, lecture seule sans compte), correction de l’écart dans le programme (soustraire l’écart, comme le suggère la Fondation).
- **Version minimale** en 5 leçons proposée par `verification.md` §4 : non appliquée, faute de décision.
- **Noms de projet différents selon la langue** (`thermometre` / `thermometer`, `station-meteo` / `weather-station`), comme dans la veilleuse.

## Schémas

Révision du 29 décembre 2026. Dix schémas SVG dans `figures/` (variantes `-en`), déclarés par le champ `figure` des étapes. Ils sont génériques, sans marque ni logo, et aucun ne copie MakeCode, la page de `MY_DATA.HTM` ni un bloc Data Logger. Aucun ne montre une valeur que l’enfant doit trouver : les mesures restent en pointillés (« … »), et seuls les exemples du texte sont chiffrés. Aucun ne place le connecteur des piles sur la carte ; la prise USB est en haut au milieu (`meet-the-board` de la veilleuse). Le boîtier à piles est un rectangle sans cote.

- `read-the-temperature` étape 4 (Sécurité) : la carte et ses piles sur une table, dans la maison ; la carte sur un radiateur, barrée ; four, plaque et lampe en petits pictogrammes barrés.
- `compare-with-a-thermometer` étape 3 : la carte et le thermomètre vus de dessus, environ 5 cm entre les deux (à l’échelle de la carte), 5 minutes sans les toucher, loin du soleil et du radiateur.
- `open-my-data-file` étape 3 : piles débranchées, câble USB à la carte, puis à l’ordinateur, le boîtier à piles débranché à l’écart, la clé USB MICROBIT. L’ordre « piles débranchées avant l’USB » est un choix prudent du parcours : la Fondation accepte la carte alimentée par les deux à la fois. Étape 4 : un tableau schématique, une ligne par mesure ; le premier temps de chaque partie est écrit « 0.… », proche de 0 sans valeur exacte, et une flèche en marge montre où le temps redescend. Hors ligne, la page ne sépare pas les parties par une bande : seul le temps repart de 0.
- `close-the-box` étape 3 : la carte, environ 52 × 42 mm (51,60 × 42,00 mm, [schéma de la carte](https://tech.microbit.org/hardware/schematic/)), et le boîtier à piles côte à côte, l’ensemble à mesurer, l’intérieur de la boîte plus grand dans les deux sens ; étape 4 : la boîte vue de côté, câble USB débranché, la carte au fond, écran de LED vers le couvercle, le boîtier à côté, le fil dans la boîte ; le fil sous le couvercle, barré.
- `choose-the-spot` étape 2 (Sécurité) : un balcon vu de côté, rambarde à main courante et barreaux, la station par terre près du mur, loin du bord ; la station sur la rambarde, barrée ; par terre, sur ses deux pieds, l’adulte dehors (note de l’Objectif) ; ne jamais se pencher, mur à l’ombre.
- `stop-my-station` étape 2 (Sécurité) : regarder à travers le couvercle avant d’ouvrir ; eau, gouttes, buée, boîte qui paraît chaude ou sent bizarre : ne pas la prendre, ouvrir est barré ; conduite d’arrêt, puis « C’est l’adulte qui ouvre la boîte et débranche les piles. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute. » Étape 6 : l’exemple du texte, départ 9 h 00 + 90 minutes = 10 h 30, sur deux axes.
- `draw-my-graph` étape 4 : une feuille quadrillée sans point, 30 minutes pour 2 carreaux, 1 °C par carreau, « heure » et « °C », l’axe vertical qui part d’un nombre un peu plus petit que la température la plus basse.

La même révision change trois textes, FR et EN, sans toucher aux titres, à l’ordre ni au nombre d’étapes :

- `read-the-temperature` étape 1 (adulte) : « de ne pas la laisser branchée à un appareil sans surveillance » (EN « not to leave it plugged into a device unsupervised »), plus proche du texte de la Fondation.
- `compare-with-a-thermometer` étape 1 (Objectif) : « MakeCode donne un nombre entier, il coupe les décimales » remplace « MakeCode arrondit au degré » (EN « MakeCode gives a whole number, it cuts off the decimals »).
- `start-my-station` étape 2 (Objectif, note adulte) : ajout de « Les jours de vent fort annoncés, choisissez un autre jour. Sur un balcon en étage, vérifiez que la boîte ne peut pas passer sous la rambarde ni entre ses barreaux. » ; la règle des 3 heures devient « La Fondation micro:bit demande de ne pas laisser une carte branchée à un appareil sans surveillance ; ici, sur piles, la station reste quand même dehors au plus 3 heures : c’est la règle de ce parcours, et vous la surveillez. » (EN équivalent).

Aucune phrase citée par un quiz ne change (la citation « choisissez un jour sec, sans pluie, orage, gel ni forte chaleur annoncés » reste entière) : aucun quiz n’est à republier. Procédure, sur décision d’Aurélien et après relecture :

1. `git show 17f7106:content/microbit-weather-station/course.json > data/microbit-weather-station-avant.json` ;
2. `pnpm content:publish content/microbit-weather-station/course.json --revise-from data/microbit-weather-station-avant.json`.

Les téléphones doivent avoir l’APK qui affiche les schémas.

## Publication

Publié le 28 décembre 2026 sur GO d’Aurélien, avec un quiz par leçon : `pnpm content:publish content/microbit-weather-station/course.json`, puis `pnpm content:publish-quiz microbit-weather-station content/microbit-weather-station/quizzes/<leçon>.json`. Toute correction passe désormais par `--revise-from` (ou `--extend` pour ajouter des leçons), après `/relire-contenu` et le GO d’Aurélien.

## Quiz

Un quiz de 3 questions à 3 choix par leçon, dans `quizzes/<leçon>.json`. Aucune de ces leçons n’ouvre un outil de l’atelier (`opensTool` à faux) : les quiz vérifient la compréhension et ne bloquent rien. Ils se publient après le parcours avec `pnpm content:publish-quiz microbit-weather-station content/microbit-weather-station/quizzes/<leçon>.json`, sur décision d’Aurélien.

Règles suivies :

- questions sur le texte de la leçon : sécurité et rôles d’abord, puis une notion ;
- une seule bonne réponse, et chaque quiz utilise a, b et c une fois ;
- distracteurs plausibles, contredits par la leçon. Aucun mauvais choix ne présente un geste risqué comme acceptable : en sécurité, les distracteurs sont des attentes ou des oublis, pas des gestes sur une carte mouillée ou allumée, ni sur un verre cassé ;
- l’explication cite la leçon mot pour mot (citations reliées par « et », point après un fragment), dit pourquoi les autres choix ne conviennent pas et finit par « Ce n’est pas grave : relis l’étape « … ». » (« That’s OK: read the “…” step again. »).

| Leçon                        | Questions (bonne réponse)                                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read-the-temperature`       | Où poser la carte, distracteurs « peu importe » et « premier meuble venu » (b) ; unité °C (a) ; attendre environ 2 minutes (c)                                         |
| `compare-with-a-thermometer` | La carte mesure sa puce (c) ; thermomètre cassé (a) ; calcul de l’écart (b)                                                                                            |
| `log-my-measures`            | Rôle de l’enregistreur (a) ; « chaque 60000 ms » = 1 minute (c) ; ni « Se connecter » ni « Partager » (b)                                                              |
| `open-my-data-file`          | MY_DATA sur la carte (b) ; nom sans prénom (a) ; colonne du temps (c)                                                                                                  |
| `close-the-box`              | Eau dans la boîte, conduite d’arrêt (a) ; pas de trou (c) ; piles d’abord, distracteurs d’oubli (b)                                                                    |
| `choose-the-spot`            | Le bon coin, aligné sur les nouvelles règles (b) ; coin trop haut : un autre coin (c) ; plus petit nombre = plus sombre (a)                                            |
| `start-my-station`           | Le jour qui convient, distracteur « sans regarder la météo » (c) ; zéro de l’horodatage (a) ; l’adulte rentre la station après 3 heures au plus ou dès qu’il pleut (b) |
| `stop-my-station`            | Buée ou boîte chaude : on n’ouvre pas (b) ; pourquoi attendre au moins 30 minutes (c) ; calcul de l’heure, 11 h 00 (a)                                                 |
| `draw-my-graph`              | Les axes (b) ; placer un point (a) ; sur papier (c)                                                                                                                    |
| `present-my-weather-hours`   | On montre, on n’envoie pas (a) ; trois phrases avec un nombre (c) ; piles retirées avec l’adulte (b)                                                                   |

## Sources

Consultées le 28 décembre 2026.

Internes : `propositions-parcours.md` (§2.2) et `propositions-parcours-verification.md`, `pedagogie-principes.md`, `pedagogie-securite.md`, `decisions-aurelien.md` (décision 5), `relecture-securite.md` et `verification.md` (ce dossier) ; parcours `content/microbit-night-light` (coupe A, conduite d’arrêt, étape adulte, phrase du soir, quiz), `content/my-first-print` et `content/3d-printer-start` (titres de l’étape de la fiche d’urgence) ; `courseSourceSchema`, `quizSourceSchema`, `circuitStopConduct`, `content-sources.test.ts`.

Externes :

- MakeCode : [temperature](https://makecode.microbit.org/reference/input/temperature) ; [datalogger](https://makecode.microbit.org/reference/datalogger) (V2, erreur 927) ; [include timestamp](https://makecode.microbit.org/reference/datalogger/include-timestamp) ; [log](https://makecode.microbit.org/reference/datalogger/log) ; code source [pxt-microbit](https://github.com/microsoft/pxt-microbit) (`docs/projects/v2-cat-napping.md`, `libs/datalogger/datalogger.ts`, `libs/core/loops.ts`, `libs/core/input.cpp`) ; [API de traductions MakeCode](https://www.makecode.com/api/translations?lang=fr&filename=microbit%2Fcore-strings.json&approved=true) (libellés FR validés, via `verification.md`).
- Fondation micro:bit : [data logging](https://microbit.org/get-started/user-guide/data-logging/) ; [FAQ data logging](https://support.microbit.org/support/solutions/articles/19000129031-data-logging-faq) et [journal plein](https://support.microbit.org/support/solutions/articles/19000127516-what-to-do-when-the-data-log-is-full) (via `verification.md`) ; [consignes électriques](https://microbit.org/get-started/user-guide/electrical-product-guidance/) ; [sécurité](https://microbit.org/get-started/user-guide/safety/) ; [fonctions en détail](https://microbit.org/get-started/user-guide/features-in-depth/) ; projets [Environment data logger](https://microbit.org/projects/make-it-code-it/environment-data-logger/) et [Max-min thermometer](https://microbit.org/projects/make-it-code-it/maxmin-temperature-logger/).
- CODAL micro:bit V2 : [MicroBitLog.cpp](https://github.com/lancaster-university/codal-microbit-v2/blob/master/source/MicroBitLog.cpp) et [default-header.html](https://github.com/lancaster-university/codal-microbit-v2/blob/master/resources/logfs/default-header.html) (MY_DATA.HTM, Time (minutes), microbit.csv, Clear log…, via `verification.md`).
- Nordic : [nRF52833, capteur TEMP](https://docs.nordicsemi.com/r/bundle/ps_nrf52833/page/temp.html) (±5 °C, via `verification.md`).
- micro:bit, fiches techniques : [alimentation](https://tech.microbit.org/hardware/power-supply/) ; [schéma](https://tech.microbit.org/hardware/schematic/) (51,60 × 42,00 mm).
- Mercure : arrêté du 24 décembre 1998 ([Légifrance JORFTEXT000000209598](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000000209598), lu via la circulaire DH/DGS n° 99-426) ; REACH annexe XVII, entrée 18a (règlement 552/2009), lu via HSA et ECHA (via `verification.md`).
- Buée : [Sony, moisture condensation](https://helpguide.sony.net/cam/1720/v1/en/contents/TP0000933364.html) (source secondaire, autre appareil).
- Abri météo : [Wikipédia, « Abri météorologique »](https://fr.wikipedia.org/wiki/Abri_m%C3%A9t%C3%A9orologique), source secondaire.
- Piles, fiche d’urgence, écrans, épilepsie : mêmes sources que `content/microbit-night-light/README.md`.
