# Parcours Premiers pas en 3D avec SolidCraft

Parcours **publié le 28 décembre 2026** (GO d’Aurélien), dans `content/solidcraft-first-steps/`. Version 2 du 24 décembre 2026, après relectures pédagogie et sécurité, contre-relecture et revue de code ; les notes de travail (`verification-2026-12-24.md`, `corrections-v2.md`) restent hors dépôt dans `~/.cache/promethee-autonome/drafts/solidcraft-first-steps/`. Slug `solidcraft-first-steps`. Il se place **avant** le cursus `freecad`.

Neuf leçons en quatre modules, 2 h 30 en tout : six leçons de 15 minutes et trois de 20 minutes. L’enfant tourne autour d’un objet et dessine une esquisse cotée. Il lui donne de l’épaisseur et la mesure, la modifie depuis l’Historique, place un trou, arrondit les coins puis perce une face. Il construit enfin seul un porte-clés et en vérifie le STL dans Prométhée.

Le plan suit la section 6 de `solidcraft-etude.md`, corrigée par `verification-2026-12-24.md`. Quand les deux divergent, la vérification prime.

## Validation faite

- Le JSON valide `courseSourceSchema` avec `promethee-pn` et `tsx`.
- Le parcours est validé à chaque CI par `apps/api/src/modules/curriculum/content-sources.test.ts`.
- Le même script a vérifié la parité FR/EN des étapes, la présence d’une étape « Sécurité… » et une dernière consigne commençant par « Résultat attendu. » ou « Expected result. ».
- La relecture automatisée à chaque nouvelle version de SolidCraft n’existe pas encore : d’ici là, l’adulte consulte la page des versions une fois par mois.

## Public

- **Âge** : le profil apprenant a **10 ans**, selon la commande. À confirmer avant publication avec la valeur `age` de `GET /api/v1/me` pour le compte enfant.
- **`audience`** : `{ "minAge": 10 }`, sans `maxAge`, comme `freecad`.
  - `pedagogie-principes.md` envisage SolidCraft pour les 7–9 ans. Un `minAge` plus bas se décidera après un essai réel.
  - Avant la première publication, ce changement est libre. Après, il passerait par `--revise-from`.
- **Lecture** : l’enfant est tutoyé, l’adulte vouvoyé dans les notes « Pour l’adulte ».
- **Termes définis à leur première apparition** : CAO, conception, pavé, arête, esquisse, plan, cote, contrainte, entièrement contrainte, extrusion, solide, Historique, diamètre (Ø), congé, rayon, STL, trancheur.
- **Adulte** : aucune compétence requise. Il prépare SolidCraft une fois, dans les deux étapes adultes de la leçon 1. Ensuite, il lit à voix haute si l’enfant le souhaite, sans prendre la souris.

## Choix prudents, à confirmer par Aurélien

### 1. Enregistrement

- **Voie par défaut : l’application de bureau** (arbitrage de la session). L’instance web auto-hébergée n’existe pas : elle est présentée comme une option future, et l’étape adulte écrit « n’utilisez pas l’instance publique solidcraft.io/app ».
- Avec une future instance de l’atelier, **Chrome ou Edge** écrivent un vrai fichier `.sc` avec Enregistrer sous…. L’adulte accorde l’autorisation d’écriture, pour le dossier `Prométhée-3D` seulement. Elle est redemandée après un rechargement.
- Chaque « Garder la preuve » propose aussi **Fichier › Enregistrer sous…**, car Ctrl+Maj+S fait une capture d’écran sous Firefox.
- Firefox et Safari sont déconseillés dans l’étape adulte. Si on n’a pas le choix, chaque « Garder la preuve » rappelle **Fichier › Télécharger la conception** en fin de leçon. Ce rappel est une phrase courte, en français comme en anglais.

### 2. Télémétrie bloquée par l’adulte avant la première séance

Tout se passe dans les deux étapes adultes de `look-around` : « Pour l’adulte, avant la séance : installer » (`steps[0]`, 2 299 caractères en FR) et « … : verrouiller » (`steps[1]`, 2 266 caractères). Elles ne comptent pas dans la durée. Tous leurs gestes sont ceux de l’adulte.

**Sur ordinateur**

