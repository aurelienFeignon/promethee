# Application mobile Prométhée

Client Android en React Native avec Expo SDK 58. Les décisions figurent dans `docs/adr/0004-mobile.md`, et l’exploitation dans la section « Application mobile » du README racine.

## Configuration

`EXPO_PUBLIC_API_URL` donne l’origine HTTPS du site qui sert `/api/v1`. Elle est lue au moment du bundle, depuis le shell ou depuis `apps/mobile/.env`, et n’a pas de valeur par défaut. Sans adresse valide, l’app affiche une erreur. En CI, elle vient de la variable de dépôt du même nom.

## Écrans et navigation

Une fois l’appareil connecté, l’app ouvre l’accueil : profil, carte « Reprendre mon apprentissage », dernière leçon terminée avec le nombre de parcours publiés (catalogue en cache, partagé avec l’écran Parcours) et le nombre exact de leçons terminées (`GET /me/rewards`), puis accès aux parcours, aux projets, à la bibliothèque, aux progrès et à « Mon compte ». Les écrans reprennent ceux du site (`apps/web/src/features/curriculum`) avec les mêmes routes de l’API, les mêmes clés de requête TanStack Query et les catalogues `@promethee/i18n` :

- **Parcours** : cartes des parcours publiés, illustration, âge visé, « Adapté à ton âge » et progression ;
- **Parcours détaillé** : en-tête illustré, progression et chemin pédagogique, module par module, avec ses leçons ;
- **Leçon** : fil d’Ariane, objectif, durée et nombre d’étapes, étapes à cocher, schéma coté et aide « Je suis bloqué » pour la première esquisse FreeCAD, repère de lecture, QCM, réalisation, fin de leçon et leçons voisines.

Cocher une étape enregistre le repère à l’étape suivante, ce qui la compte comme faite, comme lorsque le lecteur pas à pas du site avance. Cocher la dernière étape termine la leçon. Une étape faite ne se décoche pas, car l’API ne fait jamais reculer l’étape la plus avancée. La réalisation se choisit parmi les fichiers STL du compte ; sans fichier, le bouton « Déposer un fichier dans la bibliothèque » ouvre la bibliothèque, et le fichier déposé est proposé dès le retour à la leçon. Une leçon terminée mène à « Voir mes badges ». L’aperçu 3D reste sur le site.

Les progrès, la bibliothèque et le compte reprennent `apps/web/src/features/curriculum` (`ProgressPage`, `SkillsPanel`, `RewardsPanel`, `HistoryPanel`, `PracticalReviewPanel`), `apps/web/src/features/library` et `apps/web/src/features/auth`, avec les mêmes routes et les mêmes clés (`learning-rewards`, `skills`, `learning-history`, `practical-candidates`, `artifacts`, `profile-photo`, `devices`) :

