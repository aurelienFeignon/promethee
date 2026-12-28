# ADR 0003 — Moteur pédagogique commun

Statut : l’amendement « Comptes parent et enfant, privilèges » ci-dessous est **accepté le 25/12/2026** par Aurélien (décisions D1A, D2A et D4A). Le reste de l’ADR reste **Proposée**, en attente de la décision 1 (moteur commun). Aucun développement ne s’appuie sur la partie proposée avant son acceptation.

Prométhée vise plusieurs domaines (atelier maker, musique, cuisine, sciences) avec une sécurité intégrée au contenu et des comptes parent et enfant. Le moteur actuel est lié à FreeCAD et au STL par des slugs, et la sécurité n’y est que du texte.

| Décision                   | Motif et conséquence                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Noyau et packs de domaine  | Le noyau porte la structure (parcours, module, leçon, étape, bloc), la nature des étapes, les modes de sécurité, les preuves, les compétences à quatre niveaux, le rythme et les notes pour l’adulte. Un pack (`maker`, puis `music`, `cooking`…) apporte des types de blocs avec un texte de repli, du matériel, des dangers, des consignes, des conduites d’urgence et sa grille de relecture. Les packs sont des dossiers du monorepo importés statiquement et validés en CI. |
| Énumérations fermées       | Natures d’étape, familles de dangers, modes, types de preuve et types de critère sont fermés et versionnés. Une valeur nouvelle entre dans le noyau par décision. Un bloc entre dans le noyau dès que deux domaines l’utilisent. Un pack ne s’écrit qu’avec une leçon à publier.                                                                                                                                                                                                 |
| Contenu v2 rétrocompatible | Les nouveaux champs de la source sont optionnels et sans valeur par défaut Zod, pour que `courseDigest` reste stable et que les parcours publiés restent rejouables. Les valeurs par défaut s’appliquent à la lecture. Chaque étape reçoit une clé stable, dérivée de la position quand elle manque. Les champs de leçon exigent d’étendre `reviseLessons`.                                                                                                                      |
| Trois types de risque      | Le geste aigu (buse, couteau, poêle) passe par le mode de l’étape et les conditions d’arrêt. L’exposition cumulée (bruit, fumées, écrans) passe par des règles de matériel, de durée et d’environnement en check-list d’ouverture, sans confirmation par étape. La contre-indication personnelle (allergène) se vérifie avant la séance par une check-list bloquante, sans donnée de santé stockée.                                                                              |
| Modes d’étape              | Trois modes sans numéro visible : « Je fais seul », « Avec un adulte à côté », « Geste de l’adulte ». Une étape de l’adulte est écrite pour l’adulte et donne le rôle de l’enfant. Un geste interdit à l’enfant n’est pas un mode mais une règle de contrôle à l’import. L’application ne dit jamais « sûr » et écrit « l’adulte a confirmé ».                                                                                                                                   |
| Contrôle à la publication  | `content:lint` remplace le test lexical : mot déclencheur sans donnée de sécurité, consigne placée avant le premier geste accompagné, condition d’arrêt pour toute lecture de température, parité FR/EN des données de sécurité, aucun geste interdit adressé à l’enfant. La grille âge × geste de chaque pack sert au lint et au relecteur. Le lecteur ne la recalcule pas selon l’âge.                                                                                         |
| Arrêt et urgence           | Une condition d’arrêt demande une valeur lue quand c’est possible et ouvre « On s’arrête là pour aujourd’hui », sans pénalité, avec reprise au repère. La fiche d’urgence papier est le filet principal. La page d’urgence en ligne est statique, sans appel d’API, avec les numéros nationaux et des conduites sourcées et datées, sans aucune donnée du foyer. Aucune alerte n’est envoyée.                                                                                    |
| Présence de l’adulte       | Une leçon qui contient un geste accompagné ou un geste de l’adulte demande le code parent sur l’appareil de l’enfant au début, puis au plus une fois au geste irréversible. Le code est haché et limité en essais. La confirmation est notée dans la session, sans table dédiée.                                                                                                                                                                                                 |
| Gouvernance de la sécurité | Les seuils, les grilles et les conduites d’urgence relèvent d’Aurélien. Une révision qui retire une consigne, affaiblit un mode ou relève un seuil est bloquée sans son approbation explicite. Un agent peut proposer et détecter. Il ne baisse jamais un mode, ne retire pas de consigne, ne publie pas et n’approuve pas.                                                                                                                                                      |
| Progression                | Les quatre niveaux de compétence valent pour tous les domaines. Les critères et les badges deviennent du contenu déclaré, avec la preuve et la date. Les points et les badges de quantité sont retirés sous réserve de décision. Un permis de geste est une compétence attestée par l’adulte, avec expiration douce, sans effet sur le lecteur au MVP.                                                                                                                           |
| Preuves                    | Le noyau stocke et protège les preuves : fichier typé par MIME, photo sans EXIF, audio de durée plafonnée, mesure, texte, observation de l’adulte. Elles restent dans le foyer. Aucune création ni aucun enregistrement n’est noté automatiquement : l’adulte observe et co-signe.                                                                                                                                                                                               |
| Comptes MVP                | Rôles parent et enfant, drapeau d’exploitant de l’instance, foyer minimal porté par `householdId`, connexion par identifiant et compteur d’échecs par compte. L’enfant n’a pas d’e-mail : il ouvre son profil sur un appareil enrôlé par le parent, avec un avatar et un code. Session enfant courte et reconfirmation de l’adulte pour les actions sensibles.                                                                                                                   |
| Transparence               | L’enfant voit ce que voit son parent. Le journal est dérivé des données existantes. Aucune messagerie entre comptes, aucun partage public, aucune notification d’incitation, côté enfant comme côté parent.                                                                                                                                                                                                                                                                      |
| Migration                  | Étendre, recopier, basculer, puis contracter. Chaque tranche se livre seule avec ses tests et se défait sans perte. Les slugs ne changent pas. La contraction est la seule étape destructive et exige une autorisation.                                                                                                                                                                                                                                                          |