- Téléchargement **uniquement** depuis github.com/tangency-labs/solidcraft/releases. Les builds ne sont pas signés : l’alerte du système est attendue pour ce fichier seulement, jamais pour un fichier venu d’ailleurs.
- La politique est posée **avant le premier lancement**. L’adulte décoche « lancer à la fin » dans l’installateur.
- Sous Windows, l’adulte seul clique sur « Informations complémentaires » puis « Exécuter quand même ». Sous macOS, clic droit › Ouvrir une fois le profil installé (Réglages Système › Confidentialité et sécurité, à vérifier à l’écran). Sur Mac, Ctrl devient Cmd (⌘).
- L’adulte vérifie à l’écran que la notice des statistiques, l’assistant IA, le bouton Discord et le bouton Faire un don n’apparaissent pas. Sinon, pas de séance.
- Politique minimale : `UsageStatistics 0`, `CheckForUpdates 0`, `AiFeatures 0`, `AgentControl 0`, `ConnectAiApps 0`, `AllowEasyPrint 0`, `AllowProblemReports 0`, `ShowDiscordButton 0`, `ShowDonateButton 0`, `AllowCrashReports 0`, `Language "fr"`, `DefaultUnits "mm"`.
- Où la poser :
  - sous Linux, `/etc/solidcraft/policy.json`, propriétaire root et droits 644, sinon le fichier est ignoré. **Sans effet en Flatpak ou Snap** : on préfère le .deb, le .rpm ou l’AppImage ;
  - sous Windows, le registre `Software\Policies\SolidCraft` ;
  - sous macOS, un profil de configuration.

**Sur le web**

- La version web **ne lit aucune politique**. L’adulte ouvre la notice, clique sur « Paramètres » et désactive « Partager des statistiques d’utilisation anonymes ». Seul OK active l’envoi ; la consigne demande à l’enfant de ne pas y toucher et d’appeler l’adulte.
- Dans le navigateur, l’assistant IA, EasyPrint, Discord et les rapports de problème **ne sont pas coupés** : seule la consigne de l’enfant les écarte, et l’adulte reste à portée de voix.
- Les statistiques sont dites « anonymes », mais l’hébergeur de `metrics.solidcraft.io` garde les adresses IP 30 jours dans ses journaux (`privacy.md`).
- Ce réglage se perd si les données du site sont effacées. L’étape adulte demande alors de le revérifier.
- La CSP `connect-src 'self'` sur une instance auto-hébergée reste une précaution en plus. Elle **n’est ni documentée ni testée**.
- L’instance publique `solidcraft.io/app` n’est pas proposée.

### 3. Aucun compte en ligne pour l’enfant

L’assistant IA, EasyPrint (envoi vers Printables), Discord et les rapports de problème sont :

- coupés par la politique sur ordinateur ;
- écartés sur le web par la consigne « Sécurité : l’écran » de chaque leçon.

### 4. Version

- Aucune version n’est figée dans les leçons, conformément à la décision d’Aurélien. L’adulte installe la dernière version **stable**, jamais nightly, rc ou edge.
- **La v0.71.0 (24/12/2026, 04:55 UTC) est la première version à valider** par le déroulé à la main. La stable est désormais la **v0.77.0** (relecture des faits du 29/12) : c’est elle que le déroulé doit viser.
- `CheckForUpdates 0` coupe la vérification réseau vers `api.github.com`. L’adulte revient sur la page officielle des versions pour chaque nouvelle version stable ; la veille automatique de Prométhée ouvrira une issue pour le signaler.
- Cette décision est en tension avec l’étude, qui conseillait de figer la version (condition de GO n° 2).

### 5. Mode d’exécution

- L’application de bureau est la voie par défaut, par arbitrage de la session : la décision « dans le navigateur si l’outil s’y prête » attend l’instance auto-hébergée, soumise au GO d’Aurélien.
- WebGPU ou WebGL2 sont requis. Le rendu « Classic » de Préférences › Graphisme est signalé à l’adulte pour un poste lent, à vérifier à l’écran.
- **`?embed=editor` est écarté** : l’ADR 0003 refuse le code tiers dans Prométhée.

## Plan

Mots lus par l’enfant : texte français des étapes, sans l’étape adulte ni les paragraphes « Pour l’adulte ». Les titres d’étapes sont comptés à part. Limite : 500 mots.