- **Progrès** : deux onglets de 48 dp, « Compétences » et « Historique », chacun sa route, si bien que « Retour » revient à l’onglet précédent comme le navigateur. Les compétences affichent les points, les leçons terminées et le nombre de badges, puis chaque badge, obtenu avec sa date ou à venir avec sa barre et « 3 / 5 leçons ». Suivent chaque compétence, son niveau, ses preuves (badge, QCM, validation de l’esquisse, défi de maîtrise) et la leçon qui la prouve. Le compte administrateur n’est pas évalué : il valide les esquisses, en cochant ce qu’il a observé puis en confirmant l’autonomie, puis la maîtrise. Les dates renvoyées prennent leur place dans la liste. L’historique liste les leçons terminées page par page, avec date, heure et réalisation, et ouvre chaque leçon ;
- **Bibliothèque** : fichiers STL de l’atelier, 20 par page comme le site, avec taille, triangles et auteur, puis « Déposer un fichier STL ». « Choisir un fichier » ouvre le sélecteur système (`expo-document-picker`), qui laisse choisir tout fichier car Android nomme les STL par des types MIME variés, ou aucun. Les limites sont celles du site : un fichier de plus de 5 Mio est refusé avant d’être lu, un nom sans `.stl` est refusé avant l’envoi, et l’API vérifie le STL binaire. Le fichier est lu depuis la copie du sélecteur par `fetch`, puis envoyé comme sur le site. Après un envoi, comme sur le site, toutes les listes de fichiers sont relues : celle affichée aussitôt, les autres à leur affichage, celle de la leçon comprise. L’envoi passe un délai explicite de 2 minutes (`deadline(uploadTimeoutMs)`, `src/api.ts`), qui remplace les 15 secondes d’une requête. Le site ne permet pas de supprimer un fichier, l’app non plus. L’aperçu 3D et le téléchargement restent sur le site, ce qu’un message indique ;
- **Mon compte** : photo de profil, ou initiale, nom et rôle ; thème clair, sombre ou système, appliqué par `Appearance.setColorScheme` et gardé dans le stockage sécurisé comme la langue ; appareils connectés et déconnexion. La langue se choisit dans l’en-tête de chaque page, celle-ci comprise. Un autre appareil se révoque et quitte aussitôt la liste ; un échec, comme un appareil déjà révoqué, relit la liste. Cet appareil ne se révoque pas depuis la liste : la déconnexion révoque sa clé et l’oublie. Changer la photo demanderait de recadrer et de réencoder l’image en JPEG 256 × 256, donc un sélecteur d’images et un module de traitement : la photo se change sur le site.

Les projets reprennent `apps/web/src/features/projects`, avec les mêmes routes et les mêmes clés (`projects`, `project`, `project-board`) :

- **Nos projets** : projets partagés par tout l’atelier avec leur auteur, page par page, et formulaire « Nouveau projet » en bas de page, que le bouton du haut fait défiler à l’écran. Le nom est obligatoire (100 caractères au plus), la description facultative (2 000 au plus). Le projet créé s’ouvre aussitôt ;
- **Projet** : nom, auteur, description et tableau des tâches, lus en même temps, le tableau colonne par colonne (« À faire », « En cours », « Terminé »). Sans glisser-déposer, chaque carte porte un bouton « Déplacer vers… » par autre colonne, et « Modifier » ouvre la liste des personnes à qui l’attribuer. Chaque changement s’enregistre aussitôt avec la version lue ; une seule écriture à la fois. La tâche renvoyée par l’API prend sa place dans le tableau sans le relire ; une tâche ajoutée va en dernier, comme dans le tri de l’API par date de création. Si un autre compte a modifié la carte entre-temps, l’API répond 409, l’app l’annonce sur la carte et relit le tableau. Le formulaire du bas ajoute une tâche, avec son attribution.

Le site ne permet ni de modifier un projet ni de lui donner un statut, et l’API ne le prévoit pas : l’app non plus. Les fichiers rattachés à un projet restent sur le site.

L’inventaire et le matériel reprennent `apps/web/src/features/inventory` et `apps/web/src/features/materials`, avec les mêmes routes (plus la lecture d’un article), les mêmes clés (`inventory`, `inventory-picker`, `project-materials`), les mêmes messages, et les limites et fonctions pures de `@promethee/contracts` (longueurs, `parseWholeNumber`, `formatQuantity`, `coverable`) :

