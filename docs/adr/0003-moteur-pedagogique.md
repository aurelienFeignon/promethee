# ADR 0003 — Moteur pédagogique commun

Statut : **Acceptée (25/12/2026)** par Aurélien, avec l’amendement « Comptes parent et enfant, privilèges » ci-dessous (orientation du 25/12 et décisions D1A, D2A et D4A). Proposée auparavant, l’ADR n’avait servi de base à aucun développement. Là où l’amendement diverge des lignes « Comptes MVP », « Présence de l’adulte » et « Transparence », c’est l’amendement qui s’applique.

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

Aurélien a fixé le 25/12/2026 qu’un compte enfant n’a **aucun droit par défaut**. Chaque fonctionnalité, assistant IA compris (ADR 0006), est un privilège que le parent ouvre et peut retirer. Un enfant peut s’inscrire seul, mais son compte reste inerte tant qu’un adulte validé ne l’a pas revendiqué. Les décisions D1A, D2A et D4A précisent qui peut revendiquer, la forme des privilèges et la confirmation de l’adulte. D4A tranche aussi la décision 10 en 10A.

### Ce qui change

| Ligne ou alternative                             | Avant                                                       | Après                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comptes MVP                                      | Le parent crée le profil de l’enfant sur un appareil enrôlé | L’enfant peut aussi s’inscrire seul, sans e-mail. Son compte reste inerte jusqu’à la revendication. Rôles, foyer et drapeau d’exploitant sont conservés         |
| Présence de l’adulte                             | Code parent au début d’une leçon accompagnée                | Le même code sert au mode `WITH_ADULT` et aux confirmations de D4A. Il reste un rituel et non un verrou                                                         |
| Transparence                                     | Journal dérivé des données existantes                       | S’y ajoute un journal des privilèges en ajout seul, `PrivilegeEvent`, présenté à l’identique au parent et à l’enfant                                            |
| Modèle de comptes complet (écarté)               | Seize entités                                               | Toujours écarté. Trois tables s’ajoutent au foyer minimal : `GuardianLink`, `PrivilegeGrant` et `PrivilegeEvent`                                                |
| Confirmation sur le téléphone du parent (écarté) | Écartée                                                     | Toujours écartée (D4A). Aucune notification                                                                                                                     |
| Séance encadrée minutée (écarté)                 | Écartée                                                     | Toujours écartée : `WITH_ADULT` repose sur le code parent saisi dans la session, sans minuterie                                                                 |
| Connexion de l’enfant par e-mail ou code seul    | Écartée                                                     | Toujours écartée pour un compte revendiqué. L’identifiant et le code d’un compte en attente n’ouvrent que sa page d’attente, qui ne donne accès à aucune donnée |

Les autres alternatives écartées le restent, notamment l’échelle de risque de 0 à 4 et les rôles fins par étape.

### Objets

- **`householdId`** : le foyer minimal, déjà prévu. Un adulte, ses enfants et leurs liens partagent le même foyer. L’instance reste mono-foyer (décision 23).
- **Statut du compte** : un adulte est `PENDING_APPROVAL` puis `ACTIVE`, un enfant `PENDING_CLAIM` puis `ACTIVE`. Le compte d’exploitant porte un drapeau, pas un rôle.
- **`GuardianLink`** : parent, enfant, statut `PENDING | ACTIVE | REVOKED`, empreinte de l’invitation, échéance et dates. Un enfant peut avoir deux adultes liés.
- **`PrivilegeGrant`** : enfant, code stable, mode, `config`, `childAssent`, `noticeVersion`, auteur, dates d’octroi et de révocation. L’absence de ligne vaut refus.
- **`PrivilegeEvent`** : journal en ajout seul (`REQUESTED`, `GRANTED`, `CHANGED`, `REVOKED`, `EXPIRED`, `USED_DENIED`), sans texte de conversation ni secret, conservé un an.

### Fonction `can()`