| Module                                        | Leçon                                                   |  Durée | Mots enfant (+ titres) | Nouveauté                                   | Choix de l’enfant                            | Preuve                                                         |
| --------------------------------------------- | ------------------------------------------------------- | -----: | ---------------------: | ------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| Découvrir l’atelier (`discover-the-workshop`) | `look-around` : Se repérer et tourner autour d’un objet | 15 min |              431 (+25) | Vue 3D : tourner, déplacer, zoomer, Accueil | Taille d’une 2ᵉ boîte, puis Annuler/Rétablir | `lecon1-pave.sc`, 30 × 20 × 10                                 |
|                                               | `my-first-sketch` : Ma première esquisse                | 15 min |              313 (+21) | Esquisse et cote tapée                      | Valeur essayée sur la cote 30                | `lecon2-esquisse.sc`, 40 × 30 entièrement contraint            |
| De l’esquisse au volume (`sketch-to-solid`)   | `add-thickness` : Donner de l’épaisseur                 | 15 min |              292 (+21) | Extrusion, et Mesurer (déplacé de L1)       | Épaisseurs essayées à la flèche, puis 4      | `lecon3-plaque.sc`, 40 × 30 × 4                                |
|                                               | `change-your-mind` : Changer d’avis sans tout refaire   | 15 min |              264 (+21) | Historique : rouvrir une étape              | **Épaisseur 5, 6, 8 ou 10 mm**               | `lecon4-plaque-variante.sc` ; `lecon3` reste à 4 mm            |
|                                               | `place-a-hole` : Un trou bien placé                     | 20 min |              436 (+33) | Cote de position d’un cercle                | Position essayée, puis retour à 20           | `lecon5-plaque-trou.sc`, Ø10 en (20 ; 15)                      |
| Arrondir et percer (`round-and-drill`)        | `round-the-corners` : Arrondir les coins                | 15 min |              304 (+20) | Congé                                       | **Rayon 2, 3 ou 4 mm**                       | `lecon6-coins.sc`                                              |
|                                               | `drill-a-face` : Percer une pièce déjà faite            | 20 min |              390 (+32) | Esquisse sur une face, Extrusion › Couper   | **Côté du trou**                             | `lecon7-accroche.sc`, Ø4 à 5 mm du bord choisi, à 15 mm du bas |
| Projet · Mon porte-clés (`keyring-project`)   | `build-the-keyring` : Construire le porte-clés          | 20 min |              372 (+25) | Enchaîner seul                              | **Côté du trou de l’anneau**                 | `porte-cles.sc`, 50 × 20 × 3, R4, Ø5                           |
|                                               | `prepare-to-print` : Préparer l’impression              | 15 min |              309 (+26) | Export STL                                  | Imprimer bientôt ou plus tard                | `porte-cles.stl` dans « Ma réalisation »                       |

- **Total** : 150 min. Le maximum est de 469 mots, titres compris, pour `place-a-hole`. En anglais, les comptes vont de 286 à 461 mots.
- **Étapes adultes** de `look-around` : environ 710 mots à elles deux, hors décompte. « installer » fait 2 299 caractères (EN 2 053) et « verrouiller » 2 266 (EN 2 010), pour une limite de 4 000. Ce sont les plus longues étapes du parcours.

**Structure de chaque leçon**

- « Objectif », avec une note « Pour l’adulte ».
- « Sécurité : l’écran », complète en leçon 1 et courte ensuite. Les deux versions portent la conduite d’arrêt (yeux, tête, dos ; la leçon 1 ajoute le poignet) : on s’arrête pour aujourd’hui et on le dit à l’adulte. La leçon 1 ajoute : « Si SolidCraft se ferme tout seul ou affiche une erreur, appelle l’adulte : ce n’est pas ta faute. »
- L’activité, « À toi de choisir » et « Garder la preuve ».
- « Vérifier le résultat », qui commence par « Résultat attendu. » et finit par une question « Raconte » non notée.

**Autres règles**

- Les trois leçons de 20 minutes contiennent une étape **« Pause des yeux »** au milieu, annoncée dans l’étape de sécurité. Texte commun : « Lève-toi, regarde loin par la fenêtre ou au bout de la pièce et compte jusqu’à 20. Ton travail reste ouvert et t’attend. » Le « compte jusqu’à 20 » est un repère de jeu, pas une recommandation de santé.
- Une leçon par séance : à la fin, l’enfant quitte l’écran (note de l’étape adulte).
- Chaque leçon recopie d’abord le fichier précédent avec **Enregistrer sous**, avant toute modification. Un Ctrl+S réflexe n’écrase donc jamais la leçon d’avant.

### Écarts avec l’étude (section 6)

**Ordre congé puis trou (vérification du 24/12).** La v0.71.0 a une régression connue : le congé ou le chanfrein au pied d’une paroi percée. Par prudence, on arrondit toujours **avant** de percer.

- Module 3 : `round-the-corners` (L6) arrondit `lecon3-plaque.sc`, qui n’a pas de trou. `drill-a-face` (L7) perce ensuite la plaque arrondie.
- L’étude faisait l’inverse, et L6 et L7 n’héritent plus du trou de Ø10 de L5. Celui-ci reste la preuve de la leçon 5.
- L8 suit le même ordre : rectangle, extrusion, congé R4, puis esquisse sur la face et extrusion Couper. Elle remobilise ainsi L6 et L7, au lieu de mettre le cercle dans l’esquisse du rectangle.
- Le module 3 devient « Arrondir et percer » (`round-and-drill`, EN « Round and drill »), et le résumé du parcours suit cet ordre.

**Libellés et gestes**