- **Inventaire de l’atelier**, ouvert depuis « Nos projets » comme sur le site : recherche par nom (envoyée après 300 ms de pause, comme le site), filtres par catégorie et « Stock bas seulement », page par page, puis formulaire « Nouvel article » en bas de page. Les champs et les contrôles sont ceux du site : nom obligatoire (100 caractères), catégorie, unité, quantité initiale et seuil en nombres entiers de 0 à 1 000 000, emplacement (100) et note (1 000). L’article créé s’ouvre aussitôt ;
- **Article** : la fiche reprend la carte du site, et ses quatre boîtes de dialogue deviennent des panneaux, un seul ouvert à la fois. « Ajuster le stock » ajoute ou retire une quantité avec un motif et une note, et refuse avant l’envoi un retrait plus grand que le stock. « Modifier » reprend le formulaire, avec l’unité figée. « Historique » lit le journal page par page. « Supprimer » demande confirmation. Chaque écriture porte la version affichée. Un 409 renvoie l’état plus récent : la fiche l’affiche avec le message du site. L’ajustement garde la saisie, la modification remplit le formulaire avec les nouvelles valeurs. Un article supprimé ailleurs (404) quitte les listes ;
- **Matériel** sur la fiche d’un projet, lu en même temps que le projet : statut de chaque ligne en toutes lettres, quantité prévue, stock, reste et bilan des manques. Une ligne se modifie sur place, ouvre son article (« Voir dans l’inventaire ») ou se retire. Le panneau « Consommer pour ce projet » coche par défaut les lignes que le stock couvre et désactive les autres. Après un 409, il garde les choix encore possibles. Après un refus pour stock insuffisant, il écarte les lignes refusées avec le détail de l’API. Le formulaire du bas cherche un article non encore prévu, dont il affiche les 10 premiers résultats en tuiles. Il demande ensuite la quantité et une note. Un article déjà ajouté par un autre compte est signalé.

La fiche lit l’article par `GET /inventory/:id` (clé `inventory-item`) : l’état lu dans la liste ou le matériel s’affiche aussitôt, pendant cette lecture. Tirer la fiche vers le bas ou revenir au premier plan relit l’article et son historique. Un article supprimé ailleurs donne une erreur « introuvable ». Après une écriture, la réponse prend sa place dans le cache : article dans les listes et sur la fiche, ligne ou matériel entier dans le projet. Seuls un conflit, une ligne disparue ou un refus de consommation relisent le matériel. Une consommation, ou un article disparu, fait relire le sélecteur d’articles ; les listes, les historiques et les fiches sont relus quand ils s’affichent. Aucun panneau ne s’ouvre pendant une écriture de l’article ou du matériel, et le succès d’une écriture ne ferme que son propre panneau.

Le site suit les changements des autres comptes par le flux SSE de l’API. React Native n’a pas d’`EventSource`, et brancher ce flux demanderait une dépendance ou un client de flux maison derrière Access. L’app relit donc les projets, l’inventaire, le matériel et la bibliothèque sans cache : à chaque ouverture d’écran, au retour par « Retour », quand l’app revient au premier plan et quand on tire la page vers le bas. Le retour au premier plan (`AppState` relié au `focusManager` de TanStack Query, `src/focus.ts`) ne relit que les requêtes des données partagées par l’atelier (projets, inventaire, matériel, bibliothèque), seules à demander `refetchOnWindowFocus` par l’option `shared` de `src/focus.ts` : une leçon garde ce qu’elle affiche si le réseau se réveille mal. Tirer la page vers le bas relit toutes les requêtes de l’écran sauf le profil, sans lever d’erreur ; un second geste est ignoré tant que le premier n’a pas fini. L’indicateur s’efface au bout de 10 secondes au plus, car les nouvelles tentatives d’une requête en échec attendent entre elles et se mettent en pause hors du premier plan. Chaque requête abandonne au bout de 15 secondes, 2 minutes pour l’envoi d’un fichier (`timeoutFetch`, `src/api.ts`, avec `AbortSignal.timeout` et `AbortSignal.any` de React Native) et devient une erreur réseau traduite. Une requête relue en échec laisse affichées et utilisables les données déjà lues : les écrans testent `data`, jamais `isSuccess`.

Toutes les écritures de l’app (projets, inventaire, matériel, leçon, validations, dépôt d’un fichier, révocation d’un appareil, connexion et déconnexion) passent par `useExclusive` (`src/exclusive.ts`) : un drapeau posé avant l’envoi fait ignorer un double appui, puis tombe quand l’écriture se termine. Les rappels de l’appelant suivent la promesse de l’écriture : réinitialiser la mutation pendant l’envoi, en changeant de panneau, ne perd ni le succès ni la fin du verrou.