## Alternatives écartées

| Alternative                                       | Motif                                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Échelle de risque de 0 à 4 et matrice exécutée    | Quatre-vingt-huit cases, une précision factice et un chiffre qui fait score. Le comportement serait difficile à tester et changerait à l’anniversaire de l’enfant. |
| Rôles fins de l’enfant et de l’adulte par étape   | Vingt-cinq combinaisons qu’aucune leçon actuelle n’exige. Le mode suffit pour la sécurité ; le rôle pédagogique va dans les notes pour l’adulte.                   |
| Plugins chargés à l’exécution                     | Le modèle de H5P ou de Scratch sert des contenus de tiers. Ici tout est versionné : l’import statique donne le typage, la CI et aucun code tiers chez l’enfant.    |
| Langage de scénarios ou d’embranchements          | Rendrait le contenu invérifiable. Les variantes passent par des facettes d’équipement fermées.                                                                     |
| xAPI avec LRS, cmi5, SCORM, LTI, Common Cartridge | Aucun destinataire ni outil tiers, et une surface d’attaque en plus. Seuls la forme acteur-verbe-objet et le modèle d’Open Badges 3.0 sont imités.                 |
| Confirmation sur le téléphone du parent           | Prouve que le parent est joignable, pas qu’il est présent, et demande liaison d’appareils et notifications.                                                        |
| Séance encadrée minutée et bandeau permanent      | Couvre trop large, s’use par habituation et affirme un fait que l’application ignore.                                                                              |
| Modèle de comptes complet dès maintenant          | Seize entités sans utilisateur aujourd’hui. Un `householdId` et un rôle encadrant s’ajoutent plus tard par migration additive.                                     |
| Connexion de l’enfant par e-mail ou par code seul | L’enfant n’a pas d’e-mail. Un code court sans appareil enrôlé serait trop faible face à Internet.                                                                  |
| Profil d’allergies stocké                         | Donnée de santé de l’enfant et de tiers. La check-list de chaque séance protège aussi les invités.                                                                 |
| Notation automatique du son ou d’une œuvre        | Se trompe selon la pièce et le micro, ignore la posture et contredit l’évaluation par l’adulte.                                                                    |