`can(actor, privilege, context)` est une fonction unique du service `access`, indépendante de Fastify. **Toutes** les routes métier déclarent le code qu’elles exigent et l’appellent. Un test vérifie qu’aucune route métier n’en est dépourvue, et un autre que chacune répond 403 à un enfant sans le privilège. L’agent l’appelle deux fois : pour filtrer la liste des outils avant l’appel au modèle, puis à l’exécution de chaque outil.

- Un compte en attente, adulte ou enfant, n’obtient que sa page d’attente, sa déconnexion et la suppression de son compte.
- Un adulte `ACTIVE` détient les fonctionnalités de l’atelier. L’assistant lui demande en plus une clé à son nom (ADR 0006).
- Un enfant n’obtient un code que s’il a un lien `ACTIVE` et une ligne `PrivilegeGrant` non révoquée, dont le mode est satisfait dans la session courante.
- Sans privilège, l’enfant garde son profil, sa déconnexion et la page « Ce que voient tes parents », qui liste ses privilèges, leurs modes et le journal.
- Une révocation s’applique à la requête suivante, sans cache. Elle coupe un flux de l’assistant en cours et annule ses propositions en attente.

### Inscription, revendication et purge

1. L’inscription est ouverte sur le site, derrière Cloudflare Access. Aucun compte ne se crée depuis l’app (ADR 0004).
2. **Adulte (D1A)** : il s’inscrit avec son e-mail et reste `PENDING_APPROVAL` jusqu’à ce que l’exploitant l’approuve depuis un écran d’exploitation. Seul un adulte validé peut revendiquer un enfant. Le premier exploitant est créé par la ligne de commande existante.
3. **Enfant** : il s’inscrit sans e-mail, avec un pseudo, son mois et son année de naissance et un code. Son compte est `PENDING_CLAIM`. Sa page d’attente affiche un code d’invitation à usage unique, valable 7 jours, dont seule l’empreinte est gardée. Il peut en demander un nouveau, ce qui invalide le précédent.
4. **Revendication** : l’adulte validé saisit le code dans sa propre session, confirme ou corrige le mois et l’année de naissance, puis le lien devient `ACTIVE`. Le profil apparaît alors sur l’appareil enrôlé, et l’enfant n’a encore aucun privilège.
5. **Second titulaire** : un parent lié peut inviter le second titulaire de l’autorité parentale, qui doit lui aussi être un adulte validé. Les deux peuvent accorder et retirer. Un retrait l’emporte toujours.
6. **Purge** : un compte enfant non revendiqué sous 30 jours est supprimé par la purge quotidienne de l’API, avec ses données. Un adulte non approuvé sous 30 jours l’est aussi.
7. **Migration** (étendre, recopier, basculer, contracter) : le compte `ADMIN` actuel devient parent, validé et exploitant. Le compte `LEARNER` devient enfant, avec un lien `ACTIVE` et des privilèges équivalents à ses droits actuels : rien ne se ferme à la bascule.

### Codes de privilège et interface (D2A)

Les données gardent **un code par outil**. Leur liste est fermée et versionnée comme les autres énumérations : un code nouveau entre par amendement. L’interface du parent les regroupe en **un interrupteur par fonctionnalité** et en **cinq paliers pour l’assistant**.

| Interrupteur de l’atelier | Codes                                                        |
| ------------------------- | ------------------------------------------------------------ |
| Parcours et leçons        | `courses.read`, `progress.write` (repère, QCM, fin de leçon) |
| Projets                   | `projects.read`, `projects.write`, `projects.tasks.write`    |
| Inventaire                | `inventory.read`, `inventory.write`                          |
| Matériel des projets      | `materials.write`, `materials.consume`                       |
| Bibliothèque              | `library.read`, `library.upload`                             |
| Progrès et badges         | `skills.read`                                                |