La navigation est une pile d’états (`src/navigation.ts`), sans routeur : chaque écran a sa page, remise en haut, et le bouton retour d’Android dépile jusqu’à l’accueil. La table `src/routes.tsx` donne pour chaque route son titre, sa clé et son écran ; un nouvel écran y ajoute son entrée. Le contenu publié (catalogue, parcours, leçon) et le profil restent en cache 5 minutes ; les données de l’apprenant sont rafraîchies par les écritures, et les données partagées de l’atelier ne sont jamais gardées fraîches. Une bibliothèque comme React Navigation n’apporterait rien à onze écrans et alourdirait l’APK. Les composants partagés (`src/components/ui.tsx`), dont `PageControls` pour les listes paginées, `Title` pour les titres, `Tabs` pour les onglets, `LinkRow` pour une ligne de liste qui ouvre un écran, `Chip` et `ChipGroup` pour les filtres et les options courtes, et `Field` avec son aide ou son erreur, respectent la cible tactile de 48 dp, 56 dp pour les réponses, et suivent le thème clair ou sombre du système, ou celui choisi dans « Mon compte », avec `@promethee/design-tokens`.

## Illustrations

Les cartes du catalogue et l’en-tête d’un parcours portent l’illustration Stitch du site, décorative et masquée aux lecteurs d’écran. `courseArt` (`src/learning/presentation.ts`) reprend la correspondance de `apps/web/src/features/curriculum/coursePresentation.ts`. Les images sont des copies de `apps/web/src/assets/stitch` dans `assets/stitch/` (512 × 279, moins de 45 Ko chacune), car une app n’importe pas les sources d’une autre. La maquette mobile de connexion n’a pas d’illustration : l’écran de connexion n’en a pas.

## Polices

L’app reprend les polices du site (`design.md`, `font` de `@promethee/design-tokens`) : Manrope pour la marque et les titres (`Screen`, `Title`, `SectionTitle`), Inter pour tout autre texte, et JetBrains Mono pour les cotes du schéma et les valeurs techniques de l’inventaire et du matériel (`fonts.mono`). Les pastilles, badges, surtitres et le fil d’Ariane gardent Inter avec un léger espacement des lettres (`labelText`), comme le style « label » des maquettes. Le site les met en JetBrains Mono, plus large, qui ferait passer plus tôt les pastilles à la ligne sur un téléphone. `theme.ts` exporte `fonts`, et `components/ui.tsx` exporte un `Text` à la police du texte. Les écrans importent ce `Text` à la place de celui de React Native et ne nomment aucune police.

Le plugin de configuration `expo-font` (`app.json`) copie au build les fichiers de `assets/fonts/` dans les ressources Android et inscrit chaque famille avec ses graisses : `fontWeight` choisit le fichier, sans chargement au lancement ni écran blanc. Expo Go, qui n’a pas ces ressources, affiche la police système. `expo-font` faisait déjà partie d’Expo : la dépendance directe ne sert qu’au plugin et n’ajoute rien à l’APK.

| Famille        | Graisses      | Fichiers                                                                   |
| -------------- | ------------- | -------------------------------------------------------------------------- |
| Manrope        | 700, 800      | `manrope_bold.ttf`, `manrope_extrabold.ttf` (35 Ko chacun)                 |
| Inter          | 400, 600, 700 | `inter_regular.ttf`, `inter_semibold.ttf`, `inter_bold.ttf` (66 Ko chacun) |
| JetBrains Mono | 500           | `jetbrainsmono_medium.ttf` (57 Ko)                                         |

Les six fichiers pèsent 328 Ko, environ 160 Ko une fois compressés dans l’APK. Ce sont des instances statiques des fichiers variables « latin » de `@fontsource-variable/manrope`, `/inter` et `/jetbrains-mono`, ceux que charge le site, car Android n’associe `fontWeight` qu’à des fichiers statiques. `scripts/instance-fonts.py` les produit avec fontTools ; son en-tête donne la commande. Le sous-ensemble latin couvre le français et l’anglais. Android prend les rares caractères absents, comme l’espace fine insécable ou ✓, dans la police système.