- « Cote d’esquisse » pour l’outil D, et « Historique », jamais Timeline.
- Recherche S : taper « boîte ».
- Dans l’extrusion de coupe (L7, L8), l’enfant tire d’abord la flèche vers le bas, dans la plaque, **puis vérifie** que Couper est sélectionné, puis choisit À travers tout.
- L1 ne fait plus mesurer : Mesurer arrive en L3 (« Mesurer la plaque »), pour alléger la première leçon. L6 donne les longueurs droites pour chaque rayon (36, 34 ou 32 mm), et la mesure de L8 est allégée (trou Ø5, grand côté droit de 42 mm).
- Autres reprises de la relecture : « Clique dans la plaque, à un doigt du bord choisi », « Si une case s’ouvre tout de suite, tape la valeur directement », « au total » au lieu de « hors tout », la saisie du rectangle de L8 alignée sur L2, « Exporter STL… . », et l’Historique annoncé en L3 pour la leçon suivante. Le « Raconte » de L8 devient « quelle étape as-tu préférée, et pourquoi ? ».
- Le plan Avant n’est pas utilisé. Si on l’ajoute, il faudra écrire « le plan vertical de face ».
- La touche Fin n’est pas utilisée. Si on l’ajoute, il ne faudra pas écrire « Ajuster ».

**Durées.** 15 ou 20 min pour 2 h 30, au lieu de 2 h 35 dans l’étude. `prepare-to-print` passe à 15 min.

**Choix ajoutés**, un par leçon :

- l’épaisseur en L4, ce qui renomme `lecon4-plaque-6mm.sc` en `lecon4-plaque-variante.sc` ;
- le rayon en L6 ;
- le côté du trou en L7 et L8.

**Autres écarts**

- L4 : la copie se fait **avant** la modification, et non après.
- L8 : le bonus de l’initiale en relief est retiré. Il ajoutait une seconde nouveauté avec des libellés inconnus.
- L9 : le contrôle principal se fait dans l’aperçu 3D de Prométhée, qui affiche « Dimensions : x × y × z mm » et a été testé par Playwright. Le repli dans SolidCraft est décrit dans la note adulte : tuile de la page d’accueil (« STEP, IGES ou maillage dans une nouvelle conception ») ou Fichier › Ouvrir, et non « Importer ».
- Aucune impression ni manipulation à chaud : elles relèvent de « Ma première impression ».
- Les noms de fichiers sont traduits en anglais (`lesson1-box.sc`, `keyring.sc`…), comme dans `freecad`.
- Le mot « sûr » n’apparaît pas.

## Valeurs de contrôle (hors du poste de l’enfant)

**Procédure.** On lance `solidcraft-cli mcp --headless --in <fichier>.sc`, puis un appel **`batch` avec `expect`** sur `volume_mm3` (tolérance 1 %) et sur la `bbox` (environ 0,1 mm). La vérification recommande cette méthode plutôt que `check_parameters`. `body_topology {faces: "cylinders"}` contrôle la position et le rayon des trous, et `inspect_design` l’absence d’erreur. Sur le poste de l’enfant, `AgentControl` reste à 0.

**À recalculer pour L6 et L7.** Les volumes de la vérification (4 435,6 et 4 404,7 mm³) correspondent à l’ancien ordre. Les valeurs de L6 et L7 ci-dessous ont été recalculées à la main pour le nouvel ordre : un congé de rayon r sur une arête de hauteur h retire (r² − πr²/4) × h.

| Fichier                     | Boîte englobante (mm)            |                               Volume (mm³) | Trous (cylindres)                |
| --------------------------- | -------------------------------- | -----------------------------------------: | -------------------------------- |
| `lecon1-pave.sc`            | 30 × 20 × 10                     |                                      6 000 | aucun                            |
| `lecon2-esquisse.sc`        | esquisse seule, 40 × 30          |                                          — | —                                |
| `lecon3-plaque.sc`          | 40 × 30 × 4                      |                                      4 800 | aucun                            |
| `lecon4-plaque-variante.sc` | 40 × 30 × e                      | 1 200 × e : 6 000 / 7 200 / 9 600 / 12 000 | aucun                            |
| `lecon5-plaque-trou.sc`     | 40 × 30 × 4                      |                                  ≈ 4 485,8 | r = 5 en (20 ; 15)               |
| `lecon6-coins.sc`           | 40 × 30 × 4                      | R2 ≈ 4 786,3 ; R3 ≈ 4 769,1 ; R4 ≈ 4 745,1 | aucun                            |
| `lecon7-accroche.sc`        | 40 × 30 × 4                      | R2 ≈ 4 736,0 ; R3 ≈ 4 718,8 ; R4 ≈ 4 694,8 | r = 2 en (5 ; 15) ou (35 ; 15)   |
| `porte-cles.sc`             | 50 × 20 × 3                      |                                  ≈ 2 899,9 | r = 2,5 en (6 ; 10) ou (44 ; 10) |
| `porte-cles.stl`            | 50 × 20 × 3, axes selon l’export |                                  ≈ 2 899,9 | —                                |