| Palier de l’assistant          | Codes                                                      |
| ------------------------------ | ---------------------------------------------------------- |
| 1 · Conversation               | `ai.chat`                                                  |
| 2 · Lectures                   | `ai.lessons.read`, `ai.inventory.read`, `ai.projects.read` |
| 3 · Vérifier un schéma         | `ai.electronics.check`                                     |
| 4 · Proposer plans et matériel | `ai.plan.propose`, `ai.bom.propose`                        |
| 5 · Préparer une pièce         | `ai.stl`, `ai.print.prepare`                               |

- Un code d’écriture implique la lecture correspondante. Un palier exige les paliers inférieurs, et fermer un palier ferme les suivants.
- Un outil de l’assistant n’est exposé que si l’enfant détient `ai.chat`, le code de l’outil et le code de la fonctionnalité sous-jacente.
- Il n’existe aucun code d’écriture propre à l’assistant. Une proposition acceptée s’exécute par la route habituelle, avec les privilèges de la personne qui l’accepte.
- La liste figée ici est mise en œuvre en T1, l’assistant en T5 et après (ADR 0006).

### Modes `WITH_ADULT` et `AUTONOMOUS`

Chaque `PrivilegeGrant` porte un mode. Il ne faut pas le confondre avec le mode d’une étape.

- **`WITH_ADULT`** : le privilège ne joue que si le code parent a été saisi dans la session courante de l’enfant, selon le mécanisme de « Présence de l’adulte », sans minuterie. C’est le mode par défaut de l’assistant, porté par `ai.chat` et hérité par les autres codes `ai.*`.
- **`AUTONOMOUS`** : le privilège joue sans code. Le parent peut l’ouvrir pour l’assistant. C’est le mode proposé par défaut pour les interrupteurs de l’atelier.

### Confirmation de l’adulte (D4A, décision 10A)

- **Code parent** sur l’appareil de l’enfant pendant la séance, **ou** carte « À valider » traitée depuis la session de l’adulte. Le code est haché et limité en essais.
- **Toujours confirmés par l’adulte** : appliquer une nomenclature, qui engage le stock commun ; appliquer une étape de plan en mode « Avec un adulte à côté » ou « Geste de l’adulte », ou liée à une leçon non terminée ; ouvrir un gabarit 3D au-delà des bornes prévues pour l’âge.
- **Accorder ou modifier un privilège** se fait seulement depuis la session de l’adulte. L’enfant peut connaître le code parent : ce rituel ne suffit donc pas à s’ouvrir un droit.
- **Confirmé par l’enfant seul** : une étape de plan en mode « Je fais seul », si le parent l’a permis.
- Les propositions s’accumulent dans la carte « À valider », traitée en une fois. Elles ne comptent pas dans les deux confirmations de gestes irréversibles par séance. L’impression se lance à la machine, par l’adulte présent (ADR 0006).

### Consentement conjoint (art. 45 de la loi Informatique et Libertés)

L’octroi d’`ai.chat` envoie le texte de l’enfant à un tiers. Avant 15 ans, il demande l’accord conjoint de l’enfant et d’un titulaire de l’autorité parentale. On l’applique comme une bonne pratique, même si l’exemption domestique est probable tant que l’instance reste familiale.

- L’écran d’octroi tient sur une page, en termes simples : ce qui part chez le fournisseur et sa durée de conservation (ADR 0006), ce que l’assistant fait et ne fait pas, et le retrait possible à tout moment.
- Le parent donne son accord dans sa session. L’enfant donne le sien sur son propre appareil (`childAssent`). La version du texte est enregistrée (`noticeVersion`). Une nouvelle version redemande les deux accords.
- Le second titulaire est présumé d’accord et peut s’opposer en retirant le privilège depuis son compte lié.

### Journal

Le parent et l’enfant voient **le même journal**, au même niveau de détail : les événements de privilège, les propositions et leur sort, ainsi que les conversations de l’assistant tant qu’elles sont conservées. Le signe « Ton adulte peut relire » est visible de l’enfant. Aucune alerte n’est envoyée et aucun tableau de surveillance n’est construit (Principe 9).