## Amendement (25/12/2026) : comptes parent et enfant, privilèges

### Contexte

Aurélien a fixé le 25/12/2026 qu’un compte enfant n’a **aucun droit par défaut**. Chaque fonctionnalité, assistant IA compris (ADR 0006), est un privilège que le parent ouvre et peut retirer. Un enfant peut s’inscrire seul, mais son compte reste inerte tant qu’un adulte validé ne l’a pas revendiqué. Trois décisions d’Aurélien du même jour s’y appliquent :

- **D1A** : un adulte reste « à valider » tant que l’exploitant ne l’a pas approuvé, et seul un adulte validé revendique un enfant ;
- **D2A** : un code de privilège par outil dans les données, un interrupteur par fonctionnalité et cinq paliers pour l’assistant dans l’interface, et le mode `WITH_ADULT` par défaut pour l’assistant ;
- **D4A** : l’adulte confirme par le code parent sur l’appareil de l’enfant ou par la carte « À valider » de sa session, sans notification. D4A tranche aussi la décision 10 en 10A.

### Ce qui change

| Ligne                | Avant                                                       | Après                                                                                                                                      |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Comptes MVP          | Le parent crée le profil de l’enfant sur un appareil enrôlé | L’enfant peut aussi s’inscrire seul. Son compte reste inerte jusqu’à la revendication. Rôles, foyer et drapeau d’exploitant sont conservés |
| Présence de l’adulte | Code parent au début d’une leçon accompagnée                | Le même code sert au mode `WITH_ADULT` et aux confirmations de D4A, à partir de T5. Il reste un rituel et non un verrou                    |
| Transparence         | Journal dérivé des données existantes                       | S’y ajoute un journal des privilèges en ajout seul, présenté à l’identique au parent et à l’enfant                                         |
| Modèle complet       | Écarté : seize entités                                      | Toujours écarté. Trois tables seulement s’ajoutent au foyer minimal                                                                        |

Les autres alternatives écartées le restent.

### Objets

- **`householdId`** : le foyer minimal. Un adulte, ses enfants et leurs liens partagent le même foyer. L’instance n’en compte qu’un (décision 23, recommandée A : une seule famille).
- **Statut du compte** : un adulte est `PENDING_APPROVAL` puis `ACTIVE`, un enfant `PENDING_CLAIM` puis `ACTIVE`. L’exploitant porte un drapeau, pas un rôle.
- **`GuardianLink`** : parent, enfant, statut `PENDING | ACTIVE | REVOKED`, empreinte de l’invitation, échéance et dates. Un enfant peut avoir deux adultes liés.
- **`PrivilegeGrant`** : enfant, code stable, mode, `config`, `childAssent`, `noticeVersion`, auteur, dates d’octroi et de révocation. L’absence de ligne vaut refus.
- **`PrivilegeEvent`** : journal en ajout seul (`REQUESTED`, `GRANTED`, `CHANGED`, `REVOKED`, `EXPIRED`, `USED_DENIED`), sans texte de conversation ni secret, conservé un an.

### Fonction `can()`

`can(actor, privilege, context)` est une fonction unique du service `access`, indépendante de Fastify. **Toutes** les routes métier déclarent leur code et l’appellent. Un test vérifie qu’aucune route n’en est dépourvue, et un autre que chacune répond 403 à un enfant sans le privilège.