**Écarts entre les trous et les bords.** Aucun trou ne touche un congé :

- L7 : il reste 3 mm de matière entre le trou de Ø4 et le bord, et la zone du trou (y de 13 à 17) est loin des congés (y < 4 ou y > 26).
- L8 : il reste 3,5 mm entre le trou de Ø5 et le bout du porte-clés.

## Correspondance avec le cursus FreeCAD

| Leçon SolidCraft | Leçon FreeCAD correspondante        |
| ---------------- | ----------------------------------- |
| L2               | `first-sketch`, `check-constraints` |
| L3               | `first-pad`                         |
| L4               | `edit-feature-tree`                 |
| L5               | `circle-diameter`, `locate-hole`    |
| L6               | `finish-edges`                      |
| L7               | `through-hole` (Cavité)             |
| L9               | `export-part`, `validate-plate`     |

- La dernière étape de `prepare-to-print` annonce que l’extrusion s’appelle Protrusion dans FreeCAD.
- Il n’y a pas d’export vers FreeCAD : la passerelle est le STL.
- La leçon de transition n’est pas écrite ici. Elle relève de `freecad`, en `--extend`. Elle devra traiter le Body, la Cavité, les contraintes posées une à une, la navigation et l’ordre congé/perçage, qui est l’inverse de FreeCAD.

## Sécurité

- **Écran.** Écran à une longueur de bras (AAO). Regard au loin à la fin de la séance, sans durée officielle (HCSP, ministère de la Santé). Pas d’écran dans l’heure avant le coucher (HCSP 2020, carnet de santé 2025). Les formulations et leurs sources reprennent `~/.cache/promethee-autonome/drafts/microbit-night-light/securite-verification.md`, sections 4a à 4d. Les leçons de 20 minutes contiennent une étape « Pause des yeux ».
- **Internet et vie privée.**
  - Pas de compte. On ne touche ni à l’assistant IA, ni à EasyPrint, ni à Discord.
  - Devant une question à l’écran, on appelle l’adulte. La consigne demande à l’enfant de ne pas toucher à la notice des statistiques et d’appeler l’adulte.
  - Statistiques « anonymes », mais IP gardées 30 jours par l’hébergeur : raison de plus pour les couper.
  - Les fichiers ne portent pas le prénom. Seul le STL va dans la bibliothèque de Prométhée.
- **Pas de geste physique à risque dans ce parcours.** Pas d’imprimante, de fer, de cutter ni d’alimentation. L’impression est renvoyée à « Ma première impression » (adulte opérateur, fiche d’urgence), que nomme aussi l’étape « À toi de choisir » de `prepare-to-print`.
- **Envoyer au slicer.** Le menu Fichier de SolidCraft ouvre en un clic le trancheur installé (OrcaSlicer par exemple), et aucune valeur documentée de la politique ne retire ce bouton. « Exporter le STL » commence donc par la conduite à tenir : ne pas cliquer sur Envoyer au slicer ; si un trancheur s’ouvre, ne cliquer sur rien et appeler l’adulte ; si une impression démarre, ne pas toucher la machine et prévenir tout de suite l’adulte, qui l’arrête. La note adulte de l’Objectif demande de rester à côté de l’enfant si un trancheur est installé et relié à l’imprimante. Libellé et place du bouton sont à vérifier à l’écran.
- **Geste de l’adulte.** Téléchargement depuis la page officielle seulement, installation, alerte SmartScreen ou macOS (pour ce fichier seulement), politique, notice et autorisation d’écriture sont réservés à l’adulte, dans les étapes adultes.
- **Sans pression.** Ni points, ni série, ni compte à rebours, ni comparaison. Les « Raconte » sont facultatifs. Un trou qui n’apparaît pas « n’est pas une erreur de l’enfant ».

## Conditions de GO encore ouvertes

1. **Dérouler les 9 leçons à la main sur la v0.71.0**, ou sur la version stable courante, et confirmer avec `batch`/`expect` les volumes du tableau, en particulier ceux de L6 et L7, recalculés. Ce déroulé valide aussi les libellés à l’écran. **Rien de cela n’a été fait.**
2. **Rythme de publication.** Il n’y a ni LTS ni 1.0. La décision « dernière version viable » suppose une **relecture automatisée** des leçons à chaque nouvelle version, par exemple le déroulé scripté avec les valeurs ci-dessus. Elle n’existe pas encore.
3. **Blocage de la télémétrie vérifié par un contrôle réseau**, en plus du contrôle visuel de l’étape « verrouiller ». Sur ordinateur, avec `policy.json`, le registre ou le profil. Sur le web, avec la notice désactivée et, si on la retient, la CSP. L’instance web auto-hébergée n’existe pas encore : l’ouvrir est une décision d’infrastructure soumise au GO d’Aurélien.
4. **Procédure d’enregistrement à confirmer** : application de bureau par défaut, voir le choix prudent n° 1.