Les trois polices sont sous licence SIL Open Font License 1.1 (Manrope : The Manrope Project Authors, [sharanda/manrope](https://github.com/sharanda/manrope) ; Inter : The Inter Project Authors, [rsms/inter](https://github.com/rsms/inter) ; JetBrains Mono : The JetBrains Mono Project Authors, [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono)). Aucune ne déclare de nom de police réservé, si bien que les instances gardent leur nom. Les licences accompagnent les fichiers dans `assets/fonts/OFL-*.txt`. `appConfig.test.ts` vérifie que chaque famille des tokens est embarquée et que chaque fichier est un TTF statique de la graisse déclarée.

## Accessibilité

Tous les textes suivent la taille de police du système (`allowFontScaling`, actif par défaut). Seule l’initiale décorative de l’avatar, dans un disque de taille fixe, ne grandit pas. À 200 %, l’en-tête passe à la ligne, les titres se resserrent, et les pastilles numérotées grandissent avec leur chiffre. Les boutons, puces, onglets, cases et liens mesurent au moins 48 dp, et les réponses 56 dp. Chaque bouton porte un libellé, au besoin plus précis que son texte (« Voir le projet · Robot »). Les surtitres en capitales (`Overline`) donnent aux lecteurs d’écran les mots tels qu’écrits. Les erreurs sont annoncées aussitôt (`alert`, région `assertive`), et les statuts poliment (région `polite`). L’ordre de lecture suit celui de l’écran : marque, langue, titre, bandeau réseau, retour, contenu.

`a11y.test.tsx` parcourt les douze écrans de l’app. Sur chacun, `inaccessibleControls` (`src/test/a11y.ts`) vérifie que tout élément pressable non masqué a un rôle, un libellé et une hauteur d’au moins 48 dp, et que tout champ a un libellé. `contrast.test.ts` calcule, selon WCAG 2.2, le contraste des tokens dans les deux palettes :

| Paire                                                              | Sombre       | Clair        | Seuil |
| ------------------------------------------------------------------ | ------------ | ------------ | ----- |
| Texte et texte atténué sur les quatre surfaces                     | 8,4 à 14,9:1 | 6,4 à 17,9:1 | 4,5:1 |
| Tons (primaire, secondaire, info, succès, alerte, erreur) en texte | 7,4 à 12,3:1 | 4,9 à 7,7:1  | 4,5:1 |
| Texte des boutons pleins (`onPrimary` sur `primary`)               | 10,1:1       | 6,5:1        | 4,5:1 |
| Bord des champs (`field`) sur les surfaces                         | 4,5 à 6,1:1  | 4,0 à 4,8:1  | 3:1   |

La teinte `flame` de l’icône n’est jamais un fond de texte dans l’app. La taille de police à 200 % et TalkBack restent à essayer sur un téléphone : les tests ne mesurent pas la mise en page.

## Réseau perdu

L’app ne garde sur le téléphone que ses secrets (passe Access, clé d’appareil) et ses préférences (langue, thème). Le cache des requêtes reste en mémoire : le garder sur le téléphone, pour relire sans réseau, y stockerait des données de l’enfant et attend une décision d’Aurélien (`ROADMAP.md`).

Quand une requête échoue faute de réseau (`NETWORK_ERROR`, délai dépassé compris), un bandeau non bloquant le dit en haut de chaque page, annoncé poliment (`OfflineNotice`, `src/network.tsx`). Les données déjà lues restent affichées et utilisables. Toute réponse du serveur, même une erreur de l’API, efface le bandeau ; une erreur levée sur le téléphone avant l’envoi, comme un fichier refusé, n’y change rien. Au retour au premier plan, l’app relit les requêtes en échec et le profil, qui sert de sonde. Il n’y a pas de dépendance réseau comme NetInfo : ce sont les requêtes qui disent si l’atelier répond.

## Intl sous Hermes

Hermes fournit sur Android `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.Collator` et `Intl.getCanonicalLocales`, mais ni `Intl.PluralRules` ni `Intl.Locale` ([doc Hermes](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md)). Sans règles de pluriel, intl-messageformat ne sait pas formater `{count, plural, …}` et i18next-icu affiche le message ICU brut. `src/intl.ts`, importé en premier par `index.ts`, charge `@formatjs/intl-pluralrules` avec les données `fr` et `en`, soit environ 100 Ko de bytecode Hermes. Le polyfill ne s’installe que si le moteur n’a pas de règles de pluriel. `Intl.Locale` n’est pas nécessaire : intl-messageformat s’en passe et le polyfill aussi. `src/intl.test.ts` retire les deux API de Node, comme sur le téléphone, et formate tous les messages des catalogues.

## Commandes

```sh
pnpm --filter @promethee/mobile typecheck
pnpm --filter @promethee/mobile test:coverage
pnpm --filter @promethee/mobile start
```

Les tests utilisent jest-expo et Testing Library. Une réponse arrivée après la dernière vérification d’un test mettrait l’écran à jour hors de `act()`. `jest.settle.ts`, chargé avant Testing Library, laisse donc passer ces réponses dans `act()` avant que l’écran soit démonté, sauf dans un test à minuteurs simulés. Le faux serveur `mockApi` (`src/test/api.ts`) ne répond qu’aux routes données : chaque test étale les lectures de l’accueil (`homeReads`) ou du compte (`accountReads`) dont il a besoin, et une requête sans route fait échouer le test à sa fin (`jest.setup.ts`). Les seuils de couverture figurent dans `jest.config.js`.

## Icône

L’icône reprend la flamme de la marque du site (symbole `local_fire_department` de Material Icons) : glyphe `onPrimary` sombre sur la teinte `flame` de `@promethee/design-tokens`. `pnpm --filter @promethee/mobile icons` redessine sans dépendance, à partir du tracé vectoriel, les PNG 1024 × 1024 de `assets/` : `icon.png`, tuile pleine, et `adaptive-icon.png`, avant-plan transparent de l’icône adaptative tenu dans la zone sûre de 66 dp, réutilisé en icône monochrome. L’écran de démarrage reste celui du modèle Expo : Android 12 et plus y affichent l’icône. Le personnaliser demanderait la dépendance `expo-splash-screen`.

## APK de test

Le job `mobile` de GitHub Actions compile un APK release pour arm64 et le publie en artefact `promethee-android-apk`. Il sert aux essais familiaux. Le dépôt étant public, l’artefact est téléchargeable par tout compte GitHub (choix d’Aurélien) : l’app ne sert à rien sans franchir Cloudflare Access.

L’APK est signé par la clé stable de l’app, un magasin PKCS12 conservé dans trois secrets du dépôt :

| Secret                      | Contenu                                     |
| --------------------------- | ------------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | Magasin PKCS12 encodé en base64             |
| `ANDROID_KEYSTORE_PASSWORD` | Mot de passe commun du magasin et de la clé |
| `ANDROID_KEY_ALIAS`         | Alias de la clé, `promethee`                |

Le job décode le magasin dans le dossier temporaire du runner le temps de la compilation, puis le supprime. Il échoue si un secret manque et affiche les certificats de l’APK avec `apksigner verify --print-certs`. Il ne tourne que sur `main` du dépôt, en `push` ou `workflow_dispatch` : une branche, un fork ou une pull request ne reçoit jamais la clé, donc seul du code relu peut s’installer par-dessus l’app. Les tests jest tournent à part, dans le job `mobile-test`, sur chaque changement de l’app, pull requests comprises.

Comme la clé ne change pas, un nouvel APK s’installe par-dessus le précédent, sans désinstaller l’app : la clé d’appareil et la connexion sont conservées. Seul le passage d’un ancien APK, signé par une clé jetable, à la clé stable exige une dernière désinstallation suivie de la révocation de l’ancien appareil. Le `versionCode` de `app.json` ne doit pas baisser, sinon Android refuse la mise à jour.

Aurélien conserve la sauvegarde de la clé hors du dépôt. Sa perte interdirait toute mise à jour par-dessus l’app installée : il faudrait désinstaller l’app, ce qui efface la clé d’appareil, puis révoquer l’ancien appareil dans « Mon compte » › « Appareils connectés » avant de reconnecter le nouveau.