- Un compte en attente, adulte ou enfant, n’accède qu’aux routes hors privilège.
- Un adulte `ACTIVE` détient les fonctionnalités de l’atelier. Toute action d’un adulte sur les données d’un enfant (journal, conversations, validations, octroi) exige un `GuardianLink` `ACTIVE` avec cet enfant.
- Un enfant n’obtient un code que s’il a un lien `ACTIVE` et un `PrivilegeGrant` non révoqué, dont le mode est satisfait dans la session courante.
- Une révocation s’applique à la requête suivante, sans cache. Elle coupe un flux de l’assistant en cours et annule ses propositions en attente.
- Un 403 sur un code retire du cache hors ligne du mobile les clés de requête qui en dépendent. Cette règle sera reportée dans l’ADR 0005 (hors-ligne mobile) à sa fusion.

**Hors privilège** : `GET /info` et `/health/*`, `POST /auth/login`, `POST /auth/logout`, `GET /me`, `POST /auth/devices/current/token` (rotation par l’appareil lui-même), l’inscription et la page d’attente (routes créées en T1). Un enfant revendiqué y garde aussi la page « Ce que voient tes parents » : ses privilèges, leurs modes et le journal.

| Routes (`/api/v1`)                                                            | Code exigé                                                                                                                         |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me/photo`, `POST /me/photo`                                             | `profile.photo`                                                                                                                    |
| `POST`, `GET /auth/devices`                                                   | Adulte. Un enfant n’enrôle jamais d’appareil : sa clé n’est délivrée qu’avec le mot de passe d’un adulte lié, saisi sur l’appareil |
| `DELETE /auth/devices/:id`                                                    | Compte actif. Un enfant ne révoque que l’appareil de sa requête, pour se déconnecter ; un adulte révoque tous les siens            |
| `GET /users`                                                                  | Adulte lié ou exploitant                                                                                                           |
| `GET`, `POST /skills/first-sketch/practical-reviews[/:learnerId]`             | Adulte lié à l’enfant visé, ou exploitant                                                                                          |
| `GET /paths`, `GET /paths/:courseSlug`, `GET` d’une leçon                     | `courses.read`                                                                                                                     |
| `GET /me/progress`, `/me/resume`, `/me/learning-history`                      | `courses.read`                                                                                                                     |
| `GET` et `POST` de `…/completion`, `…/bookmark`, `…/exercise`                 | `courses.read`, puis `progress.write`                                                                                              |
| `GET`, `PUT`, `DELETE …/realization`                                          | `progress.write` et `library.read`                                                                                                 |
| `GET /me/skills`, `/me/rewards`                                               | `skills.read`                                                                                                                      |
| `GET /projects`, `/projects/:id`, `/projects/:id/tasks`                       | `projects.read`                                                                                                                    |
| `POST /projects`                                                              | `projects.write`                                                                                                                   |
| `POST /projects/:id/tasks`, `PATCH /projects/:id/tasks/:taskId`               | `projects.tasks.write`                                                                                                             |
| `GET /projects/:id/artifacts`                                                 | `projects.read` et `library.read`                                                                                                  |
| `PUT`, `DELETE /projects/:id/artifacts/:artifactId`                           | `projects.write` et `library.read`                                                                                                 |
| `GET /inventory`, `/inventory/:id`, `/inventory/:id/adjustments`              | `inventory.read`                                                                                                                   |
| `POST`, `PATCH`, `DELETE /inventory[/:id]`, `POST /inventory/:id/adjustments` | `inventory.write`                                                                                                                  |
| `GET /projects/:id/materials`                                                 | `projects.read` et `inventory.read`                                                                                                |
| `POST`, `PATCH`, `DELETE /projects/:id/materials[/:materialId]`               | `materials.write`                                                                                                                  |
| `POST /projects/:id/materials/consumption`                                    | `materials.consume`                                                                                                                |
| `GET /artifacts`, `/artifacts/:id/download`                                   | `library.read`                                                                                                                     |
| `POST /artifacts`                                                             | `library.upload`                                                                                                                   |
| `GET /events`                                                                 | Refusé en attente. Avis filtrés par `can()`                                                                                        |
| `/agent/*`, clés de fournisseur                                               | Codes `ai.*` et adulte (ADR 0006)                                                                                                  |

Les trois tests `role !== 'ADMIN'` actuels (`GET /users` et les deux routes de validation pratique) sont remplacés par `can()`.

### Inscription, revendication et purge

1. L’inscription est ouverte sur le site, derrière Cloudflare Access. Aucun compte ne se crée depuis l’app (ADR 0004).
2. **Adulte (D1A)** : il s’inscrit avec son e-mail et reste `PENDING_APPROVAL` jusqu’à l’approbation de l’exploitant. Le premier exploitant est créé par la ligne de commande.
   - La réponse ne dit pas si l’e-mail était déjà inscrit : dans les deux cas, l’API répond 202, « demande enregistrée », sans ouvrir de session. Un doublon ne crée rien, et l’exploitant n’en est pas averti. L’adulte se connecte ensuite et voit sa page d’attente tant qu’il n’est pas validé.
   - L’identifiant d’un enfant, lui, reste signalé comme pris (409 `IDENTIFIER_TAKEN`). L’enfant le choisit et doit pouvoir en changer : l’énumération y est inhérente, et l’identifiant ne révèle ni e-mail ni identité civile.
3. **Enfant** : il s’inscrit sans e-mail, avec un identifiant, un mot de passe, et son mois et son année de naissance. Sa page d’attente affiche un **code d’invitation** à usage unique, valable 7 jours, dont seule l’empreinte est gardée. Le code compte 8 caractères tirés d’un alphabet sans ambiguïté. La saisie est limitée à 10 essais par quart d’heure, par adulte et par adresse IP. Un nouveau code invalide le précédent.
   - Un code erroné n’invalide aucune invitation. Il ne désigne aucun enfant : un compteur commun à toutes les invitations ouvertes laissait un adulte effacer celles des autres enfants en cinq erreurs. Les 29⁸ codes possibles (environ 5 × 10¹¹) et les deux limites suffisent : à 10 essais par quart d’heure, deviner un code parmi une dizaine d’invitations ouvertes prend en moyenne des millions d’années.
4. **Revendication** : l’adulte validé saisit le code dans sa session, confirme ou corrige le mois et l’année de naissance, et le lien devient `ACTIVE`. L’enfant n’a encore aucun privilège.
5. **Second titulaire** : un parent lié invite le second titulaire de l’autorité parentale par un code de même forme, à usage unique et valable 7 jours. L’invité doit être un adulte validé. Les deux peuvent accorder et retirer. Un retrait par l’un bloque le réoctroi par l’autre jusqu’à ce que celui qui a retiré lève son retrait.
6. **Purge** : un compte en attente depuis 30 jours est supprimé par la purge quotidienne de l’API, avec ses données.

### Migration et valeurs par défaut réversibles

Les décisions 5, 6, 7 et 21 ne sont pas tranchées. En attendant Aurélien, T1 retient ces valeurs prudentes, toutes réversibles :

- **Connexion de l’enfant** : il garde la connexion actuelle, identifiant et mot de passe sur le site, clé d’appareil sur l’app. Il n’y a ni écran des profils ni code enfant en T1 : la règle de `design.md` reste respectée, et le verrouillage de la décision 6 ne se pose pas.
- **Code parent** : il arrive avec le mode `WITH_ADULT`, en T5, et non en T1.
- **Sessions** : leurs durées restent inchangées en T1. Seule s’ajoute une reconfirmation du mot de passe de l’adulte, valable 10 minutes, exigée pour accorder ou modifier un privilège.
- **Cloudflare Access** : inchangé, chacun le franchit comme aujourd’hui.

La migration suit la règle « étendre, recopier, basculer, contracter » :

- **`ADMIN`** : le premier compte créé devient exploitant et parent validé. Les autres deviennent parents validés.
- **`LEARNER`** : chaque compte devient enfant, lié à l’exploitant par un lien `ACTIVE`, avec des privilèges `AUTONOMOUS` équivalents à ses droits actuels. Son e-mail et ses clés d’appareil sont conservés.
  - Sans date de naissance, l’adulte lié la saisit à sa première visite. D’ici là, le catalogue ne signale aucun parcours adapté, et l’octroi d’`ai.chat` reste impossible.
  - Un `LEARNER` majeur d’après sa date de naissance devient parent validé.
- **`create-user.ts`** accepte `PARENT` (avec `--operator` pour l’exploitant) et `CHILD` (avec `--guardian`) au lieu d’`ADMIN` et `LEARNER`.

### Codes de privilège et interface (D2A)

Les données gardent **un code par outil**. Leur liste est fermée et versionnée : un code nouveau entre par amendement. L’interface du parent les regroupe en **un interrupteur par fonctionnalité** et en **cinq paliers pour l’assistant**. Un code d’écriture implique la lecture correspondante.

| Interrupteur         | Codes et mode par défaut                                                 |
| -------------------- | ------------------------------------------------------------------------ |
| Parcours et leçons   | `courses.read`, `progress.write` : `AUTONOMOUS`                          |
| Projets              | `projects.read`, `projects.write`, `projects.tasks.write` : `AUTONOMOUS` |
| Inventaire           | `inventory.read` : `AUTONOMOUS` ; `inventory.write` : `WITH_ADULT`       |
| Matériel des projets | `materials.write` : `AUTONOMOUS` ; `materials.consume` : `WITH_ADULT`    |
| Bibliothèque         | `library.read`, `library.upload` : `AUTONOMOUS`                          |
| Progrès et profil    | `skills.read`, `profile.photo` : `AUTONOMOUS`                            |

Ces modes par défaut sont **à confirmer par Aurélien**. Tant que `WITH_ADULT` n’existe pas (avant T5), `inventory.write` et `materials.consume` restent fermés pour un nouvel enfant, et le parent peut les ouvrir en `AUTONOMOUS`.

Les paliers de l’assistant et les codes `ai.*` sont décrits dans l’ADR 0006.

### Modes `WITH_ADULT` et `AUTONOMOUS`

Chaque `PrivilegeGrant` porte un mode, distinct du mode d’une étape.

- **`WITH_ADULT`** : le privilège ne joue que si le code parent a été saisi dans la session courante de l’enfant, selon « Présence de l’adulte », sans minuterie.
- **`AUTONOMOUS`** : le privilège joue sans code.
- Quand une action dépend de plusieurs codes, le mode effectif est le plus strict.

### Confirmation de l’adulte (D4A, décision 10A)

- **Code parent** sur l’appareil de l’enfant pendant la séance, **ou** carte « À valider » traitée depuis la session de l’adulte. Le code est haché et limité en essais.
- **Toujours confirmés par l’adulte** :
  - appliquer une nomenclature, qui engage le stock commun ;
  - appliquer une étape de plan en mode « Avec un adulte à côté » ou « Geste de l’adulte », ou liée à une leçon non terminée ;
  - franchir une borne d’âge d’un gabarit 3D. Les bornes physiques ne se franchissent jamais.
- **Accorder ou modifier un privilège** se fait seulement depuis la session de l’adulte, après la reconfirmation de son mot de passe. Connaître le code parent ne suffit donc pas à l’enfant pour s’ouvrir un droit.
- Les propositions s’accumulent dans la carte « À valider », traitée en une fois. Elles ne comptent pas dans les deux confirmations de gestes irréversibles par séance.

### Consentement conjoint (art. 45 de la loi Informatique et Libertés)

L’octroi d’`ai.chat` envoie le texte de l’enfant à un tiers. Avant 15 ans, il demande l’accord conjoint de l’enfant et d’un titulaire de l’autorité parentale. On l’applique comme une bonne pratique, même si l’exemption domestique est probable pour une instance familiale.

- L’écran d’octroi tient sur une page, en termes simples : ce qui part chez le fournisseur et sa durée de conservation, ce que l’assistant fait et ne fait pas, et le retrait possible à tout moment.
- Le parent donne son accord dans sa session, l’enfant sur son propre appareil (`childAssent`). La version du texte est enregistrée (`noticeVersion`). Une nouvelle version redemande les deux accords.
- Le second titulaire est présumé d’accord et peut s’opposer en retirant le privilège.

### Journal

Le parent et l’enfant voient **le même journal**, au même niveau de détail : événements de privilège, propositions et leur sort, conversations de l’assistant tant qu’elles sont conservées. Le signe « Ton adulte peut relire » est visible de l’enfant. Aucune alerte n’est envoyée et aucun tableau de surveillance n’est construit (Principe 9).

### Points tranchés par défaut, à confirmer par Aurélien

- La purge à 30 jours vise aussi un adulte non approuvé.
- Les modes par défaut des interrupteurs de l’atelier.
- Les comptes `LEARNER` sont liés à l’exploitant lors de la migration.
- Une clé d’appareil d’un enfant n’est délivrée qu’avec le mot de passe d’un adulte lié.

## Amendement (28/12/2026) : figures des étapes

Choix d’Aurélien : les leçons s’illustrent par des schémas SVG dessinés par un agent (`illustrator`) et versionnés dans le dépôt, pour tous les parcours.

- **Format.** Une étape traduite peut porter `figure: { file, alt }`. `file` nomme un fichier `figures/<slug>.svg` du dossier du parcours ; `alt` est l’alternative dans la langue de l’étape, de 10 à 300 caractères. L’étape anglaise de même index montre le même fichier, ou sa variante `-en.svg` quand le dessin contient des mots. Une figure d’un seul côté est refusée.
- **Validation.** La publication refuse tout SVG hors d’une liste blanche d’éléments et d’attributs de dessin, avec un `viewBox` positif et l’espace de noms SVG, et sans DOCTYPE, entité, commentaire, CDATA, instruction de traitement, attribut `on*`, ressource externe (`://`, `data:`, `image()`, `image-set()`), référence hors du fichier ni CSS importé ou échappé. Elle borne `<use>` à 32 et refuse qu’un `<use>` copie un élément qui en contient un, pour éviter un rendu exponentiel. Une figure pèse 64 Kio au plus.
- **Forme réécrite.** Le SVG accepté est réécrit depuis l’arbre de `saxes` : éléments et attributs admis, valeurs échappées, texte dans les seuls éléments de texte, sans commentaire, CDATA ni déclaration. Seule cette forme est stockée et servie : aucun client dont l’analyseur diffère (react-native-svg) ne reçoit une construction ambiguë. L’empreinte porte sur cette forme, la seule que la base peut redonner à une révision.
- **Analyseur XML.** Le module `@promethee/contracts/svg-figure` lit le SVG avec `saxes` 6.0.0, analyseur XML strict en JavaScript pur, typé, dont la seule dépendance est `xmlchars`. Il était déjà dans le lockfile par jsdom : la dépendance directe n’ajoute aucun paquet. Seuls les scripts de publication l’importent, jamais les clients.
- **Stockage.** Le SVG validé est gardé en base, dans la table `LessonFigure` liée à la traduction de la leçon, et servi dans la réponse de la leçon (`figure: { svg, alt } | null` par étape). Le site l’affiche par un `<img>` en URI `data:`, l’app par `react-native-svg` (ADR 0004). Aucun fichier statique n’est servi.
- **Empreinte.** L’empreinte de la source couvre le contenu des SVG. Un parcours sans figure garde son empreinte, donc les parcours déjà publiés ne changent pas. La révision (`--revise-from`) ajoute, change ou retire une figure : la base reste le JSON de la dernière publication, et ses SVG sont ceux que garde la base de données.