Il faut ensuite la relecture de `pedagogy-reviewer` et la décision d’Aurélien. Le parcours serait publié comme un nouveau slug, sans `--extend` ni `--revise-from`.

## À vérifier à l’écran

**Libellés.** Ceux de l’étude et de la vérification (`fr.json`) sont cités tels quels : Nouvelle conception en millimètres, Nouvelle esquisse, Dessus, Rectangle, Cercle, Cote d’esquisse, Entièrement contrainte, Terminer l’esquisse, Extrusion, Couper, À travers tout, Congé, Mesurer, Annuler, Rétablir, Enregistrer, Enregistrer sous…, Exporter STL…, Navigateur, Historique, Boîte, Accueil, Rechercher des commandes, Fichier, Ouvrir, Télécharger la conception. Exception : « Étendue » et « À travers tout » ne sont pas confirmés (voir le point 6). Le texte porte « à vérifier à l’écran » là où le comportement reste incertain.

1. **Fenêtre de l’outil Boîte** : nom, ordre et validation des cases. La doc ne la décrit pas. L’adulte fait l’essai avant la leçon 1.
2. **Mesurer (I)**, introduit en L3 : la doc demande de cocher « Quick measurement on selection », et aucun libellé français n’a été trouvé. Lecture du rayon d’un arc de congé (L6).
3. **Couleur d’une esquisse entièrement contrainte** : la doc se contredit (« white » ou « dark »). La leçon dit seulement que les traits « changent de couleur ».
4. **Historique** : le nom de l’étape d’extrusion n’est pas connu (Extrude1 ou Extrusion1 ?). Le double-clic sur une **esquisse** pour la rouvrir (L5) n’est pas documenté.
5. **L5, cercle ajouté dans Esquisse1 après l’extrusion** : on ne sait pas si l’extrusion reprend seule le profil troué. La leçon donne un repli.
6. **Extrusion sur une face (L7, L8)** : sens de la flèche par défaut, choix automatique de Couper, « Étendue » et « À travers tout ». La fenêtre d’Extrusion déclare « Extent Type » et « All », traduits probablement « Type de limite › Tout » : L7 et L8 portent « à vérifier à l’écran ». Il faut aussi vérifier que les bords projetés de la face servent de référence à la Cote d’esquisse.
7. **Clavier** :
   - la doc dit « Enter places the shape », l’étude disait « puis clic » ;
   - R et C relancent la **dernière variante** de l’outil, ce qui peut différer après un autre usage ;
   - les raccourcis sont à essayer sur un clavier AZERTY, y compris Ctrl+Y.
8. **Export STL** : binaire ou texte ? La bibliothèque de Prométhée n’accepte que le STL binaire de 5 Mio au plus. Il faut aussi vérifier l’ordre des axes dans l’aperçu : la leçon prévient que l’ordre peut changer.
9. **Libellé exact de la tuile d’accueil** pour ouvrir un STL (repli de L9).
10. **Libellés SmartScreen**, « Informations complémentaires » et « Exécuter quand même », selon la version de Windows. Geste macOS récent (Réglages Système › Confidentialité et sécurité). Case « lancer à la fin » de l’installateur selon le paquet. Rendu « Classic » dans Préférences › Graphisme.
11. **Préréglage des noms de plans** (Préférences › Interface › Origin plane names) : il peut changer « Dessus ».
12. **Âge** : confirmer `age` = 10 dans `GET /api/v1/me`.
13. **Sens du rectangle depuis l’origine** (L2, L8) : on suppose qu’il part vers le haut et la droite, ce que dessine `my-first-sketch-rectangle-from-origin` (L5 compte depuis le côté gauche et le côté du bas).
14. **Envoyer au slicer** et **Faire un don** : libellés et place dans l’interface française.

## Schémas

Onze schémas SVG dans `figures/`, chacun avec sa variante `-en.svg`, déclarés par le champ `figure` de onze étapes. Ils montrent des concepts génériques et cotés (pavé, souris, esquisse, extrusion, Historique, trou, congé, perçage d’une face) : aucun ne reproduit l’interface de SolidCraft (panneaux, icônes, disposition, couleurs). Les seuls noms d’outils ou de réglages sont ceux du texte : Historique, Extrusion, Couper (History, Extrude, Cut). Le libellé « Étendue : À travers tout », non confirmé, n’est pas dessiné. Toutes les cotes viennent de l’étape ou de sa leçon.

| Fichier                                 | Leçon, étape                                 | Ce qu’il montre                                                                                                                                     |
| --------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `look-around-box-dimensions`            | `look-around`, « Objectif »                  | le pavé en perspective, coté 30 mm sur le devant, 20 mm sur le côté et 10 mm de haut                                                                |
| `look-around-mouse-moves`               | `look-around`, « Tourner, déplacer, zoomer » | trois souris : bouton droit enfoncé et glisser, la vue tourne ; molette enfoncée et glisser ; molette tournée                                       |
| `my-first-sketch-rectangle-from-origin` | `my-first-sketch`, « Dessiner le rectangle » | rectangle de 40 × 30 mm, coin en bas à gauche sur l’origine ; ce qu’on tape : 40, Tab, 30, Entrée                                                   |
| `add-thickness-measure-edges`           | `add-thickness`, « Mesurer la plaque »       | la plaque : une arête verticale marquée, 4 mm ; les deux grands côtés, 40 et 30 mm                                                                  |
| `change-your-mind-history-steps`        | `change-your-mind`, « Rouvrir l’extrusion »  | l’Historique dans l’ordre, 1 esquisse puis 2 extrusion ; l’extrusion entourée, à double-cliquer                                                     |
| `place-a-hole-centre-dimensions`        | `place-a-hole`, « Placer le centre »         | le cercle de Ø10 mm, son centre à 20 mm du côté gauche et à 15 mm du côté du bas                                                                    |
| `place-a-hole-island`                   | `place-a-hole`, « Voir le trou »             | l’esquisse, le cercle en île au milieu du rectangle, puis la plaque où l’extrusion l’a laissée vide                                                 |
| `round-the-corners-vertical-edges`      | `round-the-corners`, « Choisir les arêtes »  | les quatre arêtes verticales des coins, 4 mm de haut, celle du coin caché derrière en pointillé                                                     |
| `drill-a-face-hole-side`                | `drill-a-face`, « Placer le petit cercle »   | vue de dessus : deux places en pointillé, à gauche ou à droite, pour le Ø4 mm ; 5 mm du bord, 15 mm du bas                                          |
| `drill-a-face-cut-down`                 | `drill-a-face`, « Couper à travers tout »    | vue de côté : la tige qui monte, puis la flèche tirée vers le bas qui traverse la plaque ; vérifier Couper, et que le trou traverse toute la plaque |
| `build-the-keyring-ring-hole`           | `build-the-keyring`, « Le trou de l’anneau » | vue de dessus : deux places en pointillé pour le Ø5 mm ; 6 mm du petit côté choisi, 10 mm du bord du bas                                            |

Ce que les schémas ne donnent pas :

- aucun choix de l’enfant : les étapes « À toi de choisir » n’ont pas de schéma, et les deux schémas de trou dessinent les deux côtés possibles, en pointillé, sans en préférer un ;
- ni la taille de la deuxième boîte, ni l’épaisseur de la variante, ni le rayon du congé : les coins arrondis de `drill-a-face-hole-side` ne portent pas de valeur ;
- ni le grand côté droit de 42 mm, ni les longueurs droites de 36, 34 ou 32 mm, ni la raison des cotes de 20 et 15 mm (le cercle au milieu), que demandent les quiz de `build-the-keyring`, `round-the-corners` et `place-a-hole` ;
- rien pour les deux étapes « Pour l’adulte » de `look-around` (installation, verrouillage) ni pour `prepare-to-print` : l’export et l’aperçu de Prométhée n’ont pas de geste ambigu à montrer.

`drill-a-face-cut-down` reprend la consigne de l’étape, que cite la question 2 du quiz de `drill-a-face` (« Si l’aperçu montre une tige qui monte, tire la flèche vers le bas, dans la plaque. ») : c’est un geste à retenir, pas un raisonnement à trouver.

Textes révisés avec les relectures (titres, ordre et nombre d’étapes inchangés ; les phrases citées par les quiz restent mot pour mot) :

- T1, sécurité, `prepare-to-print`, « Exporter le STL », en tête : « Avant d’ouvrir le menu Fichier : n’y clique pas sur Envoyer au slicer (le slicer, c’est le trancheur ; libellé et place à vérifier à l’écran). Ce bouton ouvre le trancheur, et c’est l’adulte qui prépare et lance une impression. Si un trancheur s’ouvre quand même, ne clique sur rien dedans et appelle l’adulte. Si une impression démarre, ne touche pas la machine et préviens tout de suite l’adulte : c’est lui qui l’arrête. » (“Before you open the File menu: do not click Send to Slicer in it (label and position: check on your screen). This button opens the slicer, and the adult is the one who prepares and starts a print. If a slicer opens anyway, do not click anything in it and call the adult. If a print starts, do not touch the machine and tell the adult straight away: they stop it.”) ;
- T2, `prepare-to-print`, « Objectif », fin de la note pour l’adulte : « Par Fichier › Envoyer au slicer (libellé à vérifier à l’écran), SolidCraft ouvre en un clic le trancheur installé sur cet ordinateur, OrcaSlicer par exemple ; aucune valeur documentée de la politique ne retire ce bouton. Si un trancheur est installé et relié à l’imprimante, restez à côté de l’enfant pendant cette leçon. » (“With File › Send to Slicer (label: check on your screen), SolidCraft opens the slicer installed on this computer, OrcaSlicer for example, in one click; no documented policy value removes this button. If a slicer is installed and linked to the printer, stay next to the child during this lesson.”) ;
- T3, `prepare-to-print`, « À toi de choisir » : « Imprimer bientôt le porte-clés avec l’adulte, dans le parcours « Ma première impression », où c’est l’adulte qui conduit la machine, ou garder le fichier pour plus tard. Les deux sont bien. » (“Print the keyring soon with the adult, in the course “My first print”, where the adult operates the machine, or keep the file for later. Both are fine.”) ;
- T4, fin de « Vérifier le résultat », après « Raconte » : « Avant la leçon suivante, fais une pause loin de l’écran. » (“Before the next lesson, take a break away from the screen.”) dans les huit premières leçons ; « Ton parcours est fini : fais une pause loin de l’écran. » (“Your course is done: take a break away from the screen.”) dans `prepare-to-print` ;
- T5, `look-around`, étapes adultes : `ShowDonateButton 0, AllowCrashReports 0` ajoutés après `ShowDiscordButton 0` ; la vérification à l’écran devient « la notice des statistiques, l’assistant IA, le bouton Discord et le bouton Faire un don n’apparaissent pas » (“the statistics notice, the AI assistant, the Discord button and the Donate button do not appear”) ;
- T6, `build-the-keyring`, « Le trou de l’anneau » : « coupe À travers tout (libellé à vérifier à l’écran). » (“cut Through all (label: check on your screen).”) ; L7 portait déjà « (à vérifier à l’écran) ».

Aucun quiz n’est touché : chaque citation des neuf quiz se retrouve mot pour mot dans le parcours, et il n’y a pas de commande `content:publish-quiz … --revise` à lancer.

Écartés pour Aurélien : la mallette « Géré par votre organisation » (libellé non confirmé sur la stable) et la clé de politique du slicer quand aucun trancheur n’est installé (non vérifiée).

Publication par révision, après les relectures et sur GO d’Aurélien, depuis la racine. Comme le dit le `README.md` racine (« Figures des étapes »), un APK construit avant les figures refuse toute leçon qui en porte une : publier seulement quand le nouvel APK est installé sur les téléphones de la famille.

```sh
git show 17f7106:content/solidcraft-first-steps/course.json > data/solidcraft-first-steps-avant.json
pnpm content:publish content/solidcraft-first-steps/course.json --revise-from data/solidcraft-first-steps-avant.json
```

La base `17f7106` a la même empreinte que la version en production (`f284a2c2…`).

## Sources

**Internes**

- `~/.cache/promethee-autonome/solidcraft-etude.md` (0.70.0, 23/12/2026).
- `~/.cache/promethee-autonome/drafts/solidcraft-first-steps/verification-2026-12-24.md`, qui prime.
- `pedagogie-principes.md`.
- `~/.cache/promethee-autonome/drafts/solidcraft-first-steps/corrections-v2.md` (relectures pédagogie et sécurité).
- Brouillons `custom-object` et `microbit-night-light`, pour la forme ; `~/.cache/promethee-autonome/drafts/microbit-night-light/securite-verification.md` (4a à 4d) pour les règles d’écran et leurs sources (AAO, HCSP, ministère de la Santé, carnet de santé 2025).
- `content/freecad/` et `packages/contracts/src/curriculum.ts`.
- Libellés Prométhée dans `packages/i18n/src/messages/{fr,en}/{curriculum,library}.json`.

**Officielles SolidCraft**, consultées le 24/12/2026

- Dépôt et licence : https://github.com/tangency-labs/solidcraft
- Releases : https://github.com/tangency-labs/solidcraft/releases (v0.71.0, régressions connues, builds non signés)
- Pour commencer : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/getting-started.md
- Tour de l’interface : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/ui-tour.md
- Esquisses : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/sketching.md
- Fonctions : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/features.md
- Fichiers : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/files.md
- Raccourcis : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/shortcuts.md
- Déploiement géré : https://github.com/tangency-labs/solidcraft/blob/main/docs/book/src/guide/managed-deployment.md
- Confidentialité : https://github.com/tangency-labs/solidcraft/blob/main/docs/privacy.md
- MCP : https://github.com/tangency-labs/solidcraft/blob/main/docs/mcp.md
- Catalogues `assets/locales/fr.json` et `en.json`, récupérés avec `gh api` le 24/12/2026.
